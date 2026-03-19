/**
 * Compatibility Engine
 *
 * Mathematically-grounded matching algorithm based on:
 *   - Gottman's Sound Relationship House Theory
 *   - Attachment Theory (Bowlby/Ainsworth)
 *   - Big Five personality correlates in relationship satisfaction
 *   - Love Language complementarity (Chapman)
 *   - Values congruence research (Schwartz Value Survey)
 *
 * The engine computes a 7-dimensional trait vector from the user's dating avatar,
 * then uses weighted scoring with complementarity rules to constrain AI-generated
 * matches to statistically realistic compatibility ranges.
 */

// ─── Dimension Definitions ───
// Each dimension has: weight (importance), mode (match|complement|flex), and labels

const DIMENSIONS = {
  communication: {
    weight: 0.20,   // Gottman: communication predicts 90% of relationship outcomes
    mode: 'flex',   // Similar styles work, but some differences add growth
    labels: {
      'Direct & Warm': [0.8, 0.7, 0.9, 0.6],         // [openness, assertiveness, warmth, reflectiveness]
      'Thoughtful & Reflective': [0.6, 0.4, 0.7, 0.9],
      'Expressive & Passionate': [0.9, 0.8, 0.8, 0.3],
      'Calm & Measured': [0.5, 0.5, 0.6, 0.8],
      'Direct': [0.7, 0.9, 0.5, 0.4],
      'Warm': [0.6, 0.4, 0.9, 0.5],
    },
  },
  attachment: {
    weight: 0.20,   // Attachment security is the #1 predictor of relationship stability
    mode: 'match',  // Secure-Secure is optimal; Anxious-Avoidant is toxic
    labels: {
      'Secure': [0.9, 0.1, 0.1],          // [security, anxiety, avoidance]
      'Secure-Leaning': [0.7, 0.2, 0.2],
      'Anxious': [0.3, 0.8, 0.1],
      'Avoidant': [0.3, 0.1, 0.8],
      'Anxious-Preoccupied': [0.2, 0.9, 0.2],
      'Dismissive-Avoidant': [0.2, 0.1, 0.9],
      'Fearful-Avoidant': [0.2, 0.6, 0.6],
    },
  },
  values: {
    weight: 0.18,   // Core value alignment is essential for long-term survival
    mode: 'match',  // Values must align — complementary values cause friction
    labels: {
      'Authentic Connection': [0.9, 0.7, 0.8, 0.5],   // [depth, growth, family, freedom]
      'Growth': [0.6, 0.9, 0.5, 0.7],
      'Family & Tradition': [0.7, 0.5, 0.9, 0.3],
      'Freedom & Adventure': [0.5, 0.6, 0.3, 0.9],
      'Authenticity': [0.9, 0.6, 0.6, 0.6],
      'Stability': [0.6, 0.4, 0.8, 0.3],
      'Ambition': [0.5, 0.8, 0.5, 0.6],
      'Compassion': [0.8, 0.6, 0.7, 0.4],
    },
  },
  loveLanguage: {
    weight: 0.12,   // Important but learnable — lower weight
    mode: 'complement',  // Different love languages can work if understood
    labels: {
      'Quality Time': [0.9, 0.3, 0.4, 0.2, 0.3],     // [QT, words, touch, gifts, service]
      'Words of Affirmation': [0.3, 0.9, 0.3, 0.2, 0.3],
      'Physical Touch': [0.4, 0.3, 0.9, 0.2, 0.3],
      'Acts of Service': [0.3, 0.3, 0.2, 0.2, 0.9],
      'Receiving Gifts': [0.2, 0.3, 0.2, 0.9, 0.3],
    },
  },
  conflictStyle: {
    weight: 0.15,   // Gottman: how you fight matters more than what you fight about
    mode: 'complement', // Different but compatible styles work best
    labels: {
      'Collaborative Resolver': [0.9, 0.7, 0.3, 0.2],  // [collaborative, direct, avoidant, explosive]
      'Space Then Talk': [0.6, 0.4, 0.5, 0.1],
      'Direct & Immediate': [0.5, 0.9, 0.1, 0.3],
      'Avoidant': [0.2, 0.2, 0.9, 0.1],
      'Collaborative': [0.9, 0.6, 0.2, 0.1],
      'Calm & Measured': [0.7, 0.5, 0.3, 0.1],
    },
  },
  emotionalDepth: {
    weight: 0.10,   // Emotional intelligence gap shouldn't exceed ~30%
    mode: 'match',
    // Computed from avatar summary analysis, not discrete labels
  },
  lifeVision: {
    weight: 0.05,   // Directional alignment matters but specifics can evolve
    mode: 'match',
    // Computed from life_vision text similarity
  },
};

// ─── Vector Computation ───

function getTraitVector(dimensionLabels, value) {
  if (!value) return null;
  // Exact match
  if (dimensionLabels[value]) return dimensionLabels[value];
  // Fuzzy match — find closest label
  const normalized = value.toLowerCase().trim();
  for (const [label, vector] of Object.entries(dimensionLabels)) {
    if (label.toLowerCase().includes(normalized) || normalized.includes(label.toLowerCase())) {
      return vector;
    }
  }
  return null;
}

function computeUserVector(avatar) {
  if (!avatar) return null;

  const vector = {};

  // Communication dimension
  vector.communication = getTraitVector(
    DIMENSIONS.communication.labels,
    avatar.communication_style?.value
  ) || [0.5, 0.5, 0.5, 0.5];

  // Attachment dimension
  vector.attachment = getTraitVector(
    DIMENSIONS.attachment.labels,
    avatar.attachment_style?.value
  ) || [0.5, 0.3, 0.3];

  // Values dimension
  vector.values = getTraitVector(
    DIMENSIONS.values.labels,
    avatar.values_anchor?.value
  ) || [0.5, 0.5, 0.5, 0.5];

  // Love Language dimension
  vector.loveLanguage = getTraitVector(
    DIMENSIONS.loveLanguage.labels,
    avatar.love_language?.value
  ) || [0.5, 0.5, 0.5, 0.5, 0.5];

  // Conflict Style dimension
  vector.conflictStyle = getTraitVector(
    DIMENSIONS.conflictStyle.labels,
    avatar.conflict_approach?.value
  ) || [0.5, 0.5, 0.5, 0.5];

  // Emotional Depth — derived from summary richness and specificity
  vector.emotionalDepth = computeEmotionalDepthScore(avatar);

  // Life Vision alignment signals
  vector.lifeVision = extractLifeVisionSignals(avatar);

  // Dealbreakers (hard constraints, not scored)
  vector.dealbreakers = (avatar.dealbreakers || []).map(d => d.toLowerCase().trim());

  return vector;
}

function computeEmotionalDepthScore(avatar) {
  let score = 0.5; // baseline
  const summary = (avatar.summary || '').toLowerCase();
  const emotionalNeeds = (avatar.emotional_needs || '').toLowerCase();

  // Indicators of high emotional depth
  const depthSignals = ['vulnerable', 'depth', 'emotional', 'authentic', 'genuine',
    'empathy', 'self-aware', 'present', 'feelings', 'safe', 'trust', 'connection'];
  const matchedSignals = depthSignals.filter(s => summary.includes(s) || emotionalNeeds.includes(s));
  score += matchedSignals.length * 0.05;

  // Detail and specificity in avatar
  if (avatar.communication_style?.detail?.length > 50) score += 0.05;
  if (avatar.emotional_needs?.length > 50) score += 0.05;
  if ((avatar.dealbreakers || []).length >= 3) score += 0.05;

  return Math.min(1.0, score);
}

function extractLifeVisionSignals(avatar) {
  const vision = (avatar.life_vision || '').toLowerCase();
  return {
    family: /family|kids|children|marriage|settle/.test(vision) ? 0.8 : 0.3,
    career: /career|venture|build|startup|profession|ambit/.test(vision) ? 0.8 : 0.3,
    adventure: /travel|adventure|explore|world|freedom/.test(vision) ? 0.8 : 0.3,
    stability: /home|stable|routine|peace|quiet|settle/.test(vision) ? 0.8 : 0.3,
  };
}

// ─── Compatibility Scoring ───

/**
 * Cosine similarity between two vectors.
 */
function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0.5;
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  magA = Math.sqrt(magA);
  magB = Math.sqrt(magB);
  if (magA === 0 || magB === 0) return 0.5;
  return dot / (magA * magB);
}

/**
 * Complementarity score — measures how well two vectors fill each other's gaps.
 * High when one person's strength covers the other's weakness.
 */
function complementarityScore(a, b) {
  if (!a || !b || a.length !== b.length) return 0.5;
  let score = 0;
  for (let i = 0; i < a.length; i++) {
    // Penalize both being low; reward one being high when other is low
    const gap = Math.abs(a[i] - b[i]);
    const avg = (a[i] + b[i]) / 2;
    score += avg * (1 - gap * 0.3); // Moderate differences are ok, huge gaps are bad
  }
  return score / a.length;
}

/**
 * Attachment compatibility matrix (research-based).
 * Secure-Secure: optimal. Anxious-Avoidant: danger zone.
 */
function attachmentCompatibility(userAttachment, matchAttachment) {
  const userSecurity = userAttachment[0];
  const userAnxiety = userAttachment[1];
  const userAvoidance = userAttachment[2];

  const matchSecurity = matchAttachment[0];
  const matchAnxiety = matchAttachment[1];
  const matchAvoidance = matchAttachment[2];

  // Base: average security of both
  let score = (userSecurity + matchSecurity) / 2;

  // Penalty: anxious + avoidant pairing (the "anxious-avoidant trap")
  const anxAvoidPenalty = (userAnxiety * matchAvoidance + userAvoidance * matchAnxiety) * 0.3;
  score -= anxAvoidPenalty;

  // Bonus: both secure or one secure stabilizes the other
  if (userSecurity > 0.7 && matchSecurity > 0.7) score += 0.15;
  else if (userSecurity > 0.7 || matchSecurity > 0.7) score += 0.08;

  return Math.max(0, Math.min(1, score));
}

/**
 * Compute overall compatibility between a user vector and a match vector.
 * Returns a score 0-100 with sub-dimension breakdowns.
 */
function computeCompatibility(userVector, matchVector) {
  const scores = {};

  // Communication — flex mode: mix of similarity and complementarity
  const commSim = cosineSimilarity(userVector.communication, matchVector.communication);
  const commComp = complementarityScore(userVector.communication, matchVector.communication);
  scores.communication_sync = commSim * 0.6 + commComp * 0.4;

  // Attachment — special scoring using research-based matrix
  scores.attachment = attachmentCompatibility(userVector.attachment, matchVector.attachment);

  // Values — must align (similarity-weighted)
  scores.values_alignment = cosineSimilarity(userVector.values, matchVector.values);

  // Love Language — complementarity works (understanding > matching)
  const llSim = cosineSimilarity(userVector.loveLanguage, matchVector.loveLanguage);
  const llComp = complementarityScore(userVector.loveLanguage, matchVector.loveLanguage);
  scores.love_language = llSim * 0.4 + llComp * 0.6;

  // Conflict — complementary styles that don't clash
  scores.conflict_resolution = complementarityScore(userVector.conflictStyle, matchVector.conflictStyle);
  // Penalty: both avoidant (issues never get resolved)
  if (userVector.conflictStyle[2] > 0.6 && matchVector.conflictStyle[2] > 0.6) {
    scores.conflict_resolution *= 0.7;
  }
  // Penalty: both explosive
  if (userVector.conflictStyle[3] > 0.5 && matchVector.conflictStyle[3] > 0.5) {
    scores.conflict_resolution *= 0.6;
  }

  // Emotional Depth — match mode, gap shouldn't exceed 30%
  const depthGap = Math.abs(userVector.emotionalDepth - matchVector.emotionalDepth);
  scores.emotional_depth = 1 - (depthGap * 2); // >0.5 gap = 0 score

  // Life Vision — directional alignment
  const visionUser = userVector.lifeVision;
  const visionMatch = matchVector.lifeVision;
  const visionSim = cosineSimilarity(
    [visionUser.family, visionUser.career, visionUser.adventure, visionUser.stability],
    [visionMatch.family, visionMatch.career, visionMatch.adventure, visionMatch.stability]
  );
  scores.life_vision = visionSim;

  // ─── Weighted aggregate ───
  const overall =
    scores.communication_sync * DIMENSIONS.communication.weight +
    scores.attachment * DIMENSIONS.attachment.weight +
    scores.values_alignment * DIMENSIONS.values.weight +
    scores.love_language * DIMENSIONS.loveLanguage.weight +
    scores.conflict_resolution * DIMENSIONS.conflictStyle.weight +
    scores.emotional_depth * DIMENSIONS.emotionalDepth.weight +
    scores.life_vision * DIMENSIONS.lifeVision.weight;

  // ─── Scale to realistic percentage (45-98 range) ───
  // Raw score is 0-1. Apply sigmoid-like mapping for realistic distribution.
  // Most real couples score 60-85%. Elite matches 85-95%. >95% is extraordinary.
  const scaledOverall = sigmoidScale(overall);

  return {
    overall: scaledOverall,
    communication_sync: Math.round(sigmoidScale(scores.communication_sync)),
    values_alignment: Math.round(sigmoidScale(scores.values_alignment)),
    conflict_resolution: Math.round(sigmoidScale(scores.conflict_resolution)),
    attachment_fit: Math.round(sigmoidScale(scores.attachment)),
    emotional_depth_match: Math.round(sigmoidScale(scores.emotional_depth)),
    raw: scores, // For debugging
  };
}

/**
 * Sigmoid scaling: maps raw 0-1 to realistic 45-98 range with natural distribution.
 * Center (0.5 raw) maps to ~72%. High (0.8+) maps to 88-95%.
 */
function sigmoidScale(raw) {
  // Logistic function centered at 0.5, scaled to [45, 98]
  const k = 6; // steepness
  const sigmoid = 1 / (1 + Math.exp(-k * (raw - 0.5)));
  return Math.round(45 + sigmoid * 53);
}

// ─── Ideal Match Profile Generator ───

/**
 * Given a user's trait vector, compute the ideal match vector
 * that would maximize compatibility.
 */
function computeIdealMatchVector(userVector) {
  const ideal = {};

  // Communication: slightly different but warm
  ideal.communication = userVector.communication.map((v, i) => {
    if (i === 2) return Math.max(0.6, v); // warmth always high
    return v + (Math.random() * 0.3 - 0.15); // slight variation
  });

  // Attachment: always lean secure (healthiest pairing)
  const userSecurity = userVector.attachment[0];
  ideal.attachment = [
    Math.max(0.65, userSecurity + 0.1), // at least as secure or more
    Math.min(0.3, userVector.attachment[1] * 0.5), // low anxiety
    Math.min(0.3, userVector.attachment[2] * 0.5), // low avoidance
  ];

  // Values: strong alignment with user's values
  ideal.values = userVector.values.map(v => v + (Math.random() * 0.15 - 0.05));

  // Love Language: complementary (different primary, but understanding)
  ideal.loveLanguage = userVector.loveLanguage.map((v, i) => {
    // Boost a different primary than the user's
    const maxIdx = userVector.loveLanguage.indexOf(Math.max(...userVector.loveLanguage));
    if (i === maxIdx) return v * 0.6; // lower on user's primary
    return v + Math.random() * 0.3; // potentially higher on others
  });

  // Conflict: collaborative, regardless of user style
  ideal.conflictStyle = [0.7 + Math.random() * 0.2, 0.5, 0.1, 0.05];

  // Emotional Depth: within 20% of user
  ideal.emotionalDepth = Math.max(0.4, userVector.emotionalDepth + (Math.random() * 0.2 - 0.1));

  // Life Vision: aligned
  ideal.lifeVision = {
    family: userVector.lifeVision.family + (Math.random() * 0.2 - 0.1),
    career: userVector.lifeVision.career + (Math.random() * 0.2 - 0.1),
    adventure: userVector.lifeVision.adventure + (Math.random() * 0.2 - 0.1),
    stability: userVector.lifeVision.stability + (Math.random() * 0.2 - 0.1),
  };

  // Clamp all values to [0, 1]
  for (const key of ['communication', 'attachment', 'values', 'loveLanguage', 'conflictStyle']) {
    ideal[key] = ideal[key].map(v => Math.max(0, Math.min(1, v)));
  }
  ideal.emotionalDepth = Math.max(0, Math.min(1, ideal.emotionalDepth));
  for (const key of Object.keys(ideal.lifeVision)) {
    ideal.lifeVision[key] = Math.max(0, Math.min(1, ideal.lifeVision[key]));
  }

  return ideal;
}

/**
 * Convert an ideal match vector back into human-readable trait labels
 * for prompting the AI.
 */
function vectorToTraitDescription(matchVector) {
  const traits = {};

  // Communication style
  traits.communication = describeFromVector(matchVector.communication, DIMENSIONS.communication.labels);

  // Attachment
  traits.attachment = describeFromVector(matchVector.attachment, DIMENSIONS.attachment.labels);

  // Values
  traits.values = describeFromVector(matchVector.values, DIMENSIONS.values.labels);

  // Love Language
  traits.loveLanguage = describeFromVector(matchVector.loveLanguage, DIMENSIONS.loveLanguage.labels);

  // Conflict
  traits.conflictStyle = describeFromVector(matchVector.conflictStyle, DIMENSIONS.conflictStyle.labels);

  // Emotional depth
  traits.emotionalDepth = matchVector.emotionalDepth > 0.7 ? 'High'
    : matchVector.emotionalDepth > 0.4 ? 'Moderate' : 'Developing';

  // Life Vision
  const lv = matchVector.lifeVision;
  const visionParts = [];
  if (lv.family > 0.6) visionParts.push('family-oriented');
  if (lv.career > 0.6) visionParts.push('career-driven');
  if (lv.adventure > 0.6) visionParts.push('adventure-seeking');
  if (lv.stability > 0.6) visionParts.push('stability-focused');
  traits.lifeVision = visionParts.length > 0 ? visionParts.join(', ') : 'open to possibilities';

  return traits;
}

function describeFromVector(vector, labels) {
  let bestLabel = null;
  let bestSim = -1;
  for (const [label, refVector] of Object.entries(labels)) {
    const sim = cosineSimilarity(vector, refVector);
    if (sim > bestSim) {
      bestSim = sim;
      bestLabel = label;
    }
  }
  return bestLabel || 'Balanced';
}

/**
 * Determine the target compatibility range for this simulation.
 * Uses a weighted random distribution:
 *   60% chance: 75-88 (good match)
 *   25% chance: 88-94 (great match)
 *   10% chance: 94-98 (exceptional)
 *    5% chance: 55-75 (interesting but challenging)
 *
 * This mirrors real dating: most connections are decent, few are extraordinary.
 */
function sampleTargetCompatibility() {
  const r = Math.random();
  if (r < 0.05) return { min: 55, max: 75, tier: 'challenging' };
  if (r < 0.65) return { min: 75, max: 88, tier: 'good' };
  if (r < 0.90) return { min: 88, max: 94, tier: 'great' };
  return { min: 94, max: 98, tier: 'exceptional' };
}

module.exports = {
  DIMENSIONS,
  computeUserVector,
  computeCompatibility,
  computeIdealMatchVector,
  vectorToTraitDescription,
  sampleTargetCompatibility,
  sigmoidScale,
  cosineSimilarity,
};
