// utils/serialize.js — shape DB rows into safe API responses
const db = require('../db');

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    full_name: user.full_name,
    bio: user.bio,
    avatar_url: user.avatar_url,
    location: user.location,
    website: user.website,
    created_at: user.created_at
  };
}

// Attaches follower/following/post counts and, if viewerId given, whether the viewer follows this user.
function userWithStats(user, viewerId) {
  if (!user) return null;
  const followers = db.prepare('SELECT COUNT(*) c FROM follows WHERE following_id = ?').get(user.id).c;
  const following = db.prepare('SELECT COUNT(*) c FROM follows WHERE follower_id = ?').get(user.id).c;
  const posts = db.prepare('SELECT COUNT(*) c FROM posts WHERE user_id = ?').get(user.id).c;
  let is_following = false;
  if (viewerId) {
    is_following = !!db.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?').get(viewerId, user.id);
  }
  return { ...publicUser(user), followers_count: followers, following_count: following, posts_count: posts, is_following };
}

// Attaches author, like count, comment count, and viewer's like state to a post row.
function postWithStats(post, viewerId) {
  const author = db.prepare('SELECT * FROM users WHERE id = ?').get(post.user_id);
  const like_count = db.prepare('SELECT COUNT(*) c FROM likes WHERE post_id = ?').get(post.id).c;
  const comment_count = db.prepare('SELECT COUNT(*) c FROM comments WHERE post_id = ?').get(post.id).c;
  let liked_by_viewer = false;
  if (viewerId) {
    liked_by_viewer = !!db.prepare('SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?').get(post.id, viewerId);
  }
  return {
    id: post.id,
    caption: post.caption,
    image_url: post.image_url,
    created_at: post.created_at,
    author: publicUser(author),
    like_count,
    comment_count,
    liked_by_viewer
  };
}

function commentOut(comment) {
  const author = db.prepare('SELECT * FROM users WHERE id = ?').get(comment.user_id);
  return {
    id: comment.id,
    post_id: comment.post_id,
    content: comment.content,
    created_at: comment.created_at,
    author: publicUser(author)
  };
}

module.exports = { publicUser, userWithStats, postWithStats, commentOut };
