// routes/posts.js — feed, create/delete posts, likes, comments
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { postWithStats, commentOut } = require('../utils/serialize');

const router = express.Router();

// ---------- image upload config ----------
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `post-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (/^image\//.test(file.mimetype)) cb(null, true);
    else cb(new Error('Only image files are allowed.'));
  }
});

// ---------- feed ----------
// GET /api/posts?scope=following|explore — defaults to following, falls back to explore if that's empty
router.get('/', optionalAuth, (req, res) => {
  let scope = req.query.scope || 'following';
  let rows;

  if (scope === 'following' && req.userId) {
    rows = db.prepare(`
      SELECT p.* FROM posts p
      WHERE p.user_id = ?
         OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)
      ORDER BY p.created_at DESC
    `).all(req.userId, req.userId);
    if (rows.length === 0) scope = 'explore'; // nothing to show yet, fall back
  }

  if (scope === 'explore' || !req.userId) {
    rows = db.prepare('SELECT * FROM posts ORDER BY created_at DESC').all();
  }

  res.json({ posts: rows.map(p => postWithStats(p, req.userId)), scope });
});

// POST /api/posts — create a post. Accepts multipart (field "image") or JSON { image_url, caption }
router.post('/', requireAuth, upload.single('image'), (req, res) => {
  const caption = (req.body.caption || '').trim();
  let image_url = req.body.image_url || '';
  if (req.file) image_url = `/uploads/${req.file.filename}`;

  if (!caption && !image_url) {
    return res.status(400).json({ error: 'A post needs a caption or an image.' });
  }

  const info = db.prepare(`
    INSERT INTO posts (user_id, caption, image_url) VALUES (?, ?, ?)
  `).run(req.userId, caption, image_url);

  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ post: postWithStats(post, req.userId) });
});

// GET /api/posts/:id — single post
router.get('/:id', optionalAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  res.json({ post: postWithStats(post, req.userId) });
});

// DELETE /api/posts/:id — only the author can delete
router.delete('/:id', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.user_id !== req.userId) return res.status(403).json({ error: 'You can only delete your own posts.' });

  db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
  res.json({ success: true });
});

// ---------- likes ----------
router.post('/:id/like', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const already = db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, req.userId);
  if (!already) {
    db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)').run(post.id, req.userId);
    if (post.user_id !== req.userId) {
      db.prepare(`INSERT INTO notifications (recipient_id, actor_id, type, post_id) VALUES (?, ?, 'like', ?)`)
        .run(post.user_id, req.userId, post.id);
    }
  }

  const updated = db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id);
  res.json({ post: postWithStats(updated, req.userId) });
});

router.delete('/:id/like', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?').run(post.id, req.userId);

  const updated = db.prepare('SELECT * FROM posts WHERE id = ?').get(post.id);
  res.json({ post: postWithStats(updated, req.userId) });
});

// GET /api/posts/:id/likes — who liked this post
router.get('/:id/likes', optionalAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT u.* FROM users u
    JOIN likes l ON l.user_id = u.id
    WHERE l.post_id = ?
    ORDER BY l.created_at DESC
  `).all(req.params.id);
  res.json({ users: rows.map(u => ({ id: u.id, username: u.username, full_name: u.full_name, avatar_url: u.avatar_url })) });
});

// ---------- comments ----------
router.get('/:id/comments', optionalAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const rows = db.prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at ASC').all(post.id);
  res.json({ comments: rows.map(commentOut) });
});

router.post('/:id/comments', requireAuth, (req, res) => {
  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const content = (req.body.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Comment cannot be empty.' });

  const info = db.prepare(`
    INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)
  `).run(post.id, req.userId, content);

  if (post.user_id !== req.userId) {
    db.prepare(`INSERT INTO notifications (recipient_id, actor_id, type, post_id, comment_text) VALUES (?, ?, 'comment', ?, ?)`)
      .run(post.user_id, req.userId, post.id, content);
  }

  const comment = db.prepare('SELECT * FROM comments WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ comment: commentOut(comment) });
});

router.delete('/:postId/comments/:commentId', requireAuth, (req, res) => {
  const comment = db.prepare('SELECT * FROM comments WHERE id = ? AND post_id = ?').get(req.params.commentId, req.params.postId);
  if (!comment) return res.status(404).json({ error: 'Comment not found.' });

  const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.postId);
  if (comment.user_id !== req.userId && post.user_id !== req.userId) {
    return res.status(403).json({ error: 'You can only delete your own comments.' });
  }

  db.prepare('DELETE FROM comments WHERE id = ?').run(comment.id);
  res.json({ success: true });
});

module.exports = router;
