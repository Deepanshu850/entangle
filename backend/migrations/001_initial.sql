-- Entangle Database Schema
-- Designed for scale: proper indexes, foreign keys, soft deletes, audit trails

CREATE DATABASE IF NOT EXISTS entangle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE entangle;

-- ─── USERS ───
CREATE TABLE users (
    id CHAR(36) PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    last_active_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL,
    INDEX idx_email (email),
    INDEX idx_active (is_active, last_active_at)
) ENGINE=InnoDB;

-- ─── REFRESH TOKENS ───
CREATE TABLE refresh_tokens (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    device_info VARCHAR(255),
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_tokens (user_id),
    INDEX idx_token_hash (token_hash)
) ENGINE=InnoDB;

-- ─── USER PROFILES ───
CREATE TABLE profiles (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL UNIQUE,
    age INT,
    gender ENUM('male', 'female', 'non-binary', 'other') DEFAULT NULL,
    city VARCHAR(100),
    bio TEXT,
    profession VARCHAR(200),
    intention ENUM('Relationship', 'Something casual', 'Dont know yet', 'Marriage-minded') DEFAULT NULL,
    interests JSON,
    dating_avatar JSON,
    conversation_history JSON,
    has_completed_deep_dive BOOLEAN DEFAULT FALSE,
    has_completed_photos BOOLEAN DEFAULT FALSE,
    profile_completion INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_profile (user_id),
    INDEX idx_city (city),
    INDEX idx_intention (intention)
) ENGINE=InnoDB;

-- ─── USER PHOTOS ───
CREATE TABLE user_photos (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    photo_url VARCHAR(500) NOT NULL,
    photo_order INT DEFAULT 0,
    is_primary BOOLEAN DEFAULT FALSE,
    is_verified BOOLEAN DEFAULT FALSE,
    moderation_status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_photos (user_id, photo_order)
) ENGINE=InnoDB;

-- ─── MATCHES ───
CREATE TABLE matches (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    matched_user_id CHAR(36) NULL,
    name VARCHAR(100) NOT NULL,
    age INT,
    city VARCHAR(100),
    profession VARCHAR(200),
    compatibility INT DEFAULT 0,
    communication_sync INT DEFAULT 0,
    values_alignment INT DEFAULT 0,
    conflict_resolution INT DEFAULT 0,
    what_clicked TEXT,
    match_personality TEXT,
    icebreaker TEXT,
    first_date_sim TEXT,
    first_argument_sim TEXT,
    long_term_sim TEXT,
    intention VARCHAR(50),
    interests JSON,
    prompts JSON,
    photos JSON,
    avatar_color VARCHAR(20),
    is_verified BOOLEAN DEFAULT FALSE,
    is_ai_generated BOOLEAN DEFAULT TRUE,
    status ENUM('active', 'archived', 'blocked', 'reported') DEFAULT 'active',
    last_active VARCHAR(20) DEFAULT 'Active now',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_matches (user_id, status),
    INDEX idx_compatibility (user_id, compatibility DESC)
) ENGINE=InnoDB;

-- ─── SPIN BALANCE (AI Simulation Credits) ───
CREATE TABLE spin_balances (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL UNIQUE,
    free_spins_total INT DEFAULT 3,
    free_spins_used INT DEFAULT 0,
    premium_spins_today INT DEFAULT 0,
    premium_spins_used_today INT DEFAULT 0,
    last_daily_reset DATE NULL,
    total_spins_lifetime INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_spins (user_id)
) ENGINE=InnoDB;

-- ─── SPIN TRANSACTIONS (Audit Trail) ───
CREATE TABLE spin_transactions (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    type ENUM('free', 'premium', 'bonus') NOT NULL,
    match_id CHAR(36) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL,
    INDEX idx_user_spins_tx (user_id, created_at DESC)
) ENGINE=InnoDB;

-- ─── SUBSCRIPTION PLANS ───
CREATE TABLE plans (
    id CHAR(36) PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    price_inr INT NOT NULL,
    spins_per_day INT NOT NULL,
    duration_days INT DEFAULT 30,
    features JSON,
    is_popular BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ─── USER SUBSCRIPTIONS ───
CREATE TABLE subscriptions (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    plan_id CHAR(36) NOT NULL,
    status ENUM('active', 'cancelled', 'expired', 'past_due') DEFAULT 'active',
    razorpay_subscription_id VARCHAR(100),
    razorpay_payment_id VARCHAR(100),
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    cancelled_at TIMESTAMP NULL,
    auto_renew BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES plans(id),
    INDEX idx_user_sub (user_id, status),
    INDEX idx_expires (expires_at)
) ENGINE=InnoDB;

-- ─── PAYMENT TRANSACTIONS ───
CREATE TABLE payments (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    subscription_id CHAR(36),
    razorpay_order_id VARCHAR(100),
    razorpay_payment_id VARCHAR(100),
    razorpay_signature VARCHAR(255),
    amount_inr INT NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    status ENUM('created', 'authorized', 'captured', 'failed', 'refunded') DEFAULT 'created',
    method VARCHAR(50),
    error_code VARCHAR(50),
    error_description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL,
    INDEX idx_user_payments (user_id, created_at DESC),
    INDEX idx_razorpay (razorpay_order_id)
) ENGINE=InnoDB;

-- ─── CHAT MESSAGES (Wingman AI Conversations) ───
CREATE TABLE chat_messages (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    match_id CHAR(36) NOT NULL,
    role ENUM('user', 'assistant', 'system') NOT NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    INDEX idx_chat_thread (user_id, match_id, created_at)
) ENGINE=InnoDB;

-- ─── DEEP DIVE CONVERSATIONS ───
CREATE TABLE deep_dive_messages (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    role ENUM('user', 'assistant') NOT NULL,
    content TEXT NOT NULL,
    question_number INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_deep_dive (user_id, created_at)
) ENGINE=InnoDB;

-- ─── VIBE CHECKS ───
CREATE TABLE vibe_checks (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    match_id CHAR(36) NOT NULL,
    questions JSON NOT NULL,
    user_answers JSON,
    match_answers JSON,
    vibe_score INT,
    status ENUM('in_progress', 'completed') DEFAULT 'in_progress',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
    INDEX idx_vibe_user_match (user_id, match_id)
) ENGINE=InnoDB;

-- ─── REPORTS & BLOCKS ───
CREATE TABLE reports (
    id CHAR(36) PRIMARY KEY,
    reporter_id CHAR(36) NOT NULL,
    reported_user_id CHAR(36) NULL,
    reported_match_id CHAR(36) NULL,
    reason VARCHAR(100) NOT NULL,
    details TEXT,
    status ENUM('pending', 'reviewed', 'action_taken', 'dismissed') DEFAULT 'pending',
    reviewed_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_reporter (reporter_id),
    INDEX idx_status (status)
) ENGINE=InnoDB;

CREATE TABLE blocks (
    id CHAR(36) PRIMARY KEY,
    blocker_id CHAR(36) NOT NULL,
    blocked_match_id CHAR(36) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (blocked_match_id) REFERENCES matches(id) ON DELETE CASCADE,
    UNIQUE KEY uk_block (blocker_id, blocked_match_id)
) ENGINE=InnoDB;

-- ─── ANALYTICS EVENTS ───
CREATE TABLE analytics_events (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36),
    event_type VARCHAR(50) NOT NULL,
    event_data JSON,
    session_id VARCHAR(100),
    device_info VARCHAR(255),
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_user_events (user_id, event_type, created_at),
    INDEX idx_event_type (event_type, created_at)
) ENGINE=InnoDB;

-- ─── LIKES ───
CREATE TABLE IF NOT EXISTS likes (
    id CHAR(36) PRIMARY KEY,
    liker_id CHAR(36) NOT NULL,
    liked_id CHAR(36) NOT NULL,
    is_seen BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (liker_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (liked_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_like (liker_id, liked_id),
    INDEX idx_liked_user (liked_id, is_seen, created_at)
) ENGINE=InnoDB;

-- ─── SEED DEFAULT PLANS ───
INSERT INTO plans (id, name, display_name, price_inr, spins_per_day, duration_days, features, is_popular) VALUES
    ('plan_starter', 'starter', 'Starter', 299, 10, 30, '["10 spins daily", "See who liked you", "Priority matching"]', FALSE),
    ('plan_popular', 'popular', 'Popular', 499, 25, 30, '["25 spins daily", "Advanced filters", "Read receipts", "Profile boost 2x"]', TRUE),
    ('plan_unlimited', 'unlimited', 'Unlimited', 999, 100, 30, '["100 spins daily", "Unlimited rewinds", "Video calls", "Vibe Check access", "Priority support"]', FALSE);
