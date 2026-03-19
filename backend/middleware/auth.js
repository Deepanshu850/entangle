const { verifyAccessToken } = require('../utils/jwt');
const { queryOne } = require('../config/database');

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access token required' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAccessToken(token);
    const user = await queryOne(
      'SELECT id, email, name, is_verified, is_active FROM users WHERE id = ? AND is_active = TRUE AND deleted_at IS NULL',
      [decoded.userId]
    );
    if (!user) {
      return res.status(401).json({ error: 'User not found or deactivated' });
    }
    req.user = user;
    // Update last active (fire-and-forget, don't block request)
    queryOne('UPDATE users SET last_active_at = NOW() WHERE id = ?', [user.id]).catch(() => {});
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Optional auth — attaches user if token present, but doesn't fail
async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);
    const user = await queryOne(
      'SELECT id, email, name, is_verified, is_active FROM users WHERE id = ? AND is_active = TRUE',
      [decoded.userId]
    );
    if (user) req.user = user;
  } catch (_) {
    // Silent fail for optional auth
  }
  next();
}

module.exports = { authenticate, optionalAuth };
