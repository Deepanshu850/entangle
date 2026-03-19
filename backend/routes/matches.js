const express = require('express');
const { query, queryOne } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { generateMatch, generateMatches, getUserMatches, getMatchById } = require('../services/matching');

const router = express.Router();

// GET /api/matches — list all matches for current user
router.get('/', authenticate, async (req, res) => {
  try {
    const { status = 'active', limit = 50, offset = 0 } = req.query;
    const matches = await getUserMatches(req.user.id, {
      status,
      limit: Math.min(parseInt(limit) || 50, 100),
      offset: parseInt(offset) || 0,
    });

    const total = await queryOne(
      'SELECT COUNT(*) as count FROM matches WHERE user_id = ? AND status = ?',
      [req.user.id, status]
    );

    res.json({
      matches,
      total: total?.count || 0,
      limit: parseInt(limit) || 50,
      offset: parseInt(offset) || 0,
    });
  } catch (err) {
    console.error('List matches error:', err);
    res.status(500).json({ error: 'Failed to get matches' });
  }
});

// GET /api/matches/:id — get single match detail
router.get('/:id', authenticate, async (req, res) => {
  try {
    const match = await getMatchById(req.params.id, req.user.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    res.json({ match });
  } catch (err) {
    console.error('Get match error:', err);
    res.status(500).json({ error: 'Failed to get match' });
  }
});

// POST /api/matches/simulate — run AI simulation to generate a new match
router.post('/simulate', authenticate, async (req, res) => {
  try {
    // Verify spin balance before generating match
    const spinBalance = await queryOne('SELECT * FROM spin_balances WHERE user_id = ?', [req.user.id]);
    if (spinBalance) {
      const freeRemaining = Math.max(0, (spinBalance.free_spins_total || 3) - (spinBalance.free_spins_used || 0));
      const premiumRemaining = Math.max(0, (spinBalance.premium_spins_today || 0) - (spinBalance.premium_spins_used_today || 0));
      if (freeRemaining + premiumRemaining <= 0) {
        return res.status(403).json({ error: 'No simulations remaining. Upgrade your plan for more.' });
      }
    }

    // Get user's dating avatar
    const profile = await queryOne('SELECT dating_avatar FROM profiles WHERE user_id = ?', [req.user.id]);
    if (!profile || !profile.dating_avatar) {
      return res.status(400).json({ error: 'Complete your deep dive first to generate matches' });
    }

    const avatarAnalysis = typeof profile.dating_avatar === 'string'
      ? JSON.parse(profile.dating_avatar)
      : profile.dating_avatar;

    // Generate 3 matches via AI (in parallel)
    const matches = await generateMatches(req.user.id, avatarAnalysis, 3);

    res.status(201).json({ matches });
  } catch (err) {
    console.error('Simulate match error:', err);
    res.status(500).json({ error: 'Failed to generate match. Please try again.' });
  }
});

// PUT /api/matches/:id/archive
router.put('/:id/archive', authenticate, async (req, res) => {
  try {
    await query(
      "UPDATE matches SET status = 'archived' WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );
    res.json({ message: 'Match archived' });
  } catch (err) {
    console.error('Archive match error:', err);
    res.status(500).json({ error: 'Failed to archive match' });
  }
});

// GET /api/matches/:id/insights — get detailed compatibility insights
router.get('/:id/insights', authenticate, async (req, res) => {
  try {
    const match = await getMatchById(req.params.id, req.user.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    res.json({
      insights: {
        compatibility: match.compatibility,
        communication_sync: match.communication_sync,
        values_alignment: match.values_alignment,
        conflict_resolution: match.conflict_resolution,
        what_clicked: match.what_clicked,
        first_date_sim: match.first_date_sim,
        first_argument_sim: match.first_argument_sim,
        long_term_sim: match.long_term_sim,
      },
    });
  } catch (err) {
    console.error('Get insights error:', err);
    res.status(500).json({ error: 'Failed to get insights' });
  }
});

module.exports = router;
