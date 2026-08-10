// routes/users.js — profiles, search, follow system
const express = require('express');
const db = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { userWithStats, postWithStats } = require('../utils/serialize');

const router = express.Router();

// GET /api/users/suggestions — a few people the viewer doesn't already follow ("People you may know")
router.get('/suggestions', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT u.* FROM users u
    WHERE u.id != ?
      AND u.id NOT IN (SELECT following_id FROM follows WHERE follower_id = ?)
    ORDER BY RANDOM()
    LIMIT 6
  `).all(req.userId, req.userId);
  res.json({ users: rows.map(u => userWithStats(u, req.userId)) });
});

// GET /api/users/search?q=... — search by username or full name
router.get('/search', optionalAuth, (req, res) => {
  const q = `%${(req.query.q || '').trim()}%`;
  const rows = db.prepare(`
    SELECT * FROM users
    WHERE username LIKE ? OR full_name LIKE ?
    ORDER BY full_name
    LIMIT 20
  `).all(q, q);
  res.json({ users: rows.map(u => userWithStats(u, req.userId)) });
});

// PUT /api/users/me — update the logged-in user's profile
router.put('/me', requireAuth, (req, res) => {
  const { full_name, bio, avatar_url, location, website } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  db.prepare(`
    UPDATE users SET
      full_name = ?,
      bio = ?,
      avatar_url = ?,
      location = ?,
      website = ?
    WHERE id = ?
  `).run(
    full_name ?? user.full_name,
    bio ?? user.bio,
    avatar_url ?? user.avatar_url,
    location ?? user.location,
    website ?? user.website,
    req.userId
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  res.json({ user: userWithStats(updated, req.userId) });
});

// GET /api/users/:username — profile info + stats
router.get('/:username', optionalAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: userWithStats(user, req.userId) });
});

// GET /api/users/:username/posts — a user's post grid
router.get('/:username/posts', optionalAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const posts = db.prepare('SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC').all(user.id);
  res.json({ posts: posts.map(p => postWithStats(p, req.userId)) });
});

// GET /api/users/:username/followers
router.get('/:username/followers', optionalAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const rows = db.prepare(`
    SELECT u.* FROM users u
    JOIN follows f ON f.follower_id = u.id
    WHERE f.following_id = ?
    ORDER BY f.created_at DESC
  `).all(user.id);
  res.json({ users: rows.map(u => userWithStats(u, req.userId)) });
});

// GET /api/users/:username/following
router.get('/:username/following', optionalAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const rows = db.prepare(`
    SELECT u.* FROM users u
    JOIN follows f ON f.following_id = u.id
    WHERE f.follower_id = ?
    ORDER BY f.created_at DESC
  `).all(user.id);
  res.json({ users: rows.map(u => userWithStats(u, req.userId)) });
});

// POST /api/users/:username/follow
router.post('/:username/follow', requireAuth, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.username);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.id === req.userId) return res.status(400).json({ error: "You can't follow yourself." });

  db.prepare(`INSERT OR IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)`).run(req.userId, target.id);
  db.prepare(`INSERT INTO notifications (recipient_id, actor_id, type) VALUES (?, ?, 'follow')`).run(target.id, req.userId);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id);
  res.json({ user: userWithStats(updated, req.userId) });
});

// DELETE /api/users/:username/follow
router.delete('/:username/follow', requireAuth, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE username = ?').get(req.params.username);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  db.prepare(`DELETE FROM follows WHERE follower_id = ? AND following_id = ?`).run(req.userId, target.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id);
  res.json({ user: userWithStats(updated, req.userId) });
});

module.exports = router;
