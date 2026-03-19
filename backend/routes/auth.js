const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { query, queryOne, transaction } = require('../config/database');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, hashToken } = require('../utils/jwt');
const { validate, signupSchema, loginSchema } = require('../utils/validators');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();

// POST /api/auth/signup
router.post('/signup', authLimiter, validate(signupSchema), async (req, res) => {
  try {
    const { name, email, password } = req.validated;

    // Check if user already exists
    const existing = await queryOne('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'Account already exists with this email' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);
    const userId = uuidv4();

    // Create user, profile, and spin balance atomically
    await transaction(async (conn) => {
      await conn.execute(
        'INSERT INTO users (id, email, password_hash, name) VALUES (?, ?, ?, ?)',
        [userId, email, passwordHash, name]
      );
      await conn.execute(
        'INSERT INTO profiles (id, user_id) VALUES (?, ?)',
        [uuidv4(), userId]
      );
      await conn.execute(
        'INSERT INTO spin_balances (id, user_id, free_spins_total, free_spins_used) VALUES (?, ?, 3, 0)',
        [uuidv4(), userId]
      );
    });

    const user = { id: userId, email, name };

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Store refresh token
    await query(
      'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))',
      [uuidv4(), userId, hashToken(refreshToken)]
    );

    // Track analytics (non-critical, outside transaction)
    try {
      await query(
        'INSERT INTO analytics_events (id, user_id, event_type, event_data) VALUES (?, ?, ?, ?)',
        [uuidv4(), userId, 'signup', JSON.stringify({ method: 'email' })]
      );
    } catch {}

    res.status(201).json({
      user: { id: userId, email, name, isVerified: false },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.validated;

    const user = await queryOne(
      'SELECT id, email, name, password_hash, is_verified, is_active FROM users WHERE email = ? AND deleted_at IS NULL',
      [email]
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Store refresh token
    await query(
      'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))',
      [uuidv4(), user.id, hashToken(refreshToken)]
    );

    // Update last active
    await query('UPDATE users SET last_active_at = NOW() WHERE id = ?', [user.id]);

    res.json({
      user: { id: user.id, email: user.email, name: user.name, isVerified: !!user.is_verified },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Failed to log in' });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token required' });
    }

    // Verify JWT
    const decoded = verifyRefreshToken(refreshToken);
    const tokenHash = hashToken(refreshToken);

    // Check if token exists and not revoked
    const storedToken = await queryOne(
      'SELECT id, user_id FROM refresh_tokens WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > NOW()',
      [tokenHash]
    );

    if (!storedToken) {
      return res.status(401).json({ error: 'Invalid or expired refresh token' });
    }

    // Get user
    const user = await queryOne(
      'SELECT id, email, name, is_verified FROM users WHERE id = ? AND is_active = TRUE',
      [storedToken.user_id]
    );

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Revoke old refresh token (rotation)
    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [storedToken.id]);

    // Generate new tokens
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    // Store new refresh token
    await query(
      'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))',
      [uuidv4(), user.id, hashToken(newRefreshToken)]
    );

    res.json({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (err) {
    console.error('Token refresh error:', err);
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', authenticate, async (req, res) => {
  try {
    // Revoke all refresh tokens for this user
    await query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [req.user.id]);
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Failed to logout' });
  }
});

// GET /api/auth/me — get current user
router.get('/me', authenticate, async (req, res) => {
  try {
    const profile = await queryOne('SELECT * FROM profiles WHERE user_id = ?', [req.user.id]);
    const subscription = await queryOne(
      `SELECT s.*, p.name as plan_name, p.display_name, p.spins_per_day, p.price_inr
       FROM subscriptions s JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = ? AND s.status = 'active' AND s.expires_at > NOW()
       ORDER BY s.created_at DESC LIMIT 1`,
      [req.user.id]
    );
    const spinBalance = await queryOne('SELECT * FROM spin_balances WHERE user_id = ?', [req.user.id]);

    res.json({
      user: req.user,
      profile: profile ? {
        ...profile,
        interests: typeof profile.interests === 'string' ? JSON.parse(profile.interests) : (profile.interests || []),
        dating_avatar: typeof profile.dating_avatar === 'string' ? JSON.parse(profile.dating_avatar) : profile.dating_avatar,
      } : null,
      subscription: subscription || null,
      spinBalance: spinBalance || null,
    });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ error: 'Failed to get user data' });
  }
});

module.exports = router;
