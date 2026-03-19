const express = require('express');
const { query, queryOne } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/likes — get users who liked the current user
router.get('/', authenticate, async (req, res) => {
  try {
    const rows = await query(
      `SELECT l.id as like_id, l.is_seen, l.created_at as liked_at,
              u.id as user_id, u.name, u.is_verified,
              p.age, p.gender, p.city, p.profession, p.bio, p.intention,
              p.interests, p.photos, p.dating_avatar
       FROM likes l
       JOIN users u ON l.liker_id = u.id
       JOIN profiles p ON u.id = p.user_id
       WHERE l.liked_id = ? AND u.is_active = TRUE
       ORDER BY l.created_at DESC`,
      [req.user.id]
    );

    const likes = rows.map(row => ({
      likeId: row.like_id,
      isSeen: !!row.is_seen,
      likedAt: row.liked_at,
      user: {
        id: row.user_id,
        name: row.name,
        isVerified: !!row.is_verified,
        age: row.age,
        gender: row.gender,
        city: row.city,
        profession: row.profession,
        bio: row.bio,
        intention: row.intention,
        interests: typeof row.interests === 'string' ? JSON.parse(row.interests) : (row.interests || []),
        photos: typeof row.photos === 'string' ? JSON.parse(row.photos) : (row.photos || []),
        avatarSummary: row.dating_avatar
          ? (typeof row.dating_avatar === 'string' ? JSON.parse(row.dating_avatar) : row.dating_avatar)?.summary || null
          : null,
      },
    }));

    const unseenCount = likes.filter(l => !l.isSeen).length;

    res.json({ likes, total: likes.length, unseenCount });
  } catch (err) {
    console.error('Get likes error:', err);
    res.status(500).json({ error: 'Failed to get likes' });
  }
});

// GET /api/likes/count — get unseen likes count (for badge)
router.get('/count', authenticate, async (req, res) => {
  try {
    const result = await queryOne(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN l.is_seen = FALSE THEN 1 ELSE 0 END) as unseen
       FROM likes l
       JOIN users u ON l.liker_id = u.id
       WHERE l.liked_id = ? AND u.is_active = TRUE`,
      [req.user.id]
    );
    res.json({ total: result?.total || 0, unseen: result?.unseen || 0 });
  } catch (err) {
    console.error('Likes count error:', err);
    res.status(500).json({ error: 'Failed to get likes count' });
  }
});

// PUT /api/likes/mark-seen — mark all likes as seen
router.put('/mark-seen', authenticate, async (req, res) => {
  try {
    await query(
      'UPDATE likes SET is_seen = TRUE WHERE liked_id = ? AND is_seen = FALSE',
      [req.user.id]
    );
    res.json({ message: 'Likes marked as seen' });
  } catch (err) {
    console.error('Mark seen error:', err);
    res.status(500).json({ error: 'Failed to mark likes as seen' });
  }
});

module.exports = router;
