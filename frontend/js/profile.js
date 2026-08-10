// profile.js — profile header, follow system, edit profile, post grid, followers/following lists
Auth.requireLogin();
const me = Auth.getUser();

const params = new URLSearchParams(window.location.search);
const targetUsername = params.get('username') || me.username;
const isOwnProfile = targetUsername === me.username;

const screen = document.getElementById('profile-screen');
const pageTitle = document.getElementById('page-title');

let currentUser = null;
let currentTab = 'posts';

async function loadProfile() {
  try {
    const [{ user }, { posts }] = await Promise.all([
      Api.getUser(targetUsername),
      Api.getUserPosts(targetUsername)
    ]);
    currentUser = user;
    pageTitle.textContent = user.username;
    renderProfile(user, posts);
  } catch (err) {
    screen.innerHTML = `<div class="empty-state"><h3>Couldn't load this profile</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

function metaLine(user) {
  const parts = [];
  if (user.location) parts.push(`<span>${ICONS.mapPin.replace('viewBox="0 0 24 24"', 'viewBox="0 0 24 24" width="13" height="13"')} ${escapeHtml(user.location)}</span>`);
  if (user.website) {
    const href = user.website.startsWith('http') ? user.website : `https://${user.website}`;
    parts.push(`<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${ICONS.link.replace('viewBox="0 0 24 24"', 'viewBox="0 0 24 24" width="13" height="13"')} ${escapeHtml(user.website)}</a>`);
  }
  return parts.join(' &nbsp;·&nbsp; ');
}

function renderProfile(user, posts) {
  screen.innerHTML = `
    <div class="profile-header">
      <img class="avatar avatar-lg" src="${avatarSrc(user)}" alt="${escapeHtml(user.full_name)}" style="margin:0 auto;">
      <div class="username-handle">@${escapeHtml(user.username)}</div>
      <div class="full-name">${escapeHtml(user.full_name)}</div>
      ${user.bio ? `<div class="bio">${escapeHtml(user.bio)}</div>` : ''}
      ${(user.location || user.website) ? `<div class="profile-meta">${metaLine(user)}</div>` : ''}
    </div>

    <div class="profile-stats">
      <div class="stat"><span class="num">${user.posts_count}</span><span class="lbl">Posts</span></div>
      <button class="stat" id="stat-followers"><span class="num">${user.followers_count}</span><span class="lbl">Followers</span></button>
      <button class="stat" id="stat-following"><span class="num">${user.following_count}</span><span class="lbl">Following</span></button>
    </div>

    <div class="profile-actions">
      ${isOwnProfile ? `
        <button class="btn btn-outline btn-block" id="edit-profile-btn">Edit Profile</button>
        <button class="btn btn-outline" id="logout-btn" title="Log out">${ICONS.logout}</button>
      ` : `
        <button class="btn ${user.is_following ? 'btn-outline' : 'btn-primary'} btn-block" id="follow-btn">${user.is_following ? 'Following' : 'Follow'}</button>
        <button class="btn btn-outline" id="message-btn">Message</button>
      `}
    </div>

    <div class="tab-row">
      <button class="tab-btn active" data-tab="posts">${ICONS.grid}</button>
      <button class="tab-btn" data-tab="tagged">${ICONS.image}</button>
      <button class="tab-btn" data-tab="saved">${ICONS.bookmark}</button>
    </div>

    <div id="grid-area"></div>
  `;

  renderGrid(posts);
  wireActions(user);
}

function renderGrid(posts) {
  const gridArea = document.getElementById('grid-area');
  if (currentTab !== 'posts') {
    gridArea.innerHTML = `<div class="empty-state"><div class="e-icon">${currentTab === 'tagged' ? '🏷️' : '🔖'}</div><h3>Nothing here yet</h3><p>${currentTab === 'tagged' ? 'Posts this person is tagged in will show up here.' : 'Saved posts will show up here.'}</p></div>`;
    return;
  }
  if (posts.length === 0) {
    gridArea.innerHTML = `<div class="empty-state"><div class="e-icon">📸</div><h3>No posts yet</h3><p>${isOwnProfile ? "Share your first photo to get started." : "This user hasn't posted anything yet."}</p></div>`;
    return;
  }
  gridArea.innerHTML = `<div class="post-grid">${posts.map(p => `
    <a href="post.html?id=${p.id}">
      ${p.image_url
        ? `<img src="${escapeHtml(p.image_url)}" loading="lazy" alt="">`
        : `<div class="grid-empty" style="background:var(--primary-light); padding:10px;"><span style="font-size:12px; color:var(--primary-dark); text-align:center;">${escapeHtml((p.caption || '').slice(0, 60))}</span></div>`}
    </a>`).join('')}</div>`;
}

function wireActions(user) {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTab = btn.dataset.tab;
      const { posts } = await Api.getUserPosts(targetUsername);
      renderGrid(posts);
    });
  });

  document.getElementById('stat-followers').addEventListener('click', () => openListModal('followers'));
  document.getElementById('stat-following').addEventListener('click', () => openListModal('following'));

  if (isOwnProfile) {
    document.getElementById('edit-profile-btn').addEventListener('click', openEditModal);
    document.getElementById('logout-btn').addEventListener('click', () => {
      if (confirm('Log out of Mini Social?')) Auth.logout();
    });
  } else {
    const followBtn = document.getElementById('follow-btn');
    followBtn.addEventListener('click', async () => {
      followBtn.disabled = true;
      try {
        const { user: updated } = user.is_following ? await Api.unfollow(targetUsername) : await Api.follow(targetUsername);
        currentUser = updated;
        user.is_following = updated.is_following;
        user.followers_count = updated.followers_count;
        followBtn.textContent = updated.is_following ? 'Following' : 'Follow';
        followBtn.classList.toggle('btn-primary', !updated.is_following);
        followBtn.classList.toggle('btn-outline', updated.is_following);
        document.querySelector('#stat-followers .num').textContent = updated.followers_count;
      } catch (err) { showToast(err.message); }
      followBtn.disabled = false;
    });
    document.getElementById('message-btn').addEventListener('click', () => showToast('Messaging is coming soon'));
  }
}

// ---------- edit profile modal ----------
const editOverlay = document.getElementById('edit-overlay');
function openEditModal() {
  document.getElementById('edit-full-name').value = currentUser.full_name || '';
  document.getElementById('edit-bio').value = currentUser.bio || '';
  document.getElementById('edit-avatar').value = currentUser.avatar_url || '';
  document.getElementById('edit-location').value = currentUser.location || '';
  document.getElementById('edit-website').value = currentUser.website || '';
  editOverlay.classList.add('show');
}
document.getElementById('edit-cancel').addEventListener('click', () => editOverlay.classList.remove('show'));
editOverlay.addEventListener('click', (e) => { if (e.target === editOverlay) editOverlay.classList.remove('show'); });

document.getElementById('edit-save').addEventListener('click', async () => {
  const btn = document.getElementById('edit-save');
  btn.disabled = true;
  btn.textContent = 'Saving…';
  try {
    const payload = {
      full_name: document.getElementById('edit-full-name').value.trim(),
      bio: document.getElementById('edit-bio').value.trim(),
      avatar_url: document.getElementById('edit-avatar').value.trim(),
      location: document.getElementById('edit-location').value.trim(),
      website: document.getElementById('edit-website').value.trim()
    };
    const { user } = await Api.updateProfile(payload);
    Auth.updateUser({ ...me, ...user });
    editOverlay.classList.remove('show');
    showToast('Profile updated');
    loadProfile();
  } catch (err) {
    showToast(err.message);
  }
  btn.disabled = false;
  btn.textContent = 'Save';
});

// ---------- followers / following modal ----------
const listOverlay = document.getElementById('list-overlay');
const listTitle = document.getElementById('list-title');
const listBody = document.getElementById('list-body');

async function openListModal(kind) {
  listTitle.textContent = kind === 'followers' ? 'Followers' : 'Following';
  listBody.innerHTML = `<div class="center-loading"><div class="spinner dark"></div></div>`;
  listOverlay.classList.add('show');
  try {
    const { users } = kind === 'followers' ? await Api.getFollowers(targetUsername) : await Api.getFollowing(targetUsername);
    if (users.length === 0) {
      listBody.innerHTML = `<div class="empty-state"><p>No one here yet.</p></div>`;
      return;
    }
    listBody.innerHTML = users.map(u => `
      <div class="list-row" style="padding-left:0; padding-right:0;">
        <a href="profile.html?username=${encodeURIComponent(u.username)}" style="display:flex; align-items:center; gap:12px; flex:1; min-width:0;">
          <img class="avatar avatar-sm" src="${avatarSrc(u)}" alt="">
          <div class="info">
            <div class="name">${escapeHtml(u.full_name)}</div>
            <div class="sub">@${escapeHtml(u.username)}</div>
          </div>
        </a>
        ${u.username !== me.username ? `<button class="btn btn-sm ${u.is_following ? 'btn-outline' : 'btn-secondary'} follow-row-btn" data-username="${escapeHtml(u.username)}">${u.is_following ? 'Following' : 'Follow'}</button>` : ''}
      </div>
    `).join('');
  } catch (err) {
    listBody.innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
  }
}

listBody.addEventListener('click', async (e) => {
  const btn = e.target.closest('.follow-row-btn');
  if (!btn) return;
  e.preventDefault();
  const username = btn.dataset.username;
  const wasFollowing = btn.textContent.trim() === 'Following';
  btn.disabled = true;
  try {
    const { user: updated } = wasFollowing ? await Api.unfollow(username) : await Api.follow(username);
    btn.textContent = updated.is_following ? 'Following' : 'Follow';
    btn.classList.toggle('btn-outline', updated.is_following);
    btn.classList.toggle('btn-secondary', !updated.is_following);
  } catch (err) { showToast(err.message); }
  btn.disabled = false;
});

listOverlay.addEventListener('click', (e) => { if (e.target === listOverlay) listOverlay.classList.remove('show'); });

document.getElementById('menu-btn').addEventListener('click', () => {
  if (isOwnProfile) {
    if (confirm('Log out of Mini Social?')) Auth.logout();
  } else {
    showToast('Nothing here yet');
  }
});

loadProfile();
