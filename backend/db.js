// db.js — SQLite database setup, schema, and demo seed data
const path = require('path');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, 'social.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ---------- Schema ----------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT UNIQUE NOT NULL,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  bio           TEXT DEFAULT '',
  avatar_url    TEXT DEFAULT '',
  location      TEXT DEFAULT '',
  website       TEXT DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS posts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  caption    TEXT DEFAULT '',
  image_url  TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS likes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id    INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(post_id, user_id)
);

CREATE TABLE IF NOT EXISTS follows (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  follower_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(follower_id, following_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         TEXT NOT NULL, -- 'like' | 'comment' | 'follow'
  post_id      INTEGER REFERENCES posts(id) ON DELETE CASCADE,
  comment_text TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  is_read      INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
CREATE INDEX IF NOT EXISTS idx_likes_post ON likes(post_id);
CREATE INDEX IF NOT EXISTS idx_follows_follower ON follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id);
`);

// ---------- Demo seed data (only runs once, on an empty database) ----------
const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;

if (userCount === 0) {
  console.log('Seeding database with demo data...');

  const insertUser = db.prepare(`
    INSERT INTO users (username, email, password_hash, full_name, bio, avatar_url, location, website)
    VALUES (@username, @email, @password_hash, @full_name, @bio, @avatar_url, @location, @website)
  `);

  const demoPasswordHash = bcrypt.hashSync('password123', 10);

  const demoUsers = [
    {
      username: 'zaki.khan',
      email: 'zaki@example.com',
      full_name: 'Zaki Khan',
      bio: 'Software Engineer | AI Enthusiast\nBuilding things for a better tomorrow.',
      avatar_url: 'https://i.pravatar.cc/300?img=13',
      location: 'Astana, Kazakhstan',
      website: 'zakikhan.dev'
    },
    {
      username: 'aylin.demir',
      email: 'aylin@example.com',
      full_name: 'Aylin Demir',
      bio: 'Chasing sunsets and good coffee ☕',
      avatar_url: 'https://i.pravatar.cc/300?img=47',
      location: 'Istanbul, Turkey',
      website: ''
    },
    {
      username: 'daniel.lewis',
      email: 'daniel@example.com',
      full_name: 'Daniel Lewis',
      bio: 'Urban explorer. City lights & street photography.',
      avatar_url: 'https://i.pravatar.cc/300?img=14',
      location: 'New York, USA',
      website: ''
    },
    {
      username: 'sara.ali',
      email: 'sara@example.com',
      full_name: 'Sara Ali',
      bio: 'Nature lover 🌿 | Weekend hiker',
      avatar_url: 'https://i.pravatar.cc/300?img=32',
      location: 'Dubai, UAE',
      website: ''
    },
    {
      username: 'john.doe',
      email: 'john@example.com',
      full_name: 'John Doe',
      bio: 'The mountains are calling.',
      avatar_url: 'https://i.pravatar.cc/300?img=52',
      location: 'Denver, USA',
      website: ''
    },
    {
      username: 'james.carter',
      email: 'james@example.com',
      full_name: 'James Carter',
      bio: 'Coffee first, code second.',
      avatar_url: 'https://i.pravatar.cc/300?img=8',
      location: 'London, UK',
      website: ''
    },
    {
      username: 'maria.gomez',
      email: 'maria@example.com',
      full_name: 'Maria Gomez',
      bio: 'Designer. Dreamer. Traveler.',
      avatar_url: 'https://i.pravatar.cc/300?img=45',
      location: 'Madrid, Spain',
      website: ''
    }
  ];

  const userIds = {};
  for (const u of demoUsers) {
    const info = insertUser.run({ ...u, password_hash: demoPasswordHash });
    userIds[u.username] = info.lastInsertRowid;
  }

  const insertPost = db.prepare(`
    INSERT INTO posts (user_id, caption, image_url, created_at)
    VALUES (@user_id, @caption, @image_url, @created_at)
  `);

  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

  const demoPosts = [
    { username: 'aylin.demir', caption: 'Sunsets never get old 🌅', image_url: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=900&q=80', created_at: hoursAgo(2) },
    { username: 'daniel.lewis', caption: 'Exploring the city today 🚶', image_url: 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=900&q=80', created_at: hoursAgo(5) },
    { username: 'john.doe', caption: 'The mountains are calling ⛰️', image_url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=900&q=80', created_at: hoursAgo(3) },
    { username: 'sara.ali', caption: 'Golden hour at the lake', image_url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=900&q=80', created_at: hoursAgo(8) },
    { username: 'zaki.khan', caption: 'Coffee and code, perfect morning ☕', image_url: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=900&q=80', created_at: hoursAgo(20) },
    { username: 'maria.gomez', caption: 'Wandering through old streets', image_url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=900&q=80', created_at: hoursAgo(30) },
    { username: 'zaki.khan', caption: 'Peaks above the clouds', image_url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=900&q=80', created_at: hoursAgo(40) },
    { username: 'zaki.khan', caption: 'City lights at dusk', image_url: 'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?w=900&q=80', created_at: hoursAgo(50) }
  ];

  const postIds = {};
  demoPosts.forEach((p, i) => {
    const info = insertPost.run({
      user_id: userIds[p.username],
      caption: p.caption,
      image_url: p.image_url,
      created_at: p.created_at
    });
    postIds[i] = info.lastInsertRowid;
  });

  const insertLike = db.prepare(`INSERT OR IGNORE INTO likes (post_id, user_id, created_at) VALUES (?, ?, datetime('now'))`);
  const likePairs = [
    [0, 'zaki.khan'], [0, 'sara.ali'], [0, 'john.doe'], [0, 'james.carter'],
    [1, 'zaki.khan'], [1, 'aylin.demir'],
    [2, 'zaki.khan'], [2, 'maria.gomez'], [2, 'sara.ali']
  ];
  for (const [postIdx, username] of likePairs) {
    insertLike.run(postIds[postIdx], userIds[username]);
  }

  const insertComment = db.prepare(`
    INSERT INTO comments (post_id, user_id, content, created_at) VALUES (?, ?, ?, ?)
  `);
  insertComment.run(postIds[0], userIds['james.carter'], 'Amazing shot! 🔥', hoursAgo(1.5));
  insertComment.run(postIds[0], userIds['aylin.demir'], 'Thank you! 💜', hoursAgo(1));
  insertComment.run(postIds[2], userIds['aylin.demir'], 'Love this! 💜', hoursAgo(2));

  const insertFollow = db.prepare(`INSERT OR IGNORE INTO follows (follower_id, following_id, created_at) VALUES (?, ?, datetime('now'))`);
  const followPairs = [
    ['zaki.khan', 'aylin.demir'], ['zaki.khan', 'daniel.lewis'], ['zaki.khan', 'sara.ali'], ['zaki.khan', 'john.doe'],
    ['aylin.demir', 'zaki.khan'], ['daniel.lewis', 'zaki.khan'], ['sara.ali', 'zaki.khan'], ['james.carter', 'zaki.khan'],
    ['maria.gomez', 'zaki.khan'], ['john.doe', 'zaki.khan'],
    ['aylin.demir', 'sara.ali'], ['daniel.lewis', 'maria.gomez']
  ];
  for (const [follower, following] of followPairs) {
    insertFollow.run(userIds[follower], userIds[following]);
  }

  const insertNotif = db.prepare(`
    INSERT INTO notifications (recipient_id, actor_id, type, post_id, comment_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertNotif.run(userIds['zaki.khan'], userIds['sara.ali'], 'like', postIds[2], null, hoursAgo(2));
  insertNotif.run(userIds['zaki.khan'], userIds['james.carter'], 'comment', postIds[0], 'Amazing shot! 🔥', hoursAgo(1.5));
  insertNotif.run(userIds['zaki.khan'], userIds['maria.gomez'], 'follow', null, null, hoursAgo(1));
  insertNotif.run(userIds['zaki.khan'], userIds['daniel.lewis'], 'like', postIds[2], null, hoursAgo(3));
  insertNotif.run(userIds['zaki.khan'], userIds['aylin.demir'], 'comment', postIds[2], 'Love this! 💜', hoursAgo(3));
  insertNotif.run(userIds['zaki.khan'], userIds['john.doe'], 'follow', null, null, hoursAgo(5));
  insertNotif.run(userIds['zaki.khan'], userIds['sara.ali'], 'like', postIds[0], null, hoursAgo(6));

  console.log('Seed complete. Demo login -> username: zaki.khan / password: password123 (any seeded user works, same password).');
}

module.exports = db;
