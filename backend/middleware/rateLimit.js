const rateLimit = require('express-rate-limit');

// General API rate limit
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});

// Strict limit for auth endpoints (prevent brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts, please try again in 15 minutes' },
});

// Spin rate limit (prevent rapid-fire simulations)
const spinLimiter = rateLimit({
  windowMs: 5000, // 5 seconds
  max: 1,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Please wait before running another simulation' },
});

// Payment rate limit
const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many payment attempts' },
});

module.exports = { apiLimiter, authLimiter, spinLimiter, paymentLimiter };
