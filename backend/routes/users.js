const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validate, profileUpdateSchema } = require('../utils/validators');
const { chatWithGPT, DEEP_DIVE_SYSTEM_PROMPT } = require('../services/ai');

const router = express.Router();

// GET /api/users/profile
router.get('/profile', authenticate, async (req, res) => {
  try {
    const profile = await queryOne('SELECT * FROM profiles WHERE user_id = ?', [req.user.id]);
    const photos = await query(
      'SELECT * FROM user_photos WHERE user_id = ? ORDER BY photo_order ASC',
      [req.user.id]
    );

    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json({
      profile: {
        ...profile,
        interests: typeof profile.interests === 'string' ? JSON.parse(profile.interests) : (profile.interests || []),
        dating_avatar: typeof profile.dating_avatar === 'string' ? JSON.parse(profile.dating_avatar) : profile.dating_avatar,
        conversation_history: typeof profile.conversation_history === 'string' ? JSON.parse(profile.conversation_history) : profile.conversation_history,
      },
      photos,
    });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

// PUT /api/users/profile
router.put('/profile', authenticate, validate(profileUpdateSchema), async (req, res) => {
  try {
    const updates = req.validated;
    const fields = [];
    const values = [];

    if (updates.age !== undefined) { fields.push('age = ?'); values.push(updates.age); }
    if (updates.gender !== undefined) { fields.push('gender = ?'); values.push(updates.gender); }
    if (updates.city !== undefined) { fields.push('city = ?'); values.push(updates.city); }
    if (updates.bio !== undefined) { fields.push('bio = ?'); values.push(updates.bio); }
    if (updates.profession !== undefined) { fields.push('profession = ?'); values.push(updates.profession); }
    if (updates.intention !== undefined) { fields.push('intention = ?'); values.push(updates.intention); }
    if (updates.interests !== undefined) { fields.push('interests = ?'); values.push(JSON.stringify(updates.interests)); }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    // Calculate profile completion
    const profile = await queryOne('SELECT * FROM profiles WHERE user_id = ?', [req.user.id]);
    const photoCount = await queryOne('SELECT COUNT(*) as count FROM user_photos WHERE user_id = ?', [req.user.id]);

    let completion = 0;
    const merged = { ...profile, ...updates };
    if (merged.age) completion += 15;
    if (merged.city) completion += 10;
    if (merged.bio) completion += 15;
    if (merged.profession) completion += 10;
    if (merged.intention) completion += 10;
    if (merged.interests && (typeof merged.interests === 'string' ? JSON.parse(merged.interests) : merged.interests).length > 0) completion += 10;
    if (merged.has_completed_deep_dive) completion += 20;
    if (photoCount?.count > 0) completion += 10;

    fields.push('profile_completion = ?');
    values.push(Math.min(100, completion));
    values.push(req.user.id);

    await query(`UPDATE profiles SET ${fields.join(', ')} WHERE user_id = ?`, values);

    const updated = await queryOne('SELECT * FROM profiles WHERE user_id = ?', [req.user.id]);
    res.json({
      profile: {
        ...updated,
        interests: typeof updated.interests === 'string' ? JSON.parse(updated.interests) : (updated.interests || []),
        dating_avatar: typeof updated.dating_avatar === 'string' ? JSON.parse(updated.dating_avatar) : updated.dating_avatar,
      },
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// POST /api/users/avatar — save dating avatar analysis
router.post('/avatar', authenticate, async (req, res) => {
  try {
    const { avatarAnalysis, conversationHistory } = req.body;

    if (!avatarAnalysis) {
      return res.status(400).json({ error: 'Avatar analysis data required' });
    }

    await query(
      `UPDATE profiles SET dating_avatar = ?, conversation_history = ?,
       has_completed_deep_dive = TRUE WHERE user_id = ?`,
      [JSON.stringify(avatarAnalysis), JSON.stringify(conversationHistory || []), req.user.id]
    );

    res.json({ message: 'Dating avatar saved', avatarAnalysis });
  } catch (err) {
    console.error('Save avatar error:', err);
    res.status(500).json({ error: 'Failed to save avatar' });
  }
});

// POST /api/users/photos — upload photo URLs
router.post('/photos', authenticate, async (req, res) => {
  try {
    const { photos } = req.body;
    if (!Array.isArray(photos) || photos.length === 0) {
      return res.status(400).json({ error: 'Photos array required' });
    }
    if (photos.length > 6) {
      return res.status(400).json({ error: 'Maximum 6 photos allowed' });
    }

    // Remove existing photos
    await query('DELETE FROM user_photos WHERE user_id = ?', [req.user.id]);

    // Insert new photos
    for (let i = 0; i < photos.length; i++) {
      await query(
        'INSERT INTO user_photos (id, user_id, photo_url, photo_order, is_primary, moderation_status) VALUES (?, ?, ?, ?, ?, ?)',
        [uuidv4(), req.user.id, photos[i], i, i === 0, 'approved']
      );
    }

    await query('UPDATE profiles SET has_completed_photos = TRUE WHERE user_id = ?', [req.user.id]);

    const savedPhotos = await query(
      'SELECT * FROM user_photos WHERE user_id = ? ORDER BY photo_order ASC',
      [req.user.id]
    );

    res.json({ photos: savedPhotos });
  } catch (err) {
    console.error('Upload photos error:', err);
    res.status(500).json({ error: 'Failed to save photos' });
  }
});

// POST /api/users/verify — photo verification
router.post('/verify', authenticate, async (req, res) => {
  try {
    // In production: compare selfie with profile photos using Vision AI
    // For now: auto-approve verification
    await query('UPDATE users SET is_verified = TRUE WHERE id = ?', [req.user.id]);

    res.json({ verified: true, message: 'Profile verified successfully' });
  } catch (err) {
    console.error('Verification error:', err);
    res.status(500).json({ error: 'Verification failed' });
  }
});

// POST /api/users/report
router.post('/report', authenticate, async (req, res) => {
  try {
    const { matchId, reason, details } = req.body;
    if (!reason) {
      return res.status(400).json({ error: 'Report reason required' });
    }

    await query(
      'INSERT INTO reports (id, reporter_id, reported_match_id, reason, details) VALUES (?, ?, ?, ?, ?)',
      [uuidv4(), req.user.id, matchId || null, reason, details || null]
    );

    // If match, update status
    if (matchId) {
      await query("UPDATE matches SET status = 'reported' WHERE id = ? AND user_id = ?", [matchId, req.user.id]);
    }

    res.json({ message: 'Report submitted successfully' });
  } catch (err) {
    console.error('Report error:', err);
    res.status(500).json({ error: 'Failed to submit report' });
  }
});

// POST /api/users/block
router.post('/block', authenticate, async (req, res) => {
  try {
    const { matchId } = req.body;
    if (!matchId) {
      return res.status(400).json({ error: 'Match ID required' });
    }

    await query(
      'INSERT IGNORE INTO blocks (id, blocker_id, blocked_match_id) VALUES (?, ?, ?)',
      [uuidv4(), req.user.id, matchId]
    );
    await query("UPDATE matches SET status = 'blocked' WHERE id = ? AND user_id = ?", [matchId, req.user.id]);

    res.json({ message: 'User blocked successfully' });
  } catch (err) {
    console.error('Block error:', err);
    res.status(500).json({ error: 'Failed to block user' });
  }
});

// POST /api/users/deep-dive — send message in deep dive conversation, get AI response
router.post('/deep-dive', authenticate, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Message content required' });
    }

    // Get existing conversation history
    const profile = await queryOne('SELECT conversation_history FROM profiles WHERE user_id = ?', [req.user.id]);
    const history = profile?.conversation_history
      ? (typeof profile.conversation_history === 'string' ? JSON.parse(profile.conversation_history) : profile.conversation_history)
      : [];

    // Save user message
    const userMsgId = uuidv4();
    const questionNumber = Math.floor(history.length / 2) + 1;
    await query(
      'INSERT INTO deep_dive_messages (id, user_id, role, content, question_number) VALUES (?, ?, ?, ?, ?)',
      [userMsgId, req.user.id, 'user', content.trim(), questionNumber]
    );

    // Build messages for GPT
    const gptMessages = [...history, { role: 'user', content: content.trim() }];

    // Get AI response
    const aiResponse = await chatWithGPT(
      gptMessages.map(m => ({ role: m.role, content: m.content })),
      DEEP_DIVE_SYSTEM_PROMPT
    );

    // Save AI message
    const aiMsgId = uuidv4();
    await query(
      'INSERT INTO deep_dive_messages (id, user_id, role, content, question_number) VALUES (?, ?, ?, ?, ?)',
      [aiMsgId, req.user.id, 'assistant', aiResponse, questionNumber]
    );

    // Update conversation history in profile
    const updatedHistory = [...gptMessages, { role: 'assistant', content: aiResponse }];
    await query(
      'UPDATE profiles SET conversation_history = ? WHERE user_id = ?',
      [JSON.stringify(updatedHistory), req.user.id]
    );

    // Check if AI returned JSON (avatar analysis) — means deep dive is complete
    let avatarAnalysis = null;
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch && questionNumber >= 7) {
        avatarAnalysis = JSON.parse(jsonMatch[0]);
        await query(
          'UPDATE profiles SET dating_avatar = ?, has_completed_deep_dive = TRUE WHERE user_id = ?',
          [JSON.stringify(avatarAnalysis), req.user.id]
        );
      }
    } catch {
      // Not JSON yet — continue conversation
    }

    res.json({
      message: aiResponse,
      isComplete: !!avatarAnalysis,
      avatarAnalysis,
      questionNumber,
    });
  } catch (err) {
    console.error('Deep dive error:', err);
    res.status(500).json({ error: 'Failed to process deep dive message' });
  }
});

// POST /api/users/build-avatar — analyze conversation and build dating avatar
router.post('/build-avatar', authenticate, async (req, res) => {
  try {
    const { conversationHistory } = req.body;
    if (!conversationHistory || !Array.isArray(conversationHistory) || conversationHistory.length === 0) {
      return res.status(400).json({ error: 'Conversation history required' });
    }

    const analysisPrompt = `Based on this deep conversation, create a comprehensive Dating Avatar analysis. Be specific — reference actual things the person said.

CONVERSATION:
${conversationHistory.map(m => `${m.role}: ${m.content}`).join('\n\n')}

Return ONLY this JSON:
{
  "communication_style": {"label": "Communication Style", "value": "2-3 word phrase", "detail": "1 sentence referencing what they said"},
  "conflict_approach": {"label": "Conflict Approach", "value": "2-3 word phrase", "detail": "1 sentence"},
  "values_anchor": {"label": "Core Value", "value": "2-3 word phrase", "detail": "1 sentence"},
  "attachment_style": {"label": "Attachment Style", "value": "one of: Secure, Anxious, Avoidant, Secure-Leaning", "detail": "1 sentence"},
  "love_language": {"label": "Love Language", "value": "primary love language", "detail": "1 sentence"},
  "dealbreakers": ["dealbreaker 1", "dealbreaker 2"],
  "summary": "3-4 sentence summary of who this person is as a partner, referencing specific things from the conversation",
  "emotional_needs": "1-2 sentences about what they need emotionally",
  "life_vision": "1-2 sentences about their ideal future"
}`;

    const result = await chatWithGPT(
      [{ role: 'user', content: analysisPrompt }],
      'You are a relationship psychology AI. Return only valid JSON.'
    );

    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return res.status(500).json({ error: 'Failed to generate avatar analysis' });
    }

    const avatarAnalysis = JSON.parse(jsonMatch[0]);

    // Save to DB
    await query(
      `UPDATE profiles SET dating_avatar = ?, conversation_history = ?,
       has_completed_deep_dive = TRUE WHERE user_id = ?`,
      [JSON.stringify(avatarAnalysis), JSON.stringify(conversationHistory), req.user.id]
    );

    res.json({ avatarAnalysis });
  } catch (err) {
    console.error('Build avatar error:', err);
    res.status(500).json({ error: 'Failed to build avatar' });
  }
});

// POST /api/users/wingman-tip — get a wingman tip for a chat message
router.post('/wingman-tip', authenticate, async (req, res) => {
  try {
    const { lastMessage, matchData, avatarSummary } = req.body;
    if (!lastMessage) {
      return res.status(400).json({ error: 'Last message required' });
    }

    const system = `You are the Entangle Wingman. Give SHORT (1-2 sentences), specific dating advice based on the user's personality. Be actionable, not generic.

USER: ${avatarSummary || 'Values authenticity and depth'}
MATCH: ${matchData?.match_personality || 'Warm and genuine'}`;

    const tip = await chatWithGPT(
      [{ role: 'user', content: `Match just said: "${lastMessage}". Quick tip for the user?` }],
      system
    );

    res.json({ tip });
  } catch (err) {
    console.error('Wingman tip error:', err);
    res.status(500).json({ error: 'Failed to get wingman tip' });
  }
});

// DELETE /api/users/account — soft delete
router.delete('/account', authenticate, async (req, res) => {
  try {
    await query('UPDATE users SET deleted_at = NOW(), is_active = FALSE WHERE id = ?', [req.user.id]);
    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Account deleted' });
  } catch (err) {
    console.error('Delete account error:', err);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

module.exports = router;
