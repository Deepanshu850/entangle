# Entangle - Production System Design
## Architected for Billions of Users

---

## 1. High-Level Architecture

```
                        ┌──────────────────────────────────┐
                        │         CDN (CloudFlare)          │
                        │   Static Assets + Edge Caching    │
                        └──────────────┬───────────────────┘
                                       │
                        ┌──────────────▼───────────────────┐
                        │     Global Load Balancer (L7)     │
                        │   Google Cloud Global LB / AWS    │
                        │   ALB with GeoDNS routing         │
                        └──────────────┬───────────────────┘
                                       │
              ┌────────────────────────┼────────────────────────┐
              │                        │                        │
    ┌─────────▼──────────┐  ┌─────────▼──────────┐  ┌─────────▼──────────┐
    │   Region: US-West  │  │  Region: AP-South   │  │  Region: EU-West   │
    │   (us-west1)       │  │  (asia-south1)      │  │  (europe-west1)    │
    └─────────┬──────────┘  └─────────┬──────────┘  └─────────┬──────────┘
              │                        │                        │
    ┌─────────▼──────────────────────────────────────────────────────────┐
    │                    Kubernetes Cluster (GKE/EKS)                     │
    │                                                                     │
    │  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐               │
    │  │ API Gateway  │  │  Auth Service │  │ Match Engine│               │
    │  │ (Kong/Envoy) │  │  (OAuth 2.0)  │  │  (ML-based) │               │
    │  └──────┬──────┘  └──────┬───────┘  └──────┬──────┘               │
    │         │                │                  │                       │
    │  ┌──────▼──────┐  ┌──────▼───────┐  ┌──────▼──────┐               │
    │  │ User Service│  │ Chat Service  │  │ Spin Service│               │
    │  │  (gRPC)     │  │ (WebSocket)   │  │ (gRPC)      │               │
    │  └──────┬──────┘  └──────┬───────┘  └──────┬──────┘               │
    │         │                │                  │                       │
    │  ┌──────▼──────┐  ┌──────▼───────┐  ┌──────▼──────┐               │
    │  │Payment Svc  │  │Notification  │  │Analytics Svc│               │
    │  │(Razorpay/   │  │(FCM/APNs)    │  │(BigQuery)   │               │
    │  │ Stripe)     │  └──────────────┘  └─────────────┘               │
    │  └─────────────┘                                                   │
    └────────────────────────────────────────────────────────────────────┘
```

---

## 2. Backend Microservices Architecture

### 2.1 Core Services

| Service | Technology | Purpose | Scale Target |
|---------|-----------|---------|-------------|
| **API Gateway** | Kong / Envoy Proxy | Rate limiting, auth, routing, request transformation | 500K RPS |
| **Auth Service** | Node.js + Firebase Auth | OAuth 2.0, JWT tokens, phone OTP (MSG91), Apple/Google SSO | 100K RPS |
| **User Service** | Go (Golang) | Profile CRUD, photo management, verification | 200K RPS |
| **Match Engine** | Python + TensorFlow Serving | AI-powered compatibility scoring, avatar training | 50K RPS |
| **Chat Service** | Node.js + Socket.io | Real-time messaging, read receipts, typing indicators | 1M concurrent WebSockets |
| **Spin Service** | Go (Golang) | Spin wheel logic, daily limits, premium spin packs | 100K RPS |
| **Payment Service** | Node.js | Razorpay (India), Stripe (Global), Apple IAP, Google Play Billing | 10K TPS |
| **Notification Service** | Go (Golang) | Push (FCM/APNs), Email (SES), SMS (MSG91) | 1M msgs/min |
| **Analytics Service** | Python + Apache Beam | Event tracking, funnel analysis, A/B testing | Batch + Stream |
| **Moderation Service** | Python + Vision AI | Photo moderation, text filtering, report handling | 20K RPS |
| **Vibe Check Service** | Node.js | Real-time mini-game engine for compatibility quizzes | 50K concurrent |

### 2.2 Service Communication

```
┌─────────────────────────────────────────────────┐
│              Service Mesh (Istio)                 │
│                                                   │
│  Sync (gRPC):    Auth ←→ User ←→ Match           │
│  Async (Kafka):  Match → Notification → Analytics │
│  Real-time:      Chat (WebSocket) + Vibe Check    │
│  Events:         All Services → Kafka → BigQuery  │
└─────────────────────────────────────────────────┘
```

- **Synchronous**: gRPC with Protocol Buffers for inter-service calls (3x faster than REST)
- **Asynchronous**: Apache Kafka for event-driven flows (match found → notify → analytics)
- **Real-time**: WebSocket connections through dedicated Chat pods with sticky sessions

---

## 3. Database Architecture

### 3.1 Data Store Selection

```
┌─────────────────────────────────────────────────────────────┐
│                    Database Layer                             │
│                                                               │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────┐    │
│  │ PostgreSQL   │  │  Cassandra    │  │  Redis Cluster   │    │
│  │ (CockroachDB)│  │  (ScyllaDB)   │  │  (ElastiCache)   │    │
│  │              │  │               │  │                   │    │
│  │ • Users      │  │ • Chat msgs   │  │ • Sessions        │    │
│  │ • Profiles   │  │ • Activity    │  │ • Spin counters    │    │
│  │ • Payments   │  │   feed        │  │ • Rate limits      │    │
│  │ • Spins      │  │ • Match       │  │ • Leaderboards     │    │
│  │ • Subs       │  │   history     │  │ • Online status    │    │
│  └─────────────┘  └──────────────┘  └─────────────────┘    │
│                                                               │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────┐    │
│  │ Elasticsearch│  │  Cloud Storage│  │  Pinecone /      │    │
│  │              │  │  (GCS / S3)   │  │  Weaviate        │    │
│  │ • Search     │  │               │  │                   │    │
│  │ • Discovery  │  │ • User photos │  │ • Avatar vectors  │    │
│  │ • Filters    │  │ • Chat media  │  │ • Personality     │    │
│  │              │  │ • Backups     │  │   embeddings      │    │
│  └─────────────┘  └──────────────┘  └─────────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Sharding Strategy

| Data Type | Strategy | Shard Key | Replicas |
|-----------|----------|-----------|----------|
| Users | Horizontal (hash) | `user_id` | 3 per region |
| Messages | Time-series + user | `(chat_id, timestamp)` | 3 |
| Matches | Geo-partitioned | `region + user_id` | 3 |
| Spins | Hash | `user_id` | 3 |
| Payments | Range | `created_at` | 5 (compliance) |

### 3.3 Caching Strategy (Multi-Layer)

```
L1: In-Memory (App)     → Hot user profile, session (< 1ms)
L2: Redis Cluster        → Spin counts, online status, rate limits (< 5ms)
L3: CDN Edge Cache       → Static assets, profile photos (< 20ms)
L4: Database Read Replica → Cold queries, analytics (< 50ms)
```

---

## 4. Frontend Architecture

### 4.1 Mobile App Stack

```
┌──────────────────────────────────────────────┐
│              React Native (Expo)              │
│                                                │
│  ┌────────────┐  ┌───────────┐  ┌──────────┐│
│  │   Screens   │  │  Hooks     │  │  Store   ││
│  │             │  │            │  │ (Zustand)││
│  │ • Auth      │  │ • useAuth  │  │          ││
│  │ • Discover  │  │ • useMatch │  │ • user   ││
│  │ • Matches   │  │ • useSpin  │  │ • matches││
│  │ • Chat      │  │ • useChat  │  │ • spins  ││
│  │ • Spin      │  │ • usePay   │  │ • chat   ││
│  │ • Premium   │  │ • useVibe  │  │ • premium││
│  │ • Profile   │  │            │  │          ││
│  │ • VibeCheck │  │            │  │          ││
│  └────────────┘  └───────────┘  └──────────┘│
│                                                │
│  ┌────────────────────────────────────────────┐│
│  │         React Navigation (Stack + Tab)      ││
│  └────────────────────────────────────────────┘│
│                                                │
│  ┌──────────┐  ┌───────────┐  ┌──────────────┐│
│  │ Reanimated│  │ Skia       │  │ Gesture      ││
│  │ (Anim)   │  │ (Canvas)   │  │ Handler      ││
│  └──────────┘  └───────────┘  └──────────────┘│
└──────────────────────────────────────────────┘
```

### 4.2 Production Migration Path (from current single-file App.js)

**Phase 1** - Modularize (Week 1-2):
```
src/
├── screens/
│   ├── auth/          (Login, Signup)
│   ├── onboarding/    (Welcome, DeepDive, Photos)
│   ├── discover/      (DiscoverScreen, SpinWheel)
│   ├── matches/       (MatchesList, MatchProfile)
│   ├── chat/          (WingmanChat)
│   ├── premium/       (Plans, Payment)
│   ├── vibe-check/    (VibeCheckGame)
│   └── profile/       (ProfileScreen)
├── components/
│   ├── ui/            (AnimatedPressable, FadeIn, etc.)
│   ├── cards/         (MatchCard, SpinCard)
│   └── layout/        (BottomTabBar, Header)
├── hooks/
│   ├── useAuth.js
│   ├── useMatches.js
│   ├── useSpins.js
│   └── usePayment.js
├── services/
│   ├── api.js         (Axios instance + interceptors)
│   ├── socket.js      (WebSocket manager)
│   └── storage.js     (AsyncStorage wrapper)
├── store/
│   └── index.js       (Zustand store)
├── constants/
│   ├── colors.js
│   ├── config.js
│   └── plans.js
└── utils/
    ├── animations.js
    └── formatters.js
```

**Phase 2** - Backend Integration (Week 3-6):
- Replace AsyncStorage with API calls
- Move OpenAI calls to backend (secure API key)
- Add WebSocket for real-time chat
- Integrate Razorpay SDK for payments

**Phase 3** - Performance Optimization (Week 7-8):
- React Native Reanimated 3 for 60fps animations
- FlashList instead of ScrollView for match lists
- Image caching with expo-image
- Hermes engine for Android
- Code splitting with lazy loading

---

## 5. Spin Wheel System Design

### 5.1 Spin Economy

```
┌──────────────────────────────────────────────┐
│              Spin Service (Go)                │
│                                                │
│  POST /api/v1/spins/use                        │
│  ├── Validate user has spins remaining         │
│  ├── Deduct 1 spin (atomic Redis DECR)         │
│  ├── Generate match result (weighted random)   │
│  ├── Record spin event (Kafka → Analytics)     │
│  └── Return match data                         │
│                                                │
│  GET /api/v1/spins/balance                     │
│  ├── Check Redis for daily free spins          │
│  ├── Check Redis for premium spin balance      │
│  └── Return { free: N, premium: N, plan: X }  │
│                                                │
│  POST /api/v1/spins/purchase                   │
│  ├── Validate payment via Payment Service      │
│  ├── Credit spins to user (atomic Redis INCR)  │
│  ├── Record transaction (PostgreSQL)           │
│  └── Return updated balance                    │
│                                                │
│  Daily Reset Cron (00:00 UTC per timezone):    │
│  ├── Reset free spin counters in Redis         │
│  └── Reset premium daily limits                │
└──────────────────────────────────────────────┘
```

### 5.2 Spin Data Model

```sql
-- PostgreSQL
CREATE TABLE spin_plans (
    id UUID PRIMARY KEY,
    name VARCHAR(50) NOT NULL,           -- 'starter', 'popular', 'unlimited'
    price_inr INT NOT NULL,              -- 299, 499, 999
    daily_spins INT NOT NULL,            -- 10, 25, 100
    duration_days INT DEFAULT 30,
    features JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE user_subscriptions (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    plan_id UUID REFERENCES spin_plans(id),
    status VARCHAR(20) DEFAULT 'active', -- active, cancelled, expired
    payment_id VARCHAR(100),             -- Razorpay payment ID
    started_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    auto_renew BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE spin_transactions (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    type VARCHAR(20) NOT NULL,           -- 'free', 'premium', 'bonus'
    spins_used INT DEFAULT 0,
    match_id UUID,                       -- resulting match
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Redis Keys
-- spin:{user_id}:free_remaining    → INT (resets daily)
-- spin:{user_id}:premium_remaining → INT (resets daily based on plan)
-- spin:{user_id}:plan              → STRING (plan name)
-- spin:{user_id}:last_reset        → TIMESTAMP
```

### 5.3 Anti-Abuse & Fair Play

- **Rate Limiting**: Max 1 spin per 3 seconds (prevent automation)
- **Device Fingerprinting**: Detect multi-account spin farming
- **Spin Cooldown**: Visual 5-second wheel animation (natural rate limit)
- **Audit Trail**: Every spin logged for fraud detection
- **Regional Pricing**: INR for India, USD for global

---

## 6. Payment System

### 6.1 Payment Flow

```
User → Select Plan → Razorpay Checkout → Payment Gateway
                                              │
                              ┌────────────────▼──────────────────┐
                              │         Payment Service           │
                              │                                    │
                              │  1. Create Razorpay Order          │
                              │  2. User completes payment         │
                              │  3. Razorpay Webhook → Verify      │
                              │  4. Update subscription (DB)       │
                              │  5. Credit spins (Redis)           │
                              │  6. Send confirmation (Push + SMS) │
                              │  7. Emit event (Kafka → Analytics) │
                              └────────────────────────────────────┘
```

### 6.2 Subscription Plans

| Plan | Price (INR) | Spins/Day | Features |
|------|------------|-----------|----------|
| **Free** | ₹0 | 3 (one-time) | Basic matches, standard profiles |
| **Starter** | ₹299/mo | 10/day | Priority matching, see who liked you |
| **Popular** | ₹499/mo | 25/day | All Starter + advanced filters, read receipts, profile boost |
| **Unlimited** | ₹999/mo | 100/day | All Popular + unlimited rewinds, video calls, vibe check, priority support |

### 6.3 Payment Providers

| Market | Provider | Methods |
|--------|----------|---------|
| India | Razorpay | UPI, Cards, Netbanking, Wallets |
| Global | Stripe | Cards, Apple Pay, Google Pay |
| iOS | Apple IAP | In-App Purchase (30% cut) |
| Android | Google Play Billing | In-App Purchase (15-30% cut) |

---

## 7. Deployment & Infrastructure

### 7.1 Multi-Region Deployment

```
┌─────────────────────────────────────────────────┐
│            Google Cloud Platform (GCP)            │
│                                                   │
│  Primary: asia-south1 (Mumbai)     ← India users │
│  Secondary: us-central1 (Iowa)     ← US users    │
│  Tertiary: europe-west1 (Belgium)  ← EU users    │
│                                                   │
│  Each region runs:                                │
│  ├── GKE Cluster (auto-scaling 10-1000 pods)     │
│  ├── Cloud SQL (PostgreSQL) with read replicas    │
│  ├── Memorystore (Redis) cluster                  │
│  ├── Cloud Storage buckets (photos)               │
│  └── Cloud CDN edge points                        │
│                                                   │
│  Global Services:                                 │
│  ├── Cloud Spanner (global user directory)        │
│  ├── Confluent Kafka (cross-region events)        │
│  ├── BigQuery (analytics warehouse)               │
│  └── Vertex AI (ML model serving)                 │
└─────────────────────────────────────────────────┘
```

### 7.2 Auto-Scaling Policy

```yaml
# Kubernetes HPA
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-gateway-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-gateway
  minReplicas: 10
  maxReplicas: 1000
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
    - type: Resource
      resource:
        name: memory
        target:
          type: Utilization
          averageUtilization: 70
    - type: Pods
      pods:
        metric:
          name: http_requests_per_second
        target:
          type: AverageValue
          averageValue: 1000
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 30
      policies:
        - type: Percent
          value: 100
          periodSeconds: 60
    scaleDown:
      stabilizationWindowSeconds: 300
```

### 7.3 Infrastructure Costs (Estimated at Scale)

| Component | Monthly Cost (at 100M MAU) |
|-----------|---------------------------|
| GKE Clusters (3 regions) | $45,000 |
| Cloud SQL + Spanner | $25,000 |
| Redis (Memorystore) | $12,000 |
| Cloud Storage (photos) | $15,000 |
| CDN + Load Balancing | $8,000 |
| Kafka (Confluent) | $10,000 |
| ML/AI (Vertex AI) | $20,000 |
| Monitoring + Logging | $5,000 |
| **Total** | **~$140,000/mo** |

---

## 8. CI/CD Pipeline

```
┌─────────────────────────────────────────────────────────────┐
│                    CI/CD Pipeline (GitHub Actions)            │
│                                                               │
│  ┌─────────┐    ┌──────────┐    ┌──────────┐    ┌────────┐ │
│  │  Commit  │───▶│  Build   │───▶│   Test   │───▶│ Stage  │ │
│  │  (PR)    │    │  (Docker)│    │  (Jest+  │    │(Preview)│ │
│  │          │    │          │    │  Detox)  │    │         │ │
│  └─────────┘    └──────────┘    └──────────┘    └────┬───┘ │
│                                                       │      │
│                                        ┌──────────────▼────┐ │
│                                        │   Canary Deploy   │ │
│                                        │   (5% traffic)    │ │
│                                        └────────┬─────────┘ │
│                                                  │           │
│                                   ┌──────────────▼────┐     │
│                                   │  Monitor (30min)  │     │
│                                   │  Error rate < 0.1%│     │
│                                   └────────┬─────────┘     │
│                                            │                 │
│                              ┌─────────────▼───────┐        │
│                              │  Full Rollout (100%) │        │
│                              │  All regions         │        │
│                              └─────────────────────┘        │
└─────────────────────────────────────────────────────────────┘
```

### 8.1 Pipeline Stages

```yaml
# .github/workflows/deploy.yml
name: Entangle CI/CD

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  lint-and-type-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck

  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm test -- --coverage
      - uses: codecov/codecov-action@v4

  e2e-tests:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npx detox build -c ios.sim.release
      - run: npx detox test -c ios.sim.release

  build-mobile:
    needs: [lint-and-type-check, unit-tests]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: expo/expo-github-action@v8
      - run: eas build --platform all --non-interactive

  build-backend:
    needs: [lint-and-type-check, unit-tests]
    runs-on: ubuntu-latest
    steps:
      - run: docker build -t entangle-api .
      - run: docker push gcr.io/entangle-prod/api

  deploy-canary:
    needs: [build-backend, e2e-tests]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - run: kubectl set image deployment/api api=gcr.io/entangle-prod/api:$SHA
      - run: kubectl rollout status deployment/api --timeout=300s

  promote-production:
    needs: [deploy-canary]
    runs-on: ubuntu-latest
    steps:
      - run: ./scripts/promote-canary.sh
      - run: ./scripts/notify-slack.sh "Deployed $SHA to production"
```

### 8.2 Mobile App Release Pipeline

```
Feature Branch → PR → Code Review → Merge to develop
                                          │
                                    ┌─────▼─────┐
                                    │ EAS Build  │
                                    │ (Expo)     │
                                    └─────┬─────┘
                                          │
                              ┌───────────▼──────────┐
                              │ Internal Testing      │
                              │ (TestFlight / Firebase│
                              │  App Distribution)    │
                              └───────────┬──────────┘
                                          │
                              ┌───────────▼──────────┐
                              │ Staged Rollout        │
                              │ 1% → 5% → 25% → 100%│
                              └───────────┬──────────┘
                                          │
                              ┌───────────▼──────────┐
                              │ App Store / Play Store│
                              │ Full Release          │
                              └──────────────────────┘
```

---

## 9. Monitoring & Observability

### 9.1 Stack

```
┌────────────────────────────────────────────────┐
│           Observability Stack                    │
│                                                  │
│  Metrics:    Prometheus + Grafana                │
│  Logging:    Fluentd → Elasticsearch → Kibana   │
│  Tracing:    OpenTelemetry → Jaeger             │
│  Alerting:   PagerDuty + Slack                  │
│  APM:        Datadog                            │
│  Error:      Sentry (mobile + backend)          │
│  Uptime:     Pingdom / UptimeRobot              │
└────────────────────────────────────────────────┘
```

### 9.2 Key SLOs

| Metric | Target | Alert Threshold |
|--------|--------|----------------|
| API Latency (p99) | < 200ms | > 500ms |
| API Availability | 99.95% | < 99.9% |
| Match Engine Latency | < 2s | > 5s |
| Spin Response Time | < 100ms | > 300ms |
| Payment Success Rate | > 99.5% | < 99% |
| WebSocket Uptime | 99.99% | < 99.95% |
| Push Delivery Rate | > 98% | < 95% |

---

## 10. Security Architecture

```
┌────────────────────────────────────────────────┐
│              Security Layers                     │
│                                                  │
│  Layer 1: Network                                │
│  ├── CloudFlare WAF + DDoS protection           │
│  ├── VPC with private subnets                    │
│  └── mTLS between all services                  │
│                                                  │
│  Layer 2: Application                            │
│  ├── JWT with short-lived tokens (15min)         │
│  ├── Refresh token rotation                      │
│  ├── Rate limiting (per user + per IP)           │
│  ├── Input validation (Zod schemas)              │
│  └── SQL injection prevention (parameterized)    │
│                                                  │
│  Layer 3: Data                                   │
│  ├── AES-256 encryption at rest                  │
│  ├── TLS 1.3 in transit                          │
│  ├── PII tokenization                            │
│  ├── GDPR/DPDPA compliance                       │
│  └── SOC 2 Type II certification                 │
│                                                  │
│  Layer 4: Payment (PCI DSS)                      │
│  ├── Razorpay handles card data (PCI Level 1)   │
│  ├── No card numbers stored in our DB            │
│  └── Payment tokens only                         │
│                                                  │
│  Layer 5: Content Safety                         │
│  ├── Google Vision AI for photo moderation       │
│  ├── Perspective API for text toxicity           │
│  ├── CSAM detection (PhotoDNA)                   │
│  └── Human review escalation pipeline            │
└────────────────────────────────────────────────┘
```

---

## 11. Feature: Vibe Check (My Addition)

A real-time compatibility mini-game where two matched users answer quick questions simultaneously to see how aligned they really are.

### How it works:
1. Either user in a match can initiate a "Vibe Check"
2. Both users get 5 rapid-fire questions (same questions, answered independently)
3. Questions are personalized based on their dating avatars
4. After both answer, results animate in showing alignment per question
5. Overall "Vibe Score" is calculated and added to their compatibility profile
6. High Vibe Scores unlock special chat themes and profile badges

### Technical Design:
- WebSocket room created for both users
- 15-second timer per question
- Server-side answer comparison (prevents cheating)
- Results stored in match metadata
- Gamification: "Vibe Streak" for consecutive high scores

---

## 12. Revenue Projections

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| MAU | 1M | 10M | 100M |
| Paid Conversion | 5% | 7% | 10% |
| ARPU (paid) | ₹450/mo | ₹500/mo | ₹550/mo |
| Monthly Revenue | ₹2.25Cr | ₹35Cr | ₹550Cr |
| Annual Revenue | ₹27Cr | ₹420Cr | ₹6,600Cr |

---

*Designed by Google Production System Architect principles. Built to scale from Day 1.*
*Architecture follows Google SRE practices, 12-factor app methodology, and CNCF cloud-native standards.*
