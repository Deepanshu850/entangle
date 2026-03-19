require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { testConnection } = require('./config/database');
const { apiLimiter } = require('./middleware/rateLimit');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Security & Parsing ───
app.use(helmet());
const corsOrigin = process.env.CORS_ORIGIN || (process.env.NODE_ENV === 'production' ? false : '*');
app.use(cors({
  origin: corsOrigin,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: corsOrigin !== '*',
}));
// Warn if insecure defaults are being used in production
if (process.env.NODE_ENV === 'production') {
  if (!process.env.CORS_ORIGIN) console.warn('WARNING: CORS_ORIGIN not set. CORS is disabled in production.');
  if (process.env.JWT_SECRET?.includes('dev-2024')) console.warn('WARNING: Using development JWT secrets in production! Set secure JWT_SECRET and JWT_REFRESH_SECRET.');
}

// Parse JSON for all routes except webhook (needs raw body)
const jsonParser = express.json({ limit: '10mb' });
app.use((req, res, next) => {
  if (req.originalUrl === '/api/payments/webhook') {
    return next();
  }
  jsonParser(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Global rate limit
app.use('/api/', apiLimiter);

// ─── Health Check ───
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' });
});

// ─── Routes ───
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/matches', require('./routes/matches'));
app.use('/api/spins', require('./routes/spins'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/vibe-checks', require('./routes/vibe-checks'));
app.use('/api/likes', require('./routes/likes'));

// ─── 404 Handler ───
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ─── Global Error Handler ───
app.use((err, req, res, _next) => {
  console.error('Unhandled error on', req.method, req.originalUrl, ':', err.message, err.stack?.substring(0, 300));
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start Server ───
async function start() {
  const dbOk = await testConnection();
  if (!dbOk) {
    console.error('Cannot start without database. Check your DB_* env vars.');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Entangle API running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });
}

start();

module.exports = app;
