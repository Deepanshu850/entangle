# Entangle — Deployment & API Documentation

## Table of Contents
1. [Architecture Overview](#architecture-overview)
2. [Backend Deployment](#backend-deployment)
3. [Frontend Deployment (iOS & Android)](#frontend-deployment)
4. [Environment Variables](#environment-variables)
5. [Database Setup](#database-setup)
6. [API Endpoints Reference](#api-endpoints-reference)
7. [Stripe Payment Integration](#stripe-payment-integration)
8. [Production Checklist](#production-checklist)

---

## Architecture Overview

```
┌─────────────────────────┐     ┌─────────────────────────────┐
│   React Native (Expo)   │────▶│   Express.js Backend API    │
│   iOS / Android / Web   │◀────│   Port 3000                 │
└─────────────────────────┘     └──────────┬──────────────────┘
                                           │
                              ┌────────────┼────────────────┐
                              ▼            ▼                ▼
                         ┌────────┐  ┌──────────┐   ┌────────────┐
                         │ MySQL  │  │ OpenAI   │   │  Stripe    │
                         │ DB     │  │ GPT-4o   │   │  Payments  │
                         └────────┘  └──────────┘   └────────────┘
```

- **Frontend**: React Native (Expo SDK 54) — single `App.js` file
- **Backend**: Node.js + Express.js REST API
- **Database**: MySQL 8.0+ with InnoDB
- **AI**: OpenAI GPT-4o-mini for match simulation, deep dive, wingman chat
- **Payments**: Stripe Checkout Sessions (INR)
- **Auth**: JWT with refresh token rotation

---

## Backend Deployment

### Prerequisites
- Node.js 18+ (LTS recommended)
- MySQL 8.0+
- OpenAI API key
- Stripe account (test or live keys)

### Steps

```bash
# 1. Clone and navigate to backend
cd backend

# 2. Install dependencies
npm install

# 3. Create .env from template
cp .env.example .env
# Edit .env with your actual values (see Environment Variables section)

# 4. Create MySQL database
mysql -u root -p -e "CREATE DATABASE entangle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 5. Run migrations (creates all tables)
npm run migrate

# 6. (Optional) Seed demo data
npm run seed

# 7. Start server
npm start          # Production
npm run dev        # Development (with nodemon auto-reload)
```

### Production Server (PM2)

```bash
# Install PM2 globally
npm install -g pm2

# Start with PM2
pm2 start server.js --name entangle-api -i max

# Save PM2 process list
pm2 save

# Set up startup script (auto-restart on server reboot)
pm2 startup
```

### Production Server (Docker)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

### Reverse Proxy (Nginx)

```nginx
server {
    listen 443 ssl;
    server_name api.entangle.app;

    ssl_certificate     /etc/letsencrypt/live/api.entangle.app/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.entangle.app/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}

server {
    listen 80;
    server_name api.entangle.app;
    return 301 https://$server_name$request_uri;
}
```

---

## Frontend Deployment

### Update Production API URL

In `api.js`, update the production URL:

```javascript
const API_BASE = __DEV__
  ? 'http://localhost:3000/api'
  : 'https://api.entangle.app/api'; // ← Your actual backend domain
```

### Build for iOS

```bash
# Install EAS CLI
npm install -g eas-cli

# Log in to Expo account
eas login

# Configure build (first time only)
eas build:configure

# Build for iOS (App Store)
eas build --platform ios --profile production

# Submit to App Store
eas submit --platform ios
```

### Build for Android

```bash
# Build for Android (Google Play)
eas build --platform android --profile production

# Submit to Google Play
eas submit --platform android
```

### EAS Build Configuration

Create `eas.json` in project root:

```json
{
  "cli": {
    "version": ">= 3.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {}
  }
}
```

### App Store Requirements
- **iOS Bundle ID**: `app.entangle.mobile` (configured in `app.json`)
- **Android Package**: `app.entangle.mobile` (configured in `app.json`)
- **Icons**: Ensure `assets/icon.png` (1024x1024) and adaptive icons exist
- **Splash Screen**: `assets/splash-icon.png`
- **Privacy Policy URL**: Required for both stores
- **Age Rating**: 17+ (dating app)

---

## Environment Variables

### Backend `.env` (Production)

```bash
# Server
PORT=3000
NODE_ENV=production
CORS_ORIGIN=https://entangle.app          # Your frontend domain (or * for dev)
FRONTEND_URL=https://entangle.app

# MySQL
DB_HOST=your-db-host.com
DB_PORT=3306
DB_USER=entangle_prod
DB_PASSWORD=<strong-password>
DB_NAME=entangle

# JWT — CRITICAL: Generate unique random secrets!
# Run: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
JWT_SECRET=<64-char-random-hex>
JWT_REFRESH_SECRET=<different-64-char-random-hex>
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# OpenAI
OPENAI_API_KEY=sk-proj-your-production-key

# Stripe (Live keys for production)
STRIPE_SECRET_KEY=sk_live_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_live_your_stripe_publishable_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# File uploads
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
```

### How to Generate JWT Secrets

```bash
# Generate JWT_SECRET
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Generate JWT_REFRESH_SECRET (run again for a different value)
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## Database Setup

### MySQL Configuration

```sql
-- Create database
CREATE DATABASE entangle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Create production user (don't use root in production!)
CREATE USER 'entangle_prod'@'%' IDENTIFIED BY 'your-strong-password';
GRANT SELECT, INSERT, UPDATE, DELETE ON entangle.* TO 'entangle_prod'@'%';
FLUSH PRIVILEGES;
```

### Tables (auto-created by `npm run migrate`)

| Table | Purpose |
|-------|---------|
| `users` | User accounts (email, password hash, name) |
| `profiles` | Dating profiles (age, gender, bio, interests, dating avatar) |
| `user_photos` | Profile photos (up to 6 per user) |
| `refresh_tokens` | JWT refresh tokens (hashed, with expiry) |
| `matches` | AI-generated match profiles |
| `spin_balances` | Free + premium spin quotas per user |
| `spin_transactions` | Spin usage audit trail |
| `plans` | Subscription tiers (Starter/Popular/Unlimited) |
| `subscriptions` | Active user subscriptions |
| `payments` | Payment transaction records |
| `chat_messages` | Wingman AI chat messages |
| `deep_dive_messages` | Profile building conversation (7 questions) |
| `vibe_checks` | Compatibility quiz results |
| `likes` | "Who liked you" records |
| `reports` | User reports |
| `blocks` | User blocks |
| `analytics_events` | Usage analytics |

### Default Plans (auto-seeded)

| Plan | Price (INR) | Spins/Day |
|------|------------|-----------|
| Starter | ₹299/mo | 10 |
| Popular | ₹499/mo | 25 |
| Unlimited | ₹999/mo | 100 |

All new users get **3 free spins** on signup.

---

## API Endpoints Reference

**Base URL**: `https://api.entangle.app/api`

**Authentication**: Bearer token in `Authorization` header
```
Authorization: Bearer <access_token>
```

### Health Check

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | No | Server health check |

**Response**: `{ "status": "ok", "timestamp": "...", "version": "1.0.0" }`

---

### Auth (`/api/auth`)

| Method | Endpoint | Auth | Rate Limit | Description |
|--------|----------|------|------------|-------------|
| POST | `/auth/signup` | No | 15/15min | Register new account |
| POST | `/auth/login` | No | 15/15min | Login with email/password |
| POST | `/auth/refresh` | No | — | Refresh access token |
| POST | `/auth/logout` | Yes | — | Logout (revokes all refresh tokens) |
| GET | `/auth/me` | Yes | — | Get current user + profile + subscription + spins |

#### POST `/auth/signup`
```json
// Request
{ "name": "Deepanshu", "email": "deep@example.com", "password": "securepass123" }

// Response (201)
{
  "user": { "id": "uuid", "email": "deep@example.com", "name": "Deepanshu", "isVerified": false },
  "accessToken": "eyJ...",
  "refreshToken": "eyJ..."
}
```

#### POST `/auth/login`
```json
// Request
{ "email": "deep@example.com", "password": "securepass123" }

// Response (200)
{
  "user": { "id": "uuid", "email": "...", "name": "...", "isVerified": true },
  "accessToken": "eyJ...",
  "refreshToken": "eyJ..."
}
```

#### POST `/auth/refresh`
```json
// Request
{ "refreshToken": "eyJ..." }

// Response (200)
{ "accessToken": "eyJ...(new)...", "refreshToken": "eyJ...(new)..." }
```
Note: Old refresh token is revoked (token rotation).

#### GET `/auth/me`
```json
// Response (200)
{
  "user": { "id": "uuid", "email": "...", "name": "...", "is_verified": true },
  "profile": { "age": 25, "gender": "male", "city": "Delhi", "bio": "...", "interests": [...], "dating_avatar": {...} },
  "subscription": { "plan_name": "Starter", "spins_per_day": 10, "expires_at": "..." } | null,
  "spinBalance": { "free_spins_total": 3, "free_spins_used": 1, "premium_spins_today": 10, "premium_spins_used_today": 3 }
}
```

---

### User Profile (`/api/users`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/users/profile` | Yes | Get full profile with photos |
| PUT | `/users/profile` | Yes | Update profile fields |
| POST | `/users/avatar` | Yes | Save dating avatar analysis |
| POST | `/users/photos` | Yes | Upload profile photos (max 6) |
| POST | `/users/verify` | Yes | Photo verification |
| POST | `/users/report` | Yes | Report a user/match |
| POST | `/users/block` | Yes | Block a match |
| POST | `/users/deep-dive` | Yes | Send deep dive conversation message |
| POST | `/users/build-avatar` | Yes | Generate dating avatar from conversation |
| POST | `/users/wingman-tip` | Yes | Get AI dating advice |
| DELETE | `/users/account` | Yes | Soft delete account |

#### PUT `/users/profile`
```json
// Request
{
  "age": 25,
  "gender": "male",          // male | female | non-binary | other
  "city": "Mumbai",
  "bio": "Love hiking and coffee",
  "profession": "Software Engineer",
  "intention": "relationship", // relationship | casual | friendship | marriage
  "interests": ["hiking", "coffee", "music"]
}

// Response (200)
{ "message": "Profile updated", "profile_completion": 85 }
```

#### POST `/users/deep-dive`
```json
// Request
{ "message": "I value honesty above everything..." }

// Response (200)
{
  "reply": "That's interesting! Tell me more about...",
  "questionNumber": 3,
  "isComplete": false
}
```
After question 7, `isComplete: true` and avatar is auto-generated.

#### POST `/users/wingman-tip`
```json
// Request
{ "matchId": "uuid", "lastMessage": "She said she loves traveling" }

// Response (200)
{ "tip": "Ask about her favorite travel destination and share yours..." }
```

---

### Matches (`/api/matches`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/matches` | Yes | List all matches (paginated) |
| GET | `/matches/:id` | Yes | Get single match detail |
| POST | `/matches/simulate` | Yes | Generate new AI match (uses 1 spin) |
| PUT | `/matches/:id/archive` | Yes | Archive a match |
| GET | `/matches/:id/insights` | Yes | Get compatibility insights |

#### GET `/matches`
```json
// Query params: ?status=active&limit=20&offset=0

// Response (200)
{
  "matches": [
    {
      "id": "uuid",
      "name": "Priya",
      "age": 24,
      "gender": "female",
      "city": "Mumbai",
      "profession": "Designer",
      "bio": "...",
      "compatibility_score": 87,
      "photos": ["url1", "url2"],
      "personality_traits": [...],
      "status": "active",
      "created_at": "2026-03-15T10:00:00Z"
    }
  ],
  "total": 10,
  "hasMore": false
}
```

#### POST `/matches/simulate`
```json
// Request (no body needed — uses authenticated user's avatar)

// Response (200)
{
  "match": {
    "id": "uuid",
    "name": "Ananya",
    "age": 23,
    "compatibility_score": 91,
    "photos": [...],
    "personality_traits": [...],
    "communication_style": "warm and expressive",
    "love_language": "Quality Time",
    ...
  }
}

// Error (403) — No spins remaining
{ "error": "No simulations remaining." }
```

---

### Spins (`/api/spins`)

| Method | Endpoint | Auth | Rate Limit | Description |
|--------|----------|------|------------|-------------|
| GET | `/spins/balance` | Yes | — | Get current spin balance |
| POST | `/spins/use` | Yes | 1/5sec | Use one spin + generate match |
| GET | `/spins/history` | Yes | — | Spin transaction history (last 20) |

#### GET `/spins/balance`
```json
// Response (200)
{
  "free": { "total": 3, "used": 2, "remaining": 1 },
  "premium": { "today": 10, "used": 3, "remaining": 7 },
  "totalRemaining": 8,
  "plan": "Starter"
}
```

#### POST `/spins/use`
```json
// Response (200)
{
  "match": { "id": "uuid", "name": "...", ... },
  "spinsRemaining": 7,
  "spinType": "premium"
}

// Error (403)
{ "error": "No spins remaining. Upgrade your plan for more!" }
```

---

### Chat / Wingman (`/api/chat`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/chat/unread/count` | Yes | Get unread message counts |
| GET | `/chat/:matchId` | Yes | Get chat history (last 50 messages) |
| POST | `/chat/:matchId` | Yes | Send message, get AI wingman response |

#### GET `/chat/unread/count`
```json
// Response (200)
{
  "unreadCount": 6,
  "unreadMatches": [
    { "matchId": "uuid", "matchName": "Priya", "count": 3 },
    { "matchId": "uuid", "matchName": "Ananya", "count": 3 }
  ]
}
```

#### POST `/chat/:matchId`
```json
// Request
{ "content": "Hey, how's your day going?" }

// Response (200)
{
  "userMessage": { "id": "uuid", "role": "user", "content": "Hey, how's your day going?", "created_at": "..." },
  "aiResponse": { "id": "uuid", "role": "assistant", "content": "Hey! Pretty good actually...", "created_at": "..." }
}
```

---

### Vibe Checks (`/api/vibe-checks`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/vibe-checks/:matchId/start` | Yes | Start a vibe check (5 random questions) |
| POST | `/vibe-checks/:id/answer` | Yes | Submit answer to a question |
| POST | `/vibe-checks/:id/complete` | Yes | Finalize and get score |
| GET | `/vibe-checks/:matchId` | Yes | Get last vibe check result |

#### POST `/vibe-checks/:matchId/start`
```json
// Response (200)
{
  "vibeCheckId": "uuid",
  "questions": [
    {
      "index": 0,
      "question": "What's your ideal Saturday?",
      "options": ["Adventure outdoors", "Cozy day in", "Social gathering", "Creative project"]
    },
    ...
  ]
}
```

#### POST `/vibe-checks/:id/complete`
```json
// Response (200)
{
  "score": 80,
  "breakdown": [
    { "question": "What's your ideal Saturday?", "yourAnswer": "Adventure outdoors", "theirAnswer": "Adventure outdoors", "matched": true },
    ...
  ],
  "message": "Great chemistry! You two are really in sync."
}
```

---

### Likes (`/api/likes`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/likes` | Yes | List users who liked you |
| GET | `/likes/count` | Yes | Get like count (total + unseen) |
| PUT | `/likes/mark-seen` | Yes | Mark all likes as seen |

#### GET `/likes/count`
```json
// Response (200)
{ "total": 5, "unseen": 2 }
```

---

### Payments (`/api/payments`)

| Method | Endpoint | Auth | Rate Limit | Description |
|--------|----------|------|------------|-------------|
| GET | `/payments/plans` | No | — | List subscription plans |
| GET | `/payments/subscription` | Yes | — | Get active subscription |
| POST | `/payments/create-order` | Yes | 5/60sec | Create Stripe checkout session |
| POST | `/payments/verify` | Yes | — | Verify payment + activate subscription |
| POST | `/payments/cancel` | Yes | — | Cancel subscription |
| GET | `/payments/history` | Yes | — | Payment history (last 20) |
| POST | `/payments/webhook` | No | — | Stripe webhook (raw body) |

#### GET `/payments/plans`
```json
// Response (200)
{
  "plans": [
    { "id": "uuid", "name": "starter", "display_name": "Starter", "spins_per_day": 10, "price_inr": 299, "features": [...] },
    { "id": "uuid", "name": "popular", "display_name": "Popular", "spins_per_day": 25, "price_inr": 499, "features": [...] },
    { "id": "uuid", "name": "unlimited", "display_name": "Unlimited", "spins_per_day": 100, "price_inr": 999, "features": [...] }
  ]
}
```

#### POST `/payments/create-order`
```json
// Request
{ "planId": "uuid" }

// Response (200) — With Stripe configured
{
  "orderId": "cs_test_...",
  "stripeUrl": "https://checkout.stripe.com/c/pay/cs_test_...",
  "isDemoMode": false
}

// Response (200) — Demo mode (no Stripe keys)
{
  "orderId": "demo_order_...",
  "isDemoMode": true
}
```

#### POST `/payments/verify`
```json
// Request
{ "stripeSessionId": "cs_test_...", "planId": "uuid" }

// Response (200)
{
  "message": "Subscription activated",
  "subscription": { "id": "uuid", "plan_name": "starter", "spins_per_day": 10, "expires_at": "..." }
}
```

---

## Stripe Payment Integration

### Setup

1. Create a Stripe account at [stripe.com](https://stripe.com)
2. Get your API keys from the Stripe Dashboard
3. Set up webhook endpoint

### Webhook Setup

1. In Stripe Dashboard → Developers → Webhooks
2. Add endpoint: `https://api.entangle.app/api/payments/webhook`
3. Select event: `checkout.session.completed`
4. Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`

### Test Cards

| Card Number | Scenario |
|-------------|----------|
| 4242 4242 4242 4242 | Successful payment |
| 4000 0000 0000 0002 | Declined |
| 4000 0025 0000 3155 | Requires authentication |

### Demo Mode

If `STRIPE_SECRET_KEY` is not set, the app runs in **demo mode**:
- Payment orders return `isDemoMode: true`
- Verification auto-activates subscription without real payment
- Useful for development and testing

### Going Live

1. Switch from `sk_test_` to `sk_live_` keys
2. Update webhook endpoint to production URL
3. Update webhook signing secret
4. Test with a real card (small amount)

---

## Production Checklist

### Security
- [ ] Generate unique JWT_SECRET (64+ char random hex)
- [ ] Generate unique JWT_REFRESH_SECRET (different from JWT_SECRET)
- [ ] Set NODE_ENV=production
- [ ] Set CORS_ORIGIN to your actual frontend domain
- [ ] Use HTTPS (SSL certificate via Let's Encrypt or cloud provider)
- [ ] Use a dedicated MySQL user (not root)
- [ ] Store .env outside of git (already in .gitignore)
- [ ] Use Stripe live keys (not test keys)
- [ ] Set up Stripe webhook with proper signing secret

### Database
- [ ] Run migrations: `npm run migrate`
- [ ] Seed plans: `npm run seed`
- [ ] Enable MySQL binary logging for point-in-time recovery
- [ ] Set up automated daily backups
- [ ] Use connection pooling (already configured — 20 connections)

### Backend Server
- [ ] Use process manager (PM2 or Docker)
- [ ] Set up Nginx reverse proxy with SSL
- [ ] Configure firewall (only expose ports 80/443)
- [ ] Set up log rotation
- [ ] Monitor server health via `/health` endpoint
- [ ] Set memory limits for Node.js: `node --max-old-space-size=512 server.js`

### Frontend (Mobile)
- [ ] Update `API_BASE` in `api.js` to production backend URL
- [ ] Create EAS build profile (`eas.json`)
- [ ] Build iOS: `eas build --platform ios --profile production`
- [ ] Build Android: `eas build --platform android --profile production`
- [ ] Test on real devices before submitting
- [ ] Submit to App Store / Google Play

### App Store Submission
- [ ] Privacy Policy URL
- [ ] Terms of Service URL
- [ ] App screenshots (iPhone, iPad, Android)
- [ ] App description and keywords
- [ ] Age rating: 17+ (dating content)
- [ ] Content rating questionnaire
- [ ] App icon (1024x1024 PNG, no transparency for iOS)

### Monitoring (Recommended)
- [ ] Set up error tracking (Sentry, Bugsnag)
- [ ] Set up uptime monitoring (UptimeRobot, Pingdom)
- [ ] Monitor OpenAI API usage and costs
- [ ] Monitor Stripe webhook delivery
- [ ] Set up database slow query logging

---

## Rate Limits

| Scope | Limit | Window |
|-------|-------|--------|
| Global API | 200 requests | 15 minutes |
| Auth (login/signup) | 15 requests | 15 minutes |
| Spin usage | 1 request | 5 seconds |
| Payment creation | 5 requests | 60 seconds |

---

## Project Structure

```
entangle/
├── App.js                  # Main React Native app (all screens)
├── api.js                  # API client with JWT token management
├── app.json                # Expo configuration
├── index.js                # Entry point
├── package.json            # Frontend dependencies
├── assets/                 # Icons, splash screen, fonts
│
└── backend/
    ├── server.js           # Express app setup + middleware
    ├── package.json        # Backend dependencies
    ├── .env.example        # Environment template
    │
    ├── config/
    │   └── database.js     # MySQL connection pool + helpers
    │
    ├── middleware/
    │   ├── auth.js         # JWT authentication middleware
    │   └── rateLimit.js    # Rate limiting middleware
    │
    ├── routes/
    │   ├── auth.js         # Signup, login, logout, refresh, me
    │   ├── users.js        # Profile, photos, deep-dive, avatar
    │   ├── matches.js      # Match listing, simulation, insights
    │   ├── spins.js        # Spin balance, usage, history
    │   ├── chat.js         # Wingman chat, unread counts
    │   ├── vibe-checks.js  # Compatibility quizzes
    │   ├── likes.js        # Who liked you
    │   └── payments.js     # Plans, orders, verification, webhook
    │
    ├── services/
    │   ├── ai.js           # OpenAI GPT integration + prompts
    │   ├── matching.js     # Match generation + photo assignment
    │   └── compatibility.js # Research-based compatibility engine
    │
    ├── utils/
    │   ├── jwt.js          # Token generation + verification
    │   └── validators.js   # Zod request validation schemas
    │
    └── migrations/
        ├── 001_initial.sql # Full database schema
        ├── run.js          # Migration runner
        └── seed.js         # Seed plans + demo data
```

---

## Quick Reference: Error Codes

| Status | Meaning |
|--------|---------|
| 400 | Bad request / validation error |
| 401 | Unauthorized / invalid token |
| 403 | Forbidden / no spins remaining / account deactivated |
| 404 | Not found |
| 409 | Conflict (e.g., email already exists) |
| 429 | Rate limited |
| 500 | Server error |

---

## Support

For issues, check:
1. Backend logs: `pm2 logs entangle-api`
2. Health endpoint: `GET /health`
3. Database connectivity: Check `DB_*` env vars
4. OpenAI: Verify API key and billing at platform.openai.com
5. Stripe: Check webhook logs in Stripe Dashboard
