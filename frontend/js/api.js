// api.js — thin fetch wrapper for the backend REST API + auth/session helpers

const API_BASE = '/api';
const TOKEN_KEY = 'ms_token';
const USER_KEY = 'ms_user';

const Auth = {
  getToken() { return localStorage.getItem(TOKEN_KEY); },
  getUser() {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  updateUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  isLoggedIn() { return !!this.getToken(); },
  requireLogin() {
    if (!this.isLoggedIn()) {
      window.location.href = 'index.html';
      return false;
    }
    return true;
  },
  logout() {
    this.clear();
    window.location.href = 'index.html';
  }
};

async function apiRequest(method, endpoint, { body, isForm } = {}) {
  const headers = {};
  const token = Auth.getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined
  });

  let data = null;
  try { data = await res.json(); } catch (e) { /* no body */ }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
}

const Api = {
  // auth
  register: (payload) => apiRequest('POST', '/auth/register', { body: payload }),
  login: (payload) => apiRequest('POST', '/auth/login', { body: payload }),
  me: () => apiRequest('GET', '/auth/me'),

  // users
  getUser: (username) => apiRequest('GET', `/users/${encodeURIComponent(username)}`),
  getUserPosts: (username) => apiRequest('GET', `/users/${encodeURIComponent(username)}/posts`),
  getFollowers: (username) => apiRequest('GET', `/users/${encodeURIComponent(username)}/followers`),
  getFollowing: (username) => apiRequest('GET', `/users/${encodeURIComponent(username)}/following`),
  follow: (username) => apiRequest('POST', `/users/${encodeURIComponent(username)}/follow`),
  unfollow: (username) => apiRequest('DELETE', `/users/${encodeURIComponent(username)}/follow`),
  updateProfile: (payload) => apiRequest('PUT', '/users/me', { body: payload }),
  searchUsers: (q) => apiRequest('GET', `/users/search?q=${encodeURIComponent(q)}`),
  suggestions: () => apiRequest('GET', '/users/suggestions'),

  // posts
  getFeed: (scope = 'following') => apiRequest('GET', `/posts?scope=${scope}`),
  getPost: (id) => apiRequest('GET', `/posts/${id}`),
  createPost: (formData) => apiRequest('POST', '/posts', { body: formData, isForm: true }),
  deletePost: (id) => apiRequest('DELETE', `/posts/${id}`),
  like: (id) => apiRequest('POST', `/posts/${id}/like`),
  unlike: (id) => apiRequest('DELETE', `/posts/${id}/like`),
  getLikers: (id) => apiRequest('GET', `/posts/${id}/likes`),
  getComments: (id) => apiRequest('GET', `/posts/${id}/comments`),
  addComment: (id, content) => apiRequest('POST', `/posts/${id}/comments`, { body: { content } }),
  deleteComment: (postId, commentId) => apiRequest('DELETE', `/posts/${postId}/comments/${commentId}`),

  // notifications
  getNotifications: () => apiRequest('GET', '/notifications'),
  markAllRead: () => apiRequest('POST', '/notifications/read-all'),
  unreadCount: () => apiRequest('GET', '/notifications/unread-count')
};

// ---------- small shared helpers ----------

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function timeAgo(isoString) {
  const then = new Date(isoString.includes('Z') || isoString.includes('T') ? isoString : isoString + 'Z');
  const diffMs = Date.now() - then.getTime();
  const sec = Math.max(1, Math.floor(diffMs / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  const wk = Math.floor(day / 7);
  if (wk < 5) return `${wk}w ago`;
  return then.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function initials(name) {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join('');
}

function avatarSrc(user) {
  if (user && user.avatar_url) return escapeHtml(user.avatar_url);
  const seed = encodeURIComponent((user && (user.username || user.full_name)) || 'user');
  return `https://api.dicebear.com/7.x/initials/svg?seed=${seed}&backgroundColor=6C5CE7&textColor=ffffff`;
}

let toastTimer = null;
function showToast(message) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
