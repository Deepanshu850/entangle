const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, transaction } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { spinLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// GET /api/spins/balance — get current spin balance
router.get('/balance', authenticate, async (req, res) => {
  try {
    let balance = await queryOne('SELECT * FROM spin_balances WHERE user_id = ?', [req.user.id]);

    if (!balance) {
      // Create balance if not exists
      await query(
        'INSERT INTO spin_balances (id, user_id, free_spins_total, free_spins_used) VALUES (?, ?, 3, 0)',
        [uuidv4(), req.user.id]
      );
      balance = await queryOne('SELECT * FROM spin_balances WHERE user_id = ?', [req.user.id]);
    }

    // Check if daily reset needed for premium spins
    const today = new Date().toISOString().split('T')[0];
    if (balance.last_daily_reset !== today && balance.premium_spins_today > 0) {
      await query(
        'UPDATE spin_balances SET premium_spins_used_today = 0, last_daily_reset = ? WHERE user_id = ?',
        [today, req.user.id]
      );
      balance.premium_spins_used_today = 0;
      balance.last_daily_reset = today;
    }

    // Get active subscription for context
    const subscription = await queryOne(
      `SELECT p.spins_per_day, p.display_name, p.name as plan_name
       FROM subscriptions s JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = ? AND s.status = 'active' AND s.expires_at > NOW()
       ORDER BY s.created_at DESC LIMIT 1`,
      [req.user.id]
    );

    const freeRemaining = Math.max(0, balance.free_spins_total - balance.free_spins_used);
    const premiumRemaining = subscription
      ? Math.max(0, subscription.spins_per_day - balance.premium_spins_used_today)
      : 0;

    res.json({
      free: {
        total: balance.free_spins_total,
        used: balance.free_spins_used,
        remaining: freeRemaining,
      },
      premium: {
        dailyLimit: subscription?.spins_per_day || 0,
        usedToday: balance.premium_spins_used_today,
        remaining: premiumRemaining,
      },
      totalRemaining: freeRemaining + premiumRemaining,
      plan: subscription ? {
        name: subscription.plan_name,
        displayName: subscription.display_name,
        spinsPerDay: subscription.spins_per_day,
      } : null,
      lifetimeSpins: balance.total_spins_lifetime,
    });
  } catch (err) {
    console.error('Get spin balance error:', err);
    res.status(500).json({ error: 'Failed to get spin balance' });
  }
});

// POST /api/spins/use — consume a spin and run simulation
router.post('/use', authenticate, spinLimiter, async (req, res) => {
  try {
    const result = await transaction(async (conn) => {
      // Lock the balance row
      const [balanceRows] = await conn.execute(
        'SELECT * FROM spin_balances WHERE user_id = ? FOR UPDATE',
        [req.user.id]
      );
      const balance = balanceRows[0];

      if (!balance) {
        throw new Error('Spin balance not found');
      }

      // Check daily reset for premium
      const today = new Date().toISOString().split('T')[0];
      if (balance.last_daily_reset !== today) {
        await conn.execute(
          'UPDATE spin_balances SET premium_spins_used_today = 0, last_daily_reset = ? WHERE user_id = ?',
          [today, req.user.id]
        );
        balance.premium_spins_used_today = 0;
      }

      // Get active subscription
      const [subRows] = await conn.execute(
        `SELECT p.spins_per_day FROM subscriptions s JOIN plans p ON s.plan_id = p.id
         WHERE s.user_id = ? AND s.status = 'active' AND s.expires_at > NOW()
         ORDER BY s.created_at DESC LIMIT 1`,
        [req.user.id]
      );
      const subscription = subRows[0];

      // Determine which pool to deduct from
      const freeRemaining = balance.free_spins_total - balance.free_spins_used;
      const premiumRemaining = subscription
        ? subscription.spins_per_day - balance.premium_spins_used_today
        : 0;

      let spinType;

      if (freeRemaining > 0) {
        // Use free spin first
        await conn.execute(
          'UPDATE spin_balances SET free_spins_used = free_spins_used + 1, total_spins_lifetime = total_spins_lifetime + 1 WHERE user_id = ?',
          [req.user.id]
        );
        spinType = 'free';
      } else if (premiumRemaining > 0) {
        // Use premium spin
        await conn.execute(
          'UPDATE spin_balances SET premium_spins_used_today = premium_spins_used_today + 1, total_spins_lifetime = total_spins_lifetime + 1 WHERE user_id = ?',
          [req.user.id]
        );
        spinType = 'premium';
      } else {
        throw new Error('NO_SPINS');
      }

      // Record transaction
      const txId = uuidv4();
      await conn.execute(
        'INSERT INTO spin_transactions (id, user_id, type) VALUES (?, ?, ?)',
        [txId, req.user.id, spinType]
      );

      return { spinType, transactionId: txId };
    });

    // Now generate 3 matches (outside transaction to not hold lock)
    const { generateMatches } = require('../services/matching');
    const profile = await queryOne('SELECT dating_avatar FROM profiles WHERE user_id = ?', [req.user.id]);
    const avatarAnalysis = profile?.dating_avatar
      ? (typeof profile.dating_avatar === 'string' ? JSON.parse(profile.dating_avatar) : profile.dating_avatar)
      : null;

    const matches = await generateMatches(req.user.id, avatarAnalysis, 3);

    // Update spin transaction with first match ID (for audit trail)
    await query('UPDATE spin_transactions SET match_id = ? WHERE id = ?', [matches[0].id, result.transactionId]);

    // Track analytics
    await query(
      'INSERT INTO analytics_events (id, user_id, event_type, event_data) VALUES (?, ?, ?, ?)',
      [uuidv4(), req.user.id, 'spin_used', JSON.stringify({ type: result.spinType, matchIds: matches.map(m => m.id) })]
    );

    // Get updated balance
    const updatedBalance = await queryOne('SELECT * FROM spin_balances WHERE user_id = ?', [req.user.id]);
    const sub = await queryOne(
      `SELECT p.spins_per_day FROM subscriptions s JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = ? AND s.status = 'active' AND s.expires_at > NOW() LIMIT 1`,
      [req.user.id]
    );

    const freeRemaining = Math.max(0, updatedBalance.free_spins_total - updatedBalance.free_spins_used);
    const premiumRemaining = sub ? Math.max(0, sub.spins_per_day - updatedBalance.premium_spins_used_today) : 0;

    res.status(201).json({
      matches,
      spinType: result.spinType,
      remainingSpins: freeRemaining + premiumRemaining,
    });
  } catch (err) {
    if (err.message === 'NO_SPINS') {
      return res.status(403).json({
        error: 'No simulations remaining',
        code: 'NO_SPINS',
        message: 'Upgrade to Premium for more daily AI simulations',
      });
    }
    console.error('Use spin error:', err);
    res.status(500).json({ error: 'Failed to run simulation' });
  }
});

// GET /api/spins/history — spin transaction history
router.get('/history', authenticate, async (req, res) => {
  try {
    const { limit = 20, offset = 0 } = req.query;
    const transactions = await query(
      `SELECT st.*, m.name as match_name, m.compatibility
       FROM spin_transactions st
       LEFT JOIN matches m ON st.match_id = m.id
       WHERE st.user_id = ?
       ORDER BY st.created_at DESC
       LIMIT ${parseInt(limit) || 20} OFFSET ${parseInt(offset) || 0}`,
      [req.user.id]
    );
    res.json({ transactions });
  } catch (err) {
    console.error('Spin history error:', err);
    res.status(500).json({ error: 'Failed to get spin history' });
  }
});

module.exports = router;
