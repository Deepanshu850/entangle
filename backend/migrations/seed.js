#!/usr/bin/env node
/**
 * Seed script — inserts demo/test data after migrations.
 * Usage: node migrations/seed.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

// ── Dummy User Data ──

const MALE_USERS = [
  { name: 'Arjun Mehta', age: 27, city: 'Mumbai', bio: 'Product designer by day, amateur chef by night. Looking for someone who appreciates a good dal makhani.', profession: 'Product Designer at Razorpay', intention: 'Relationship', interests: ['Cooking', 'Photography', 'Hiking', 'Coffee', 'Art'] },
  { name: 'Rohan Sharma', age: 25, city: 'Bangalore', bio: 'Startup founder who still makes time for weekend cricket. Chai > coffee, always.', profession: 'Founder at NexTech', intention: 'Relationship', interests: ['Cricket', 'Startups', 'Travel', 'Music', 'Fitness'] },
  { name: 'Vikram Singh', age: 30, city: 'Delhi', bio: 'Lawyer who argues for a living but never at home. Big believer in work-life balance.', profession: 'Corporate Lawyer at Cyril Amarchand', intention: 'Marriage-minded', interests: ['Reading', 'Yoga', 'Movies', 'Travel', 'Foodie'] },
  { name: 'Aditya Patel', age: 28, city: 'Pune', bio: 'Data scientist who can explain machine learning to your grandma. Weekend trekker.', profession: 'Senior Data Scientist at Google', intention: 'Relationship', interests: ['Hiking', 'Gaming', 'Coffee', 'Photography', 'Meditation'] },
  { name: 'Karthik Iyer', age: 26, city: 'Chennai', bio: 'Classical music meets electronic beats. Building apps and building connections.', profession: 'iOS Developer at Swiggy', intention: 'Something casual', interests: ['Music', 'Coding', 'Fitness', 'Cooking', 'Dogs'] },
  { name: 'Sahil Gupta', age: 29, city: 'Hyderabad', bio: 'VC analyst who reads 3 books a month. Looking for intellectual conversations and long walks.', profession: 'Analyst at Sequoia Capital', intention: 'Relationship', interests: ['Reading', 'Startups', 'Coffee', 'Travel', 'Writing'] },
  { name: 'Nikhil Reddy', age: 24, city: 'Bangalore', bio: 'Fresh out of IIT, old soul at heart. Can debate philosophy and fix your WiFi.', profession: 'Software Engineer at Microsoft', intention: 'Dont know yet', interests: ['Gaming', 'Movies', 'Sports', 'Comedy', 'Music'] },
  { name: 'Pranav Joshi', age: 31, city: 'Mumbai', bio: 'Architect who designs buildings and weekend itineraries. Bollywood trivia champion.', profession: 'Senior Architect at Foster+Partners', intention: 'Marriage-minded', interests: ['Art', 'Bollywood', 'Travel', 'Photography', 'Cooking'] },
  { name: 'Devesh Kumar', age: 27, city: 'Jaipur', bio: 'Heritage conservation meets modern dating. I photograph old havelis and cook new recipes.', profession: 'Heritage Conservationist', intention: 'Relationship', interests: ['Photography', 'Cooking', 'Art', 'Hiking', 'Writing'] },
  { name: 'Anand Krishnan', age: 33, city: 'Kochi', bio: 'Marine biologist who spends weekends kayaking backwaters. Looking for my adventure partner.', profession: 'Marine Biologist at CMFRI', intention: 'Marriage-minded', interests: ['Travel', 'Sports', 'Dogs', 'Photography', 'Cooking'] },
];

const FEMALE_USERS = [
  { name: 'Priya Nair', age: 26, city: 'Mumbai', bio: 'UX researcher who loves understanding people — both professionally and personally. Weekend potter.', profession: 'UX Researcher at Flipkart', intention: 'Relationship', interests: ['Art', 'Coffee', 'Reading', 'Yoga', 'Cooking'] },
  { name: 'Ananya Desai', age: 24, city: 'Bangalore', bio: 'Content creator with a passion for sustainable living. Will judge you gently for using plastic straws.', profession: 'Content Strategist at Meesho', intention: 'Relationship', interests: ['Writing', 'Yoga', 'Photography', 'Fashion', 'Travel'] },
  { name: 'Kavya Sharma', age: 28, city: 'Delhi', bio: 'Investment banker who unwinds with Kathak. Can discuss portfolio theory and Mughal architecture.', profession: 'VP at Goldman Sachs', intention: 'Marriage-minded', interests: ['Dancing', 'Art', 'Travel', 'Reading', 'Foodie'] },
  { name: 'Meera Iyer', age: 25, city: 'Chennai', bio: 'Pediatrician who makes kids smile and adults swoon. Carnatic music enthusiast.', profession: 'Pediatrician at Apollo Hospitals', intention: 'Relationship', interests: ['Music', 'Cooking', 'Reading', 'Dogs', 'Meditation'] },
  { name: 'Riya Kapoor', age: 27, city: 'Pune', bio: 'Stand-up comedian on weekends, project manager on weekdays. Will make you laugh, will keep you on schedule.', profession: 'Project Manager at ThoughtWorks', intention: 'Something casual', interests: ['Comedy', 'Movies', 'Coffee', 'Fitness', 'Travel'] },
  { name: 'Ishita Banerjee', age: 29, city: 'Kolkata', bio: 'Film critic turned screenwriter. If our first date doesn\'t have a good story arc, I\'m out.', profession: 'Screenwriter at YRF', intention: 'Relationship', interests: ['Movies', 'Writing', 'Art', 'Coffee', 'Bollywood'] },
  { name: 'Sneha Agarwal', age: 26, city: 'Hyderabad', bio: 'ML engineer who teaches coding to underprivileged kids on weekends. Biryani purist.', profession: 'ML Engineer at Amazon', intention: 'Dont know yet', interests: ['Coding', 'Foodie', 'Fitness', 'Gaming', 'Music'] },
  { name: 'Tara Menon', age: 30, city: 'Bangalore', bio: 'Clinical psychologist with a great sense of humor. I analyze behavior — yours is safe with me.', profession: 'Clinical Psychologist', intention: 'Marriage-minded', interests: ['Reading', 'Yoga', 'Travel', 'Coffee', 'Dogs'] },
  { name: 'Zara Sheikh', age: 23, city: 'Mumbai', bio: 'Fashion design student at NIFT. Obsessed with vintage Bollywood aesthetics and street food.', profession: 'Fashion Design Student at NIFT', intention: 'Dont know yet', interests: ['Fashion', 'Art', 'Photography', 'Bollywood', 'Foodie'] },
  { name: 'Diya Choudhury', age: 28, city: 'Gurgaon', bio: 'Management consultant who backpacks through Asia on breaks. 12 countries and counting.', profession: 'Consultant at McKinsey', intention: 'Relationship', interests: ['Travel', 'Hiking', 'Photography', 'Coffee', 'Reading'] },
];

const AVATAR_TEMPLATES = [
  {
    communication_style: { label: 'Communication Style', value: 'Direct & Warm', detail: 'Leads with honesty wrapped in warmth.' },
    conflict_approach: { label: 'Conflict Approach', value: 'Collaborative Resolver', detail: 'Tackles disagreements head-on seeking understanding.' },
    values_anchor: { label: 'Core Value', value: 'Authentic Connection', detail: 'Craves depth and genuineness in relationships.' },
    attachment_style: { label: 'Attachment Style', value: 'Secure', detail: 'Balances independence with emotional availability.' },
    love_language: { label: 'Love Language', value: 'Quality Time', detail: 'Values being fully present with loved ones.' },
    dealbreakers: ['Dishonesty', 'Lack of ambition', 'Emotional unavailability'],
    summary: 'Authentic and values-driven. Communicates directly with warmth and seeks depth.',
    emotional_needs: 'Needs a partner who is fully present and emotionally available.',
    life_vision: 'Building something meaningful — career, partnership, and community.',
  },
  {
    communication_style: { label: 'Communication Style', value: 'Thoughtful & Reflective', detail: 'Processes before speaking, values meaningful words.' },
    conflict_approach: { label: 'Conflict Approach', value: 'Space Then Talk', detail: 'Needs breathing room before resolving conflict.' },
    values_anchor: { label: 'Core Value', value: 'Growth', detail: 'Believes in constantly evolving as a person.' },
    attachment_style: { label: 'Attachment Style', value: 'Secure-Leaning', detail: 'Secure with occasional need for reassurance.' },
    love_language: { label: 'Love Language', value: 'Acts of Service', detail: 'Shows love through doing thoughtful things.' },
    dealbreakers: ['Stagnation', 'Close-mindedness', 'Controlling behavior'],
    summary: 'Reflective and growth-oriented. Values personal evolution and mutual respect.',
    emotional_needs: 'Needs space to process and a partner who encourages growth.',
    life_vision: 'A balanced life of adventure, career fulfillment, and deep partnership.',
  },
];

async function seed() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'entangle',
  });

  console.log('Connected to MySQL');

  // ── Seed Plans ──
  const [plans] = await conn.execute('SELECT COUNT(*) as count FROM plans');
  if (plans[0].count === 0) {
    console.log('Seeding plans...');
    await conn.execute(
      `INSERT INTO plans (id, name, display_name, price_inr, spins_per_day, duration_days, features, is_popular) VALUES
        ('plan_starter', 'starter', 'Starter', 299, 10, 30, '["10 spins daily", "See who liked you", "Priority matching"]', FALSE),
        ('plan_popular', 'popular', 'Popular', 499, 25, 30, '["25 spins daily", "Advanced filters", "Read receipts", "Profile boost 2x"]', TRUE),
        ('plan_unlimited', 'unlimited', 'Unlimited', 999, 100, 30, '["100 spins daily", "Unlimited rewinds", "Video calls", "Vibe Check access", "Priority support"]', FALSE)`
    );
    console.log('  ✓ Plans seeded');
  } else {
    console.log('  ⚠ Plans already exist, skipping');
  }

  // ── Seed Demo Account ──
  const passwordHash = await bcrypt.hash('entangle123', 12);

  const [existingDemo] = await conn.execute("SELECT COUNT(*) as count FROM users WHERE email = 'demo@entangle.app'");
  if (existingDemo[0].count === 0) {
    console.log('Seeding demo account...');
    const demoId = uuidv4();
    await conn.execute(
      'INSERT INTO users (id, email, password_hash, name, is_verified, is_active) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      [demoId, 'demo@entangle.app', passwordHash, 'Deepanshu Pandey']
    );
    await conn.execute(
      'INSERT INTO profiles (id, user_id, age, gender, city, bio, profession, intention, interests, dating_avatar, has_completed_deep_dive) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)',
      [uuidv4(), demoId, 25, 'male', 'Mumbai', 'Building Entangle — the future of AI dating. Chai lover, startup enthusiast.', 'Founder at Entangle', 'Relationship', JSON.stringify(['Startups', 'Coffee', 'Travel', 'Music', 'Fitness']), JSON.stringify(AVATAR_TEMPLATES[0])]
    );
    await conn.execute(
      'INSERT INTO spin_balances (id, user_id, free_spins_total, free_spins_used) VALUES (?, ?, 3, 0)',
      [uuidv4(), demoId]
    );
    console.log('  ✓ Demo account created');
  }

  // ── Seed Male Users ──
  console.log('Seeding 10 male users...');
  for (let i = 0; i < MALE_USERS.length; i++) {
    const u = MALE_USERS[i];
    const email = u.name.toLowerCase().replace(/\s+/g, '.') + '@entangle.app';

    const [exists] = await conn.execute('SELECT COUNT(*) as count FROM users WHERE email = ?', [email]);
    if (exists[0].count > 0) {
      console.log(`  ⚠ ${u.name} already exists, skipping`);
      continue;
    }

    const userId = uuidv4();
    await conn.execute(
      'INSERT INTO users (id, email, password_hash, name, is_verified, is_active) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      [userId, email, passwordHash, u.name]
    );
    await conn.execute(
      'INSERT INTO profiles (id, user_id, age, gender, city, bio, profession, intention, interests, dating_avatar, has_completed_deep_dive) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)',
      [uuidv4(), userId, u.age, 'male', u.city, u.bio, u.profession, u.intention, JSON.stringify(u.interests), JSON.stringify(AVATAR_TEMPLATES[i % 2])]
    );
    await conn.execute(
      'INSERT INTO spin_balances (id, user_id, free_spins_total, free_spins_used) VALUES (?, ?, 3, 0)',
      [uuidv4(), userId]
    );
    console.log(`  ✓ ${u.name} (${email})`);
  }

  // ── Seed Female Users ──
  console.log('Seeding 10 female users...');
  for (let i = 0; i < FEMALE_USERS.length; i++) {
    const u = FEMALE_USERS[i];
    const email = u.name.toLowerCase().replace(/\s+/g, '.') + '@entangle.app';

    const [exists] = await conn.execute('SELECT COUNT(*) as count FROM users WHERE email = ?', [email]);
    if (exists[0].count > 0) {
      console.log(`  ⚠ ${u.name} already exists, skipping`);
      continue;
    }

    const userId = uuidv4();
    await conn.execute(
      'INSERT INTO users (id, email, password_hash, name, is_verified, is_active) VALUES (?, ?, ?, ?, TRUE, TRUE)',
      [userId, email, passwordHash, u.name]
    );
    await conn.execute(
      'INSERT INTO profiles (id, user_id, age, gender, city, bio, profession, intention, interests, dating_avatar, has_completed_deep_dive) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)',
      [uuidv4(), userId, u.age, 'female', u.city, u.bio, u.profession, u.intention, JSON.stringify(u.interests), JSON.stringify(AVATAR_TEMPLATES[i % 2])]
    );
    await conn.execute(
      'INSERT INTO spin_balances (id, user_id, free_spins_total, free_spins_used) VALUES (?, ?, 3, 0)',
      [uuidv4(), userId]
    );
    console.log(`  ✓ ${u.name} (${email})`);
  }

  await conn.end();

  console.log('\n═══════════════════════════════════════════');
  console.log('  SEEDING COMPLETE');
  console.log('═══════════════════════════════════════════');
  console.log('');
  console.log('  Demo Account:');
  console.log('    Email:    demo@entangle.app');
  console.log('    Password: entangle123');
  console.log('');
  console.log('  All 20 dummy users share password: entangle123');
  console.log('  Email pattern: firstname.lastname@entangle.app');
  console.log('');
  console.log('  Male users (10):');
  MALE_USERS.forEach(u => {
    console.log(`    ${u.name.padEnd(20)} ${u.name.toLowerCase().replace(/\s+/g, '.')}@entangle.app`);
  });
  console.log('');
  console.log('  Female users (10):');
  FEMALE_USERS.forEach(u => {
    console.log(`    ${u.name.padEnd(20)} ${u.name.toLowerCase().replace(/\s+/g, '.')}@entangle.app`);
  });
  console.log('═══════════════════════════════════════════');
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
