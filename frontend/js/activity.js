// activity.js — notification feed with All/Likes/Comments/Follows filters
Auth.requireLogin();

const listEl = document.getElementById('activity-list');
let allNotifications = [];
let currentFilter = 'all';

const BADGE_ICON = {
  like: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-10-9.3C.4 7.7 2.3 4 6 4c2.2 0 3.8 1.3 6 3.5C14.2 5.3 15.8 4 18 4c3.7 0 5.6 3.7 4 7.2-2.5 4.7-10 9.3-10 9.3Z"/></svg>`,
  comment: `<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.8 8.4 9 9 0 0 1-3.6-.7L3 21l1.8-5.4A8.4 8.4 0 1 1 21 11.5Z"/></svg>`,
  follow: `<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="4"/><path d="M2 21c1.4-3.8 4.6-6 7-6s5.6 2.2 7 6"/><path d="M19 8v6M22 11h-6"/></svg>`
};

function actionText(n) {
  if (n.type === 'like') return 'liked your post.';
  if (n.type === 'comment') return `commented: "${escapeHtml(n.comment_text || '').slice(0, 60)}"`;
  if (n.type === 'follow') return 'started following you.';
  return '';
}

function rowHtml(n) {
  const clickable = n.post ? `href="post.html?id=${n.post.id}"` : (n.type === 'follow' ? `href="profile.html?username=${encodeURIComponent(n.actor.username)}"` : '');
  const tag = clickable ? 'a' : 'div';
  return `
    <${tag} class="activity-row ${n.is_read ? '' : 'unread'}" ${clickable}>
      <div class="activity-icon-badge">
        <img class="avatar avatar-sm" src="${avatarSrc(n.actor)}" alt="">
        <span class="badge-icon ${n.type}">${BADGE_ICON[n.type]}</span>
      </div>
      <div class="a-text">
        <span class="a-name">${escapeHtml(n.actor.full_name)}</span> ${actionText(n)}
        <span class="a-time">${timeAgo(n.created_at)}</span>
      </div>
      ${n.post && n.post.image_url ? `<img class="a-thumb" src="${escapeHtml(n.post.image_url)}" alt="">` : (n.type === 'follow' ? `<button class="btn btn-sm btn-secondary follow-back-btn" data-username="${escapeHtml(n.actor.username)}">Follow</button>` : '')}
    </${tag}>`;
}

function render() {
  const filtered = currentFilter === 'all' ? allNotifications : allNotifications.filter(n => n.type === currentFilter);
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="empty-state"><div class="e-icon">🔔</div><h3>Nothing here yet</h3><p>When people interact with you, it'll show up here.</p></div>`;
    return;
  }
  listEl.innerHTML = filtered.map(rowHtml).join('');
}

async function load() {
  try {
    const { notifications } = await Api.getNotifications();
    allNotifications = notifications;
    render();
    Api.markAllRead().catch(() => {});
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
  }
}

document.querySelectorAll('.activity-tabs button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.activity-tabs button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    render();
  });
});

document.getElementById('mark-read-btn').addEventListener('click', async () => {
  try {
    await Api.markAllRead();
    allNotifications.forEach(n => n.is_read = true);
    render();
    showToast('All caught up');
  } catch (err) { showToast(err.message); }
});

listEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('.follow-back-btn');
  if (!btn) return;
  e.preventDefault();
  btn.disabled = true;
  try {
    await Api.follow(btn.dataset.username);
    btn.textContent = 'Following';
  } catch (err) { showToast(err.message); }
  btn.disabled = false;
});

load();
