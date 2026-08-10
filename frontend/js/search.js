// search.js — default explore view (trending / suggestions / popular posts) + live user search
Auth.requireLogin();
const me = Auth.getUser();

const searchInput = document.getElementById('search-input');
const defaultView = document.getElementById('default-view');
const resultsView = document.getElementById('results-view');
const trendingChips = document.getElementById('trending-chips');
const suggestionsRow = document.getElementById('suggestions-row');
const popularPosts = document.getElementById('popular-posts');

const TRENDING = ['#travel', '#photography', '#nature', '#food', '#art', '#tech', '#fitness'];

function personCardHtml(u) {
  return `
    <div class="person-card" data-username="${escapeHtml(u.username)}">
      <button class="dismiss" data-dismiss="${escapeHtml(u.username)}">✕</button>
      <a href="profile.html?username=${encodeURIComponent(u.username)}">
        <img class="avatar avatar-sm" src="${avatarSrc(u)}" alt="">
        <div class="p-name">${escapeHtml(u.full_name)}</div>
        <div class="p-handle">@${escapeHtml(u.username)}</div>
      </a>
      <button class="btn btn-sm btn-primary btn-block follow-btn" data-username="${escapeHtml(u.username)}">Follow</button>
    </div>`;
}

async function loadDefaultView() {
  trendingChips.innerHTML = TRENDING.map(t => `<span class="chip">${t}</span>`).join('');

  try {
    const { users } = await Api.suggestions();
    suggestionsRow.innerHTML = users.length
      ? users.map(personCardHtml).join('')
      : `<p style="color:var(--text-tertiary); font-size:13px; padding:0 4px;">No new suggestions right now.</p>`;
  } catch (err) { suggestionsRow.innerHTML = ''; }

  try {
    const { posts } = await Api.getFeed('explore');
    popularPosts.innerHTML = `<div class="list-card">${posts.slice(0, 6).map(p => `
      <a class="list-row" href="post.html?id=${p.id}">
        <img class="avatar avatar-sm" src="${avatarSrc(p.author)}" alt="">
        <div class="info">
          <div class="name">${escapeHtml(p.author.full_name)}</div>
          <div class="sub">${p.caption ? escapeHtml(p.caption.slice(0, 40)) : 'Shared a photo'}</div>
        </div>
        ${p.image_url ? `<img src="${escapeHtml(p.image_url)}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;" alt="">` : ''}
      </a>`).join('')}</div>`;
  } catch (err) { popularPosts.innerHTML = ''; }
}

suggestionsRow.addEventListener('click', async (e) => {
  const dismiss = e.target.closest('[data-dismiss]');
  if (dismiss) {
    e.preventDefault();
    dismiss.closest('.person-card').remove();
    return;
  }
  const followBtn = e.target.closest('.follow-btn');
  if (followBtn) {
    e.preventDefault();
    followBtn.disabled = true;
    try {
      await Api.follow(followBtn.dataset.username);
      followBtn.textContent = 'Following';
      followBtn.classList.replace('btn-primary', 'btn-outline');
    } catch (err) { showToast(err.message); }
    followBtn.disabled = false;
  }
});

trendingChips.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (chip) { searchInput.value = chip.textContent.replace('#', ''); runSearch(); }
});

// ---------- live search ----------
let debounceTimer = null;
searchInput.addEventListener('input', () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(runSearch, 300);
});

async function runSearch() {
  const q = searchInput.value.trim();
  if (!q) {
    defaultView.classList.remove('hidden');
    resultsView.classList.add('hidden');
    return;
  }
  defaultView.classList.add('hidden');
  resultsView.classList.remove('hidden');
  resultsView.innerHTML = `<div class="center-loading"><div class="spinner dark"></div></div>`;

  try {
    const { users } = await Api.searchUsers(q);
    if (users.length === 0) {
      resultsView.innerHTML = `<div class="empty-state"><div class="e-icon">🔍</div><h3>No results for "${escapeHtml(q)}"</h3><p>Try a different name or username.</p></div>`;
      return;
    }
    resultsView.innerHTML = `<div class="list-card" style="margin-top:8px;">${users.map(u => `
      <div class="list-row">
        <a href="profile.html?username=${encodeURIComponent(u.username)}" style="display:flex; align-items:center; gap:12px; flex:1; min-width:0;">
          <img class="avatar avatar-sm" src="${avatarSrc(u)}" alt="">
          <div class="info"><div class="name">${escapeHtml(u.full_name)}</div><div class="sub">@${escapeHtml(u.username)} · ${u.followers_count} followers</div></div>
        </a>
        ${u.username !== me.username ? `<button class="btn btn-sm ${u.is_following ? 'btn-outline' : 'btn-secondary'} follow-row-btn" data-username="${escapeHtml(u.username)}">${u.is_following ? 'Following' : 'Follow'}</button>` : ''}
      </div>`).join('')}</div>`;
  } catch (err) {
    resultsView.innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
  }
}

resultsView.addEventListener('click', async (e) => {
  const btn = e.target.closest('.follow-row-btn');
  if (!btn) return;
  e.preventDefault();
  const wasFollowing = btn.textContent.trim() === 'Following';
  btn.disabled = true;
  try {
    const { user } = wasFollowing ? await Api.unfollow(btn.dataset.username) : await Api.follow(btn.dataset.username);
    btn.textContent = user.is_following ? 'Following' : 'Follow';
    btn.classList.toggle('btn-outline', user.is_following);
    btn.classList.toggle('btn-secondary', !user.is_following);
  } catch (err) { showToast(err.message); }
  btn.disabled = false;
});

loadDefaultView();
