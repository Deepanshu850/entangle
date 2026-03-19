const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { validate, vibeAnswerSchema } = require('../utils/validators');

const router = express.Router();

// Vibe Check questions pool — 8 questions, each game picks 5
const VIBE_QUESTIONS = [
  {
    question: "It's Sunday morning. You're...",
    options: ["Sleeping in till noon 😴", "At a cafe with a book ☕", "Hitting the gym 💪", "Making breakfast for someone 🍳"],
  },
  {
    question: "Your love language is...",
    options: ["Words of affirmation 💬", "Quality time together ⏰", "Physical touch 🤗", "Acts of service 🎁"],
  },
  {
    question: "In a conflict, you...",
    options: ["Talk it out immediately 🗣️", "Need space first 🧘", "Write a long text 📝", "Use humor to defuse 😂"],
  },
  {
    question: "Ideal date night?",
    options: ["Fancy dinner 🍷", "Netflix & cook together 🍿", "Adventure activity 🎢", "Live music or comedy 🎵"],
  },
  {
    question: "Your biggest flex?",
    options: ["Career hustle 💼", "Emotional intelligence 🧠", "Cooking skills 👨‍🍳", "Spotify playlists 🎧"],
  },
  {
    question: "5 years from now?",
    options: ["Corner office energy 📈", "Traveling the world 🌍", "Starting a family 👶", "Building something creative 🎨"],
  },
  {
    question: "Red flag you ignore?",
    options: ["Bad texter 📱", "Always late ⏰", "Too many friends of opposite gender 👀", "Doesn't like pets 🐕"],
  },
  {
    question: "The way to your heart?",
    options: ["Make me laugh 😆", "Remember the small things 🌸", "Be ambitious 🚀", "Just be real with me 💯"],
  },
];

// POST /api/vibe-checks/:matchId/start — start a vibe check
router.post('/:matchId/start', authenticate, async (req, res) => {
  try {
    const { matchId } = req.params;

    // Verify match belongs to user
    const match = await queryOne(
      "SELECT id, name, match_personality, interests FROM matches WHERE id = ? AND user_id = ? AND status = 'active'",
      [matchId, req.user.id]
    );
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    // Check for existing incomplete vibe check
    const existing = await queryOne(
      "SELECT id FROM vibe_checks WHERE user_id = ? AND match_id = ? AND status = 'in_progress'",
      [req.user.id, matchId]
    );
    if (existing) {
      return res.status(400).json({ error: 'You already have a vibe check in progress with this match', vibeCheckId: existing.id });
    }

    // Pick 5 random questions from the pool
    const shuffled = [...VIBE_QUESTIONS].sort(() => Math.random() - 0.5);
    const selectedQuestions = shuffled.slice(0, 5);

    // Generate match's answers based on their personality
    const matchAnswers = selectedQuestions.map(() => Math.floor(Math.random() * 4));

    const vibeCheckId = uuidv4();
    await query(
      `INSERT INTO vibe_checks (id, user_id, match_id, questions, match_answers, status)
       VALUES (?, ?, ?, ?, ?, 'in_progress')`,
      [vibeCheckId, req.user.id, matchId, JSON.stringify(selectedQuestions), JSON.stringify(matchAnswers)]
    );

    res.status(201).json({
      vibeCheckId,
      questions: selectedQuestions,
      matchName: match.name,
    });
  } catch (err) {
    console.error('Start vibe check error:', err);
    res.status(500).json({ error: 'Failed to start vibe check' });
  }
});

// POST /api/vibe-checks/:id/answer — submit answer for a question
router.post('/:id/answer', authenticate, validate(vibeAnswerSchema), async (req, res) => {
  try {
    const { id } = req.params;
    const { questionIndex, answerIndex } = req.validated;

    const vibeCheck = await queryOne(
      "SELECT * FROM vibe_checks WHERE id = ? AND user_id = ? AND status = 'in_progress'",
      [id, req.user.id]
    );
    if (!vibeCheck) {
      return res.status(404).json({ error: 'Vibe check not found or already completed' });
    }

    const userAnswers = vibeCheck.user_answers
      ? (typeof vibeCheck.user_answers === 'string' ? JSON.parse(vibeCheck.user_answers) : vibeCheck.user_answers)
      : {};

    userAnswers[questionIndex] = answerIndex;

    await query(
      'UPDATE vibe_checks SET user_answers = ? WHERE id = ?',
      [JSON.stringify(userAnswers), id]
    );

    const questions = typeof vibeCheck.questions === 'string' ? JSON.parse(vibeCheck.questions) : vibeCheck.questions;
    const answeredCount = Object.keys(userAnswers).length;
    const totalQuestions = questions.length;

    res.json({
      answered: answeredCount,
      total: totalQuestions,
      isComplete: answeredCount >= totalQuestions,
    });
  } catch (err) {
    console.error('Answer vibe check error:', err);
    res.status(500).json({ error: 'Failed to submit answer' });
  }
});

// POST /api/vibe-checks/:id/complete — finalize and score
router.post('/:id/complete', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const vibeCheck = await queryOne(
      "SELECT * FROM vibe_checks WHERE id = ? AND user_id = ? AND status = 'in_progress'",
      [id, req.user.id]
    );
    if (!vibeCheck) {
      return res.status(404).json({ error: 'Vibe check not found or already completed' });
    }

    const userAnswers = typeof vibeCheck.user_answers === 'string' ? JSON.parse(vibeCheck.user_answers) : (vibeCheck.user_answers || {});
    const matchAnswers = typeof vibeCheck.match_answers === 'string' ? JSON.parse(vibeCheck.match_answers) : vibeCheck.match_answers;
    const questions = typeof vibeCheck.questions === 'string' ? JSON.parse(vibeCheck.questions) : vibeCheck.questions;

    if (Object.keys(userAnswers).length < questions.length) {
      return res.status(400).json({ error: 'Please answer all questions before completing' });
    }

    // Calculate vibe score — matching answers = 20 pts each (5 questions = 100 max)
    let matchCount = 0;
    for (let i = 0; i < questions.length; i++) {
      if (userAnswers[i] === matchAnswers[i]) {
        matchCount++;
      }
    }

    // Score: 40-100 range (base 40 + matching bonus)
    const vibeScore = Math.min(100, 40 + Math.round((matchCount / questions.length) * 60));

    await query(
      "UPDATE vibe_checks SET status = 'completed', vibe_score = ?, completed_at = NOW() WHERE id = ?",
      [vibeScore, id]
    );

    // Get match name for response
    const match = await queryOne('SELECT name FROM matches WHERE id = ?', [vibeCheck.match_id]);

    // Build result breakdown
    const breakdown = questions.map((q, i) => ({
      question: q.question,
      yourAnswer: q.options[userAnswers[i]],
      theirAnswer: q.options[matchAnswers[i]],
      matched: userAnswers[i] === matchAnswers[i],
    }));

    // Track analytics
    await query(
      'INSERT INTO analytics_events (id, user_id, event_type, event_data) VALUES (?, ?, ?, ?)',
      [uuidv4(), req.user.id, 'vibe_check_completed', JSON.stringify({
        matchId: vibeCheck.match_id,
        vibeScore,
        matchCount,
      })]
    );

    res.json({
      vibeScore,
      matchName: match?.name || 'Your match',
      breakdown,
      message: vibeScore >= 80 ? "You two are on the same wavelength!" :
               vibeScore >= 60 ? "Good vibes! You've got some common ground." :
               "Opposites attract? You see things differently — could be exciting!",
    });
  } catch (err) {
    console.error('Complete vibe check error:', err);
    res.status(500).json({ error: 'Failed to complete vibe check' });
  }
});

// GET /api/vibe-checks/:matchId — get vibe check result for a match
router.get('/:matchId', authenticate, async (req, res) => {
  try {
    const vibeCheck = await queryOne(
      `SELECT id, vibe_score, status, questions, user_answers, match_answers, created_at, completed_at
       FROM vibe_checks WHERE user_id = ? AND match_id = ?
       ORDER BY created_at DESC LIMIT 1`,
      [req.user.id, req.params.matchId]
    );

    if (!vibeCheck) {
      return res.json({ vibeCheck: null });
    }

    const result = {
      ...vibeCheck,
      questions: typeof vibeCheck.questions === 'string' ? JSON.parse(vibeCheck.questions) : vibeCheck.questions,
      user_answers: typeof vibeCheck.user_answers === 'string' ? JSON.parse(vibeCheck.user_answers) : vibeCheck.user_answers,
      match_answers: typeof vibeCheck.match_answers === 'string' ? JSON.parse(vibeCheck.match_answers) : vibeCheck.match_answers,
    };

    res.json({ vibeCheck: result });
  } catch (err) {
    console.error('Get vibe check error:', err);
    res.status(500).json({ error: 'Failed to get vibe check' });
  }
});

module.exports = router;
