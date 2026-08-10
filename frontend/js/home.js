// home.js — feed rendering + like/comment interactions
Auth.requireLogin();
const me = Auth.getUser();

const feedEl = document.getElementById('feed');
const storiesEl = document.getElementById('stories-row');

function postCardHtml(post) {
  const liked = post.liked_by_viewer;
  const heartIcon = liked
    ? `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M12 20.5s-7.5-4.6-10-9.3C.4 7.7 2.3 4 6 4c2.2 0 3.8 1.3 6 3.5C14.2 5.3 15.8 4 18 4c3.7 0 5.6 3.7 4 7.2-2.5 4.7-10 9.3-10 9.3Z"/></svg>`
    : ICONS.heart;

  return `
  <article class="post" data-post-id="${post.id}">
    <div class="post-header">
      <a href="profile.html?username=${encodeURIComponent(post.author.username)}">
        <img class="avatar avatar-sm" src="${avatarSrc(post.author)}" alt="${escapeHtml(post.author.full_name)}">
      </a>
      <div class="who">
        <a href="profile.html?username=${encodeURIComponent(post.author.username)}"><div class="name">${escapeHtml(post.author.full_name)}</div></a>
        <div class="time">${timeAgo(post.created_at)}</div>
      </div>
      ${post.author.username === me.username ? `
        <button class="icon-btn delete-post-btn" title="Delete post">${ICONS.trash}</button>
      ` : `<button class="icon-btn">${ICONS.moreHoriz}</button>`}
    </div>

    ${post.image_url ? `<img class="post-image" src="${escapeHtml(post.image_url)}" alt="" loading="lazy">` : ''}

    <div class="post-actions">
      <button class="action-btn like-btn ${liked ? 'liked' : ''}">
        ${heartIcon}<span class="like-count-label">${post.like_count}</span>
      </button>
      <button class="action-btn comment-toggle-btn">${ICONS.comment}<span>${post.comment_count}</span></button>
      <button class="action-btn share-btn">${ICONS.share}</button>
      <div class="spacer"></div>
      <button class="action-btn save-btn">${ICONS.bookmark}</button>
    </div>

    ${post.caption ? `<div class="post-caption"><span class="cap-name">${escapeHtml(post.author.full_name)}</span>${escapeHtml(post.caption)}</div>` : ''}

    <div class="post-comments-preview" data-role="comments-preview"></div>

    <div class="hidden comment-composer" data-role="composer" style="padding:0 16px 14px; display:flex; gap:8px; align-items:center;">
      <img class="avatar avatar-xs" src="${avatarSrc(me)}" alt="">
      <input type="text" placeholder="Add a comment…" class="comment-input" style="flex:1;border:1.5px solid var(--border);border-radius:var(--r-full);padding:8px 14px;font-size:13px;font-family:inherit;">
      <button class="btn btn-sm btn-secondary comment-send-btn">Post</button>
    </div>
  </article>`;
}

async function loadFeed() {
  feedEl.innerHTML = `<div class="center-loading"><div class="spinner dark"></div></div>`;
  try {
    const { posts } = await Api.getFeed('following');
    if (posts.length === 0) {
      feedEl.innerHTML = `
        <div class="empty-state">
          <div class="e-icon">📭</div>
          <h3>No posts yet</h3>
          <p>Follow people or create your first post to see it here.</p>
        </div>`;
      return;
    }
    feedEl.innerHTML = posts.map(postCardHtml).join('');
    posts.forEach(p => loadCommentPreview(p.id));
  } catch (err) {
    feedEl.innerHTML = `<div class="empty-state"><h3>Couldn't load your feed</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

async function loadCommentPreview(postId) {
  const card = feedEl.querySelector(`.post[data-post-id="${postId}"]`);
  if (!card) return;
  const previewEl = card.querySelector('[data-role="comments-preview"]');
  try {
    const { comments } = await Api.getComments(postId);
    if (comments.length === 0) { previewEl.innerHTML = ''; return; }
    const last = comments[comments.length - 1];
    const link = comments.length > 1 ? `<div class="view-comments-link" data-role="view-all">View all ${comments.length} comments</div>` : '';
    previewEl.innerHTML = `
      ${link}
      <div class="comment-line"><span class="c-name">${escapeHtml(last.author.full_name)}</span>${escapeHtml(last.content)}</div>
    `;
  } catch (err) { /* silently ignore */ }
}

async function loadStories() {
  try {
    const { users } = await Api.getFollowing(me.username);
    const list = users.slice(0, 8);
    storiesEl.innerHTML = `
      <div class="story">
        <div class="story-add-wrap avatar-ring">
          <img class="avatar avatar-md" src="${avatarSrc(me)}" alt="You">
          <span class="story-add-badge">+</span>
        </div>
        <span class="story-name">Your story</span>
      </div>
      ${list.map(u => `
        <a class="story" href="profile.html?username=${encodeURIComponent(u.username)}">
          <div class="avatar-ring"><img class="avatar avatar-md" src="${avatarSrc(u)}" alt="${escapeHtml(u.full_name)}"></div>
          <span class="story-name">${escapeHtml(u.full_name.split(' ')[0])}</span>
        </a>
      `).join('')}
    `;
  } catch (err) { /* keep silent, stories are decorative */ }
}

async function loadBellBadge() {
  try {
    const { count } = await Api.unreadCount();
    if (count > 0) {
      const bell = document.getElementById('bell-link');
      const dot = document.createElement('span');
      dot.className = 'badge-dot';
      dot.textContent = count > 9 ? '9+' : String(count);
      bell.appendChild(dot);
    }
  } catch (err) {}
}

// ---------- event delegation for likes / comments / delete ----------
feedEl.addEventListener('click', async (e) => {
  const card = e.target.closest('.post');
  if (!card) return;
  const postId = card.dataset.postId;

  if (e.target.closest('.like-btn')) {
    const btn = card.querySelector('.like-btn');
    const wasLiked = btn.classList.contains('liked');
    try {
      const { post } = wasLiked ? await Api.unlike(postId) : await Api.like(postId);
      btn.classList.toggle('liked', post.liked_by_viewer);
      btn.querySelector('.like-count-label').textContent = post.like_count;
      btn.innerHTML = (post.liked_by_viewer
        ? `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M12 20.5s-7.5-4.6-10-9.3C.4 7.7 2.3 4 6 4c2.2 0 3.8 1.3 6 3.5C14.2 5.3 15.8 4 18 4c3.7 0 5.6 3.7 4 7.2-2.5 4.7-10 9.3-10 9.3Z"/></svg>`
        : ICONS.heart) + `<span class="like-count-label">${post.like_count}</span>`;
    } catch (err) { showToast(err.message); }
    return;
  }

  if (e.target.closest('.comment-toggle-btn') || e.target.closest('[data-role="view-all"]')) {
    const composer = card.querySelector('[data-role="composer"]');
    composer.classList.remove('hidden');
    composer.querySelector('.comment-input').focus();
    return;
  }

  if (e.target.closest('.comment-send-btn')) {
    const input = card.querySelector('.comment-input');
    const content = input.value.trim();
    if (!content) return;
    try {
      await Api.addComment(postId, content);
      input.value = '';
      loadCommentPreview(postId);
      const countLabel = card.querySelector('.comment-toggle-btn span');
      countLabel.textContent = String(Number(countLabel.textContent) + 1);
    } catch (err) { showToast(err.message); }
    return;
  }

  if (e.target.closest('.share-btn')) {
    showToast('Link copied to clipboard');
    return;
  }

  if (e.target.closest('.save-btn')) {
    e.target.closest('.save-btn').classList.toggle('saved');
    showToast('Saved to your bookmarks');
    return;
  }

  if (e.target.closest('.delete-post-btn')) {
    if (!confirm('Delete this post? This can\'t be undone.')) return;
    try {
      await Api.deletePost(postId);
      card.remove();
      showToast('Post deleted');
    } catch (err) { showToast(err.message); }
    return;
  }
});

feedEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.classList.contains('comment-input')) {
    e.target.closest('.post').querySelector('.comment-send-btn').click();
  }
});

loadFeed();
loadStories();
loadBellBadge();
