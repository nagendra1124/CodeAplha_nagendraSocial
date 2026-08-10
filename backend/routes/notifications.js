// routes/notifications.js — activity feed (likes, comments, follows received)
const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');
const { publicUser } = require('../utils/serialize');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM notifications WHERE recipient_id = ? ORDER BY created_at DESC LIMIT 50
  `).all(req.userId);

  const out = rows.map(n => {
    const actor = db.prepare('SELECT * FROM users WHERE id = ?').get(n.actor_id);
    let post = null;
    if (n.post_id) {
      const p = db.prepare('SELECT id, image_url FROM posts WHERE id = ?').get(n.post_id);
      post = p || null;
    }
    return {
      id: n.id,
      type: n.type,
      comment_text: n.comment_text,
      created_at: n.created_at,
      is_read: !!n.is_read,
      actor: publicUser(actor),
      post
    };
  });

  res.json({ notifications: out });
});

router.post('/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE recipient_id = ?').run(req.userId);
  res.json({ success: true });
});

router.get('/unread-count', requireAuth, (req, res) => {
  const c = db.prepare('SELECT COUNT(*) c FROM notifications WHERE recipient_id = ? AND is_read = 0').get(req.userId).c;
  res.json({ count: c });
});

module.exports = router;
