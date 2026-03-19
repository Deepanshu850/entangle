const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { chatWithGPT, getWingmanPrompt } = require('../services/ai');
const { validate, chatMessageSchema } = require('../utils/validators');

const router = express.Router();

// GET /api/chat/unread/count — get unread counts (must be before /:matchId to avoid shadowing)
router.get('/unread/count', authenticate, async (req, res) => {
  try {
    const result = await queryOne(
      "SELECT COUNT(*) as count FROM chat_messages WHERE user_id = ? AND role = 'assistant' AND is_read = FALSE",
      [req.user.id]
    );
    const matchResult = await queryOne(
      "SELECT COUNT(DISTINCT match_id) as count FROM chat_messages WHERE user_id = ? AND role = 'assistant' AND is_read = FALSE",
      [req.user.id]
    );
    res.json({
      unreadCount: result?.count || 0,
      unreadMatches: matchResult?.count || 0,
    });
  } catch (err) {
    console.error('Unread count error:', err);
    res.status(500).json({ error: 'Failed to get unread count' });
  }
});

// GET /api/chat/:matchId — get chat history with a match
router.get('/:matchId', authenticate, async (req, res) => {
  try {
    const { matchId } = req.params;
    const { limit = 50, before } = req.query;

    // Verify match belongs to user
    const match = await queryOne(
      'SELECT id FROM matches WHERE id = ? AND user_id = ? AND status = ?',
      [matchId, req.user.id, 'active']
    );
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    let sql = `SELECT id, role, content, is_read, created_at
               FROM chat_messages
               WHERE user_id = ? AND match_id = ?`;
    const params = [req.user.id, matchId];

    if (before) {
      sql += ' AND created_at < ?';
      params.push(before);
    }

    const lim = Math.min(parseInt(limit) || 50, 100);
    sql += ` ORDER BY created_at DESC LIMIT ${lim}`;

    const messages = await query(sql, params);

    // Mark unread messages as read
    await query(
      "UPDATE chat_messages SET is_read = TRUE WHERE user_id = ? AND match_id = ? AND role = 'assistant' AND is_read = FALSE",
      [req.user.id, matchId]
    );

    res.json({ messages: messages.reverse() });
  } catch (err) {
    console.error('Get chat error:', err);
    res.status(500).json({ error: 'Failed to get chat history' });
  }
});

// POST /api/chat/:matchId — send a message and get AI wingman reply
router.post('/:matchId', authenticate, validate(chatMessageSchema), async (req, res) => {
  try {
    const { matchId } = req.params;
    const { content } = req.validated;

    // Get match data
    const match = await queryOne(
      `SELECT id, name, compatibility, what_clicked, match_personality, icebreaker,
              interests, prompts
       FROM matches WHERE id = ? AND user_id = ? AND status = 'active'`,
      [matchId, req.user.id]
    );
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    // Get user's dating avatar for context
    const profile = await queryOne('SELECT dating_avatar FROM profiles WHERE user_id = ?', [req.user.id]);
    const userAvatar = profile?.dating_avatar
      ? (typeof profile.dating_avatar === 'string' ? JSON.parse(profile.dating_avatar) : profile.dating_avatar)
      : null;

    // Save user message
    const userMsgId = uuidv4();
    await query(
      'INSERT INTO chat_messages (id, user_id, match_id, role, content) VALUES (?, ?, ?, ?, ?)',
      [userMsgId, req.user.id, matchId, 'user', content]
    );

    // Get recent conversation history for context (last 20 messages)
    const history = await query(
      `SELECT role, content FROM chat_messages
       WHERE user_id = ? AND match_id = ?
       ORDER BY created_at DESC LIMIT 20`,
      [req.user.id, matchId.toString()]
    );

    // Build messages array for GPT (oldest first)
    const gptMessages = history.reverse().map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content,
    }));

    // Generate wingman response
    const systemPrompt = getWingmanPrompt(match, userAvatar);
    const aiResponse = await chatWithGPT(gptMessages, systemPrompt);

    // Save AI response
    const aiMsgId = uuidv4();
    await query(
      'INSERT INTO chat_messages (id, user_id, match_id, role, content) VALUES (?, ?, ?, ?, ?)',
      [aiMsgId, req.user.id, matchId, 'assistant', aiResponse]
    );

    res.json({
      userMessage: { id: userMsgId, role: 'user', content, created_at: new Date() },
      aiMessage: { id: aiMsgId, role: 'assistant', content: aiResponse, created_at: new Date() },
    });
  } catch (err) {
    console.error('Send chat error:', err);
    res.status(500).json({ error: 'Failed to send message' });
  }
});



module.exports = router;
