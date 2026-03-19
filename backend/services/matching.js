const { v4: uuidv4 } = require('uuid');
const { query, queryOne } = require('../config/database');
const { chatWithGPT } = require('./ai');
const {
  computeUserVector,
  computeCompatibility,
  computeIdealMatchVector,
  vectorToTraitDescription,
  sampleTargetCompatibility,
} = require('./compatibility');

const AVATAR_COLORS = [
  '#8B5CF6', '#EC4899', '#06B6D4', '#F59E0B', '#10B981',
  '#EF4444', '#3B82F6', '#A855F7', '#14B8A6', '#F97316',
];

const LAST_ACTIVE_OPTIONS = [
  'Active now', 'Active now', '2m ago', 'Active now', '15m ago',
  '1h ago', 'Active now', '30m ago', 'Active now', '5m ago',
];

// Curated photo sets for AI-generated match profiles
// Each set has 4 photos: portrait, lifestyle, candid, activity
const FEMALE_PHOTO_SETS = [
  [
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1506956191951-7a88da4435e5?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1524250502761-1ac6f2e30d43?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1496440737103-cd596325d314?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1520813792240-56fc4a3765a7?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1485893086445-ed75865251e0?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1464863979621-258859e62245?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1541101767792-f9b2b1c4f127?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1483381616603-8dde934da56f?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1509967419530-da38b4704bc6?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1557862921-37829c790f19?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1523264653568-d3d4032bb3bc?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1495385794356-15371f348c31?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1499887142886-791eca5918cd?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1516726817505-f5ed825624d8?w=400&h=500&fit=crop',
  ],
];

const MALE_PHOTO_SETS = [
  [
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1504257432389-52343af06ae3?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1496345875659-11f7dd282d1d?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1488161628813-04466f0cc7d4?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1463453091185-61582044d556?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=500&fit=crop',
  ],
  [
    'https://images.unsplash.com/photo-1531891437562-4301cf35b7e4?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1513956589380-bad6acb9b9d4?w=400&h=500&fit=crop',
    'https://images.unsplash.com/photo-1548372290-8d01b6c8e78c?w=400&h=500&fit=crop&crop=face',
    'https://images.unsplash.com/photo-1504593811423-6dd665756598?w=400&h=500&fit=crop',
  ],
];

function getMatchPhotos(gender, usedSets = []) {
  const pool = gender === 'male' ? MALE_PHOTO_SETS : FEMALE_PHOTO_SETS;
  const available = pool.filter((_, i) => !usedSets.includes(i));
  const set = available.length > 0
    ? available[Math.floor(Math.random() * available.length)]
    : pool[Math.floor(Math.random() * pool.length)];
  // Return 3-4 photos randomly
  const count = 3 + Math.floor(Math.random() * 2); // 3 or 4
  return set.slice(0, count);
}

// Indian cities weighted by dating-app population density
const CITY_POOL = [
  { city: 'Mumbai', weight: 18 }, { city: 'Delhi', weight: 16 },
  { city: 'Bangalore', weight: 15 }, { city: 'Hyderabad', weight: 10 },
  { city: 'Chennai', weight: 8 }, { city: 'Pune', weight: 8 },
  { city: 'Kolkata', weight: 6 }, { city: 'Ahmedabad', weight: 5 },
  { city: 'Jaipur', weight: 4 }, { city: 'Gurgaon', weight: 4 },
  { city: 'Kochi', weight: 3 }, { city: 'Goa', weight: 3 },
];

function weightedRandomCity(excludeCities = []) {
  const filtered = CITY_POOL.filter(c => !excludeCities.includes(c.city));
  const totalWeight = filtered.reduce((s, c) => s + c.weight, 0);
  let r = Math.random() * totalWeight;
  for (const c of filtered) {
    r -= c.weight;
    if (r <= 0) return c.city;
  }
  return filtered[filtered.length - 1].city;
}

/**
 * Build the system prompt that constrains AI generation
 * based on computed compatibility vector and user analysis.
 */
function buildMatchPrompt(userAvatar, idealTraits, targetRange, existingNames, userProfile) {
  const dealbreakers = (userAvatar.dealbreakers || []).join(', ') || 'none specified';
  const userGender = userProfile?.gender || 'unknown';
  const matchGender = userGender === 'male' ? 'female' : userGender === 'female' ? 'male' : 'any';

  return `You are a psychometrically-calibrated matchmaking AI. You generate REALISTIC match profiles based on compatibility science.

CRITICAL RULES:
- This match must feel like a REAL person someone would actually date in India
- Do NOT inflate compatibility — this is a ${targetRange.tier} match (${targetRange.min}-${targetRange.max}% range)
- The match must have FLAWS and QUIRKS — perfect people don't exist
- Reference the user's ACTUAL personality traits in what_clicked and simulations
- Names must be realistic Indian names (first name + last initial)
- Do NOT reuse these names: ${existingNames.join(', ') || 'none yet'}

USER'S PSYCHOLOGICAL PROFILE:
- Communication Style: ${userAvatar.communication_style?.value || 'Unknown'} — "${userAvatar.communication_style?.detail || ''}"
- Attachment: ${userAvatar.attachment_style?.value || 'Unknown'} — "${userAvatar.attachment_style?.detail || ''}"
- Core Values: ${userAvatar.values_anchor?.value || 'Unknown'} — "${userAvatar.values_anchor?.detail || ''}"
- Love Language: ${userAvatar.love_language?.value || 'Unknown'} — "${userAvatar.love_language?.detail || ''}"
- Conflict Style: ${userAvatar.conflict_approach?.value || 'Unknown'} — "${userAvatar.conflict_approach?.detail || ''}"
- Dealbreakers: ${dealbreakers}
- Emotional Needs: ${userAvatar.emotional_needs || 'Not specified'}
- Life Vision: ${userAvatar.life_vision || 'Not specified'}
- Summary: ${userAvatar.summary || 'No summary'}

COMPUTED IDEAL MATCH TRAITS (from compatibility engine):
- Match should have communication style: ${idealTraits.communication}
- Match should have attachment style: ${idealTraits.attachment}
- Match should have core value: ${idealTraits.values}
- Match should have love language: ${idealTraits.loveLanguage}
- Match should have conflict style: ${idealTraits.conflictStyle}
- Match emotional depth: ${idealTraits.emotionalDepth}
- Match life direction: ${idealTraits.lifeVision}

MATCH TIER: ${targetRange.tier.toUpperCase()}
${targetRange.tier === 'challenging' ? '- This match has CLEAR friction points. They challenge the user. Include realistic tension areas.' : ''}
${targetRange.tier === 'good' ? '- Solid connection with some differences. Not perfect but promising. Be specific about both strengths AND growth areas.' : ''}
${targetRange.tier === 'great' ? '- Strong alignment on key dimensions. Still include 1-2 areas where they differ or would need to grow.' : ''}
${targetRange.tier === 'exceptional' ? '- Rare alignment across most dimensions. But even here, include ONE realistic difference that adds depth.' : ''}

${matchGender !== 'any' ? `MATCH GENDER: ${matchGender}` : ''}

Output ONLY valid JSON:
{
  "name": "Realistic Indian first name + last initial (gender-appropriate)",
  "age": number (22-35, with realistic distribution),
  "city": "Indian city",
  "profession": "Specific role at a real company or field — be creative, avoid generic titles",
  "compatibility": number (MUST be between ${targetRange.min} and ${targetRange.max}),
  "communication_sync": number (reflect actual communication compatibility),
  "values_alignment": number (reflect actual values alignment),
  "conflict_resolution": number (reflect actual conflict compatibility),
  "what_clicked": "One specific sentence about WHY these two avatars are compatible — reference the user's actual traits",
  "match_personality": "2-3 sentences about the match as a person. Include a flaw or quirk. Make them feel REAL, not idealized.",
  "icebreaker": "A warm, specific opening message that references something genuine from the user's personality profile",
  "first_date_sim": "3-4 sentences. Be SPECIFIC: name the place, describe body language, mention actual conversation topics based on both personalities. Include one awkward or imperfect moment.",
  "first_argument_sim": "3-4 sentences. Based on their actual conflict styles and values differences. Show how they'd REALISTICALLY handle it — not perfectly, but authentically.",
  "long_term_sim": "3-4 sentences. Realistic projection based on their attachment styles and life visions. Include a genuine challenge they'd face AND how they'd navigate it.",
  "interests": ["exactly 5 interests that make sense for this specific person"],
  "intention": "One of: Relationship, Something casual, Dont know yet, Marriage-minded",
  "match_avatar": {
    "communication_style": "their communication style label",
    "attachment_style": "their attachment style label",
    "values_anchor": "their core value",
    "love_language": "their love language",
    "conflict_approach": "their conflict approach"
  },
  "growth_areas": "1-2 sentences about where this relationship would need work",
  "prompts": [
    { "q": "Unique prompt question", "a": "Thoughtful, personality-specific answer" },
    { "q": "Unique prompt question", "a": "Thoughtful, personality-specific answer" },
    { "q": "Unique prompt question", "a": "Thoughtful, personality-specific answer" }
  ]
}`;
}

async function generateMatch(userId, avatarAnalysis) {
  return (await generateMatches(userId, avatarAnalysis, 1))[0];
}

async function generateMatches(userId, avatarAnalysis, count = 3) {
  // 1. Compute user's trait vector
  const userVector = computeUserVector(avatarAnalysis);
  if (!userVector) {
    throw new Error('Cannot compute compatibility without a dating avatar');
  }

  // 2. Get user profile for gender context
  const userProfile = await queryOne('SELECT gender, city FROM profiles WHERE user_id = ?', [userId]);

  // 3. Get existing match names (prevent duplicates)
  const existingMatches = await query(
    'SELECT name, city FROM matches WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
    [userId]
  );
  const existingNames = existingMatches.map(m => m.name);
  const existingCities = existingMatches.slice(0, 3).map(m => m.city);

  const matchGender = userProfile?.gender === 'male' ? 'female' : userProfile?.gender === 'female' ? 'male' : 'female';
  const usedPhotoSets = [];
  const results = [];

  // Generate matches in parallel for speed
  const promises = [];
  for (let i = 0; i < count; i++) {
    promises.push(generateSingleMatch(userId, avatarAnalysis, userVector, userProfile, [...existingNames, ...results.map(r => r.name)], existingCities, matchGender, usedPhotoSets));
  }

  const settled = await Promise.allSettled(promises);
  for (const result of settled) {
    if (result.status === 'fulfilled') {
      results.push(result.value);
      // Track used photo set index to avoid duplicates
      const pool = matchGender === 'male' ? MALE_PHOTO_SETS : FEMALE_PHOTO_SETS;
      const setIndex = pool.findIndex(set => JSON.stringify(set) === JSON.stringify(result.value._photoSet));
      if (setIndex >= 0) usedPhotoSets.push(setIndex);
    }
  }

  if (results.length === 0) {
    throw new Error('Failed to generate any matches');
  }

  return results;
}

async function generateSingleMatch(userId, avatarAnalysis, userVector, userProfile, existingNames, existingCities, matchGender, usedPhotoSets) {
  // 4. Sample target compatibility tier (realistic distribution)
  const targetRange = sampleTargetCompatibility();

  // 5. Compute ideal match vector with controlled randomness
  const idealMatchVector = computeIdealMatchVector(userVector);

  // 6. Convert ideal vector to human-readable traits for AI
  const idealTraits = vectorToTraitDescription(idealMatchVector);

  // 7. Build constrained prompt
  const systemPrompt = buildMatchPrompt(
    avatarAnalysis, idealTraits, targetRange, existingNames, userProfile
  );

  // 8. Generate via AI
  const response = await chatWithGPT(
    [{ role: 'user', content: 'Generate the match profile now. Remember: make them feel like a real person, not a template.' }],
    systemPrompt,
    { temperature: 0.85, maxTokens: 2000 }
  );

  // 9. Parse AI response
  let matchData;
  try {
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    matchData = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error('Failed to parse AI match response');
  }

  // 10. Compute ACTUAL compatibility using our math engine (don't blindly trust AI numbers)
  const matchAvatar = matchData.match_avatar || {};
  const matchVector = computeUserVector({
    communication_style: { value: matchAvatar.communication_style || idealTraits.communication },
    attachment_style: { value: matchAvatar.attachment_style || idealTraits.attachment },
    values_anchor: { value: matchAvatar.values_anchor || idealTraits.values },
    love_language: { value: matchAvatar.love_language || idealTraits.loveLanguage },
    conflict_approach: { value: matchAvatar.conflict_approach || idealTraits.conflictStyle },
    summary: matchData.match_personality || '',
    emotional_needs: '',
    life_vision: matchData.long_term_sim || '',
    dealbreakers: [],
  });

  let computedScores;
  if (matchVector) {
    computedScores = computeCompatibility(userVector, matchVector);
  }

  // 11. Blend computed scores with AI-suggested scores
  //     Math gets 70% weight (ground truth), AI gets 30% (narrative coherence)
  const finalScores = {
    compatibility: computedScores
      ? Math.round(computedScores.overall * 0.7 + (matchData.compatibility || 75) * 0.3)
      : clamp(matchData.compatibility || 75, targetRange.min, targetRange.max),
    communication_sync: computedScores
      ? Math.round(computedScores.communication_sync * 0.7 + (matchData.communication_sync || 75) * 0.3)
      : matchData.communication_sync || 75,
    values_alignment: computedScores
      ? Math.round(computedScores.values_alignment * 0.7 + (matchData.values_alignment || 75) * 0.3)
      : matchData.values_alignment || 75,
    conflict_resolution: computedScores
      ? Math.round(computedScores.conflict_resolution * 0.7 + (matchData.conflict_resolution || 75) * 0.3)
      : matchData.conflict_resolution || 75,
  };

  // Ensure overall stays within target tier
  finalScores.compatibility = clamp(finalScores.compatibility, targetRange.min, targetRange.max);

  // 12. Build and persist
  const matchId = uuidv4();
  const colorIndex = Math.floor(Math.random() * AVATAR_COLORS.length);
  const activeIndex = Math.floor(Math.random() * LAST_ACTIVE_OPTIONS.length);
  const matchCity = matchData.city || weightedRandomCity(existingCities);

  const photos = getMatchPhotos(matchGender, usedPhotoSets);

  const enrichedMatch = {
    id: matchId,
    user_id: userId,
    name: matchData.name || 'Unknown',
    age: matchData.age || 25,
    city: matchCity,
    profession: matchData.profession || 'Professional',
    compatibility: finalScores.compatibility,
    communication_sync: finalScores.communication_sync,
    values_alignment: finalScores.values_alignment,
    conflict_resolution: finalScores.conflict_resolution,
    what_clicked: matchData.what_clicked || 'Personality alignment detected',
    match_personality: matchData.match_personality || '',
    icebreaker: matchData.icebreaker || 'Hey! I think we might really connect.',
    first_date_sim: matchData.first_date_sim || '',
    first_argument_sim: matchData.first_argument_sim || '',
    long_term_sim: matchData.long_term_sim || '',
    intention: matchData.intention || 'Relationship',
    interests: JSON.stringify(matchData.interests || []),
    prompts: JSON.stringify(matchData.prompts || []),
    photos: JSON.stringify(photos),
    avatar_color: AVATAR_COLORS[colorIndex],
    is_verified: true,
    is_ai_generated: true,
    last_active: LAST_ACTIVE_OPTIONS[activeIndex],
  };

  await query(
    `INSERT INTO matches (id, user_id, name, age, city, profession, compatibility,
      communication_sync, values_alignment, conflict_resolution, what_clicked,
      match_personality, icebreaker, first_date_sim, first_argument_sim, long_term_sim,
      intention, interests, prompts, photos, avatar_color, is_verified, is_ai_generated, last_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      enrichedMatch.id, enrichedMatch.user_id, enrichedMatch.name, enrichedMatch.age,
      enrichedMatch.city, enrichedMatch.profession, enrichedMatch.compatibility,
      enrichedMatch.communication_sync, enrichedMatch.values_alignment,
      enrichedMatch.conflict_resolution, enrichedMatch.what_clicked,
      enrichedMatch.match_personality, enrichedMatch.icebreaker,
      enrichedMatch.first_date_sim, enrichedMatch.first_argument_sim,
      enrichedMatch.long_term_sim, enrichedMatch.intention, enrichedMatch.interests,
      enrichedMatch.prompts, enrichedMatch.photos, enrichedMatch.avatar_color,
      enrichedMatch.is_verified, enrichedMatch.is_ai_generated, enrichedMatch.last_active,
    ]
  );

  // Log compatibility breakdown for analytics/debugging
  await query(
    'INSERT INTO analytics_events (id, user_id, event_type, event_data) VALUES (?, ?, ?, ?)',
    [uuidv4(), userId, 'match_generated', JSON.stringify({
      matchId,
      tier: targetRange.tier,
      computedScores: computedScores?.raw || null,
      finalScores,
      idealTraits,
    })]
  );

  return {
    ...enrichedMatch,
    interests: matchData.interests || [],
    prompts: matchData.prompts || [],
    photos,
    growth_areas: matchData.growth_areas || null,
    compatibility_tier: targetRange.tier,
    _photoSet: photos, // internal: used to track which photo set was used
    // camelCase aliases for frontend
    avatarColor: enrichedMatch.avatar_color,
    lastActive: enrichedMatch.last_active,
    isVerified: enrichedMatch.is_verified,
    matchPersonality: enrichedMatch.match_personality,
    whatClicked: enrichedMatch.what_clicked,
    firstDateSim: enrichedMatch.first_date_sim,
    firstArgumentSim: enrichedMatch.first_argument_sim,
    longTermSim: enrichedMatch.long_term_sim,
    communicationSync: enrichedMatch.communication_sync,
    valuesAlignment: enrichedMatch.values_alignment,
    conflictResolution: enrichedMatch.conflict_resolution,
  };
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

async function getUserMatches(userId, { status = 'active', limit = 50, offset = 0 } = {}) {
  const lim = parseInt(limit) || 50;
  const off = parseInt(offset) || 0;
  const rows = await query(
    `SELECT * FROM matches WHERE user_id = ? AND status = ?
     ORDER BY compatibility DESC, created_at DESC
     LIMIT ${lim} OFFSET ${off}`,
    [userId, status]
  );
  return rows.map(parseMatchRow);
}

async function getMatchById(matchId, userId) {
  const row = await queryOne(
    'SELECT * FROM matches WHERE id = ? AND user_id = ?',
    [matchId, userId]
  );
  return row ? parseMatchRow(row) : null;
}

function parseMatchRow(row) {
  return {
    ...row,
    interests: typeof row.interests === 'string' ? JSON.parse(row.interests) : (row.interests || []),
    prompts: typeof row.prompts === 'string' ? JSON.parse(row.prompts) : (row.prompts || []),
    photos: typeof row.photos === 'string' ? JSON.parse(row.photos) : (row.photos || []),
    // camelCase aliases for frontend compatibility
    avatarColor: row.avatar_color,
    lastActive: row.last_active,
    isVerified: row.is_verified,
    isAiGenerated: row.is_ai_generated,
    matchPersonality: row.match_personality,
    whatClicked: row.what_clicked,
    firstDateSim: row.first_date_sim,
    firstArgumentSim: row.first_argument_sim,
    longTermSim: row.long_term_sim,
    communicationSync: row.communication_sync,
    valuesAlignment: row.values_alignment,
    conflictResolution: row.conflict_resolution,
  };
}

module.exports = { generateMatch, generateMatches, getUserMatches, getMatchById };
