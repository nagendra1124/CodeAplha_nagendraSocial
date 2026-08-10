// post.js — single post permalink view with full comment thread
Auth.requireLogin();
const me = Auth.getUser();
const postId = new URLSearchParams(window.location.search).get('id');
const screen = document.getElementById('post-screen');

function heartSvg(liked) {
  return liked
    ? `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M12 20.5s-7.5-4.6-10-9.3C.4 7.7 2.3 4 6 4c2.2 0 3.8 1.3 6 3.5C14.2 5.3 15.8 4 18 4c3.7 0 5.6 3.7 4 7.2-2.5 4.7-10 9.3-10 9.3Z"/></svg>`
    : ICONS.heart;
}

async function load() {
  if (!postId) {
    screen.innerHTML = `<div class="empty-state"><h3>Post not found</h3></div>`;
    return;
  }
  try {
    const [{ post }, { comments }] = await Promise.all([Api.getPost(postId), Api.getComments(postId)]);
    render(post, comments);
  } catch (err) {
    screen.innerHTML = `<div class="empty-state"><h3>Couldn't load this post</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
}

function render(post, comments) {
  screen.innerHTML = `
    <div class="post" style="margin:0 0 0; border-radius:0; box-shadow:none; border-bottom:1px solid var(--border);">
      <div class="post-header">
        <a href="profile.html?username=${encodeURIComponent(post.author.username)}">
          <img class="avatar avatar-sm" src="${avatarSrc(post.author)}" alt="">
        </a>
        <div class="who">
          <a href="profile.html?username=${encodeURIComponent(post.author.username)}"><div class="name">${escapeHtml(post.author.full_name)}</div></a>
          <div class="time">${timeAgo(post.created_at)}</div>
        </div>
        ${post.author.username === me.username ? `<button class="icon-btn" id="delete-btn">${ICONS.trash}</button>` : ''}
      </div>
      ${post.image_url ? `<img class="post-image" src="${escapeHtml(post.image_url)}" alt="">` : ''}
      <div class="post-actions">
        <button class="action-btn ${post.liked_by_viewer ? 'liked' : ''}" id="like-btn">${heartSvg(post.liked_by_viewer)}<span id="like-count">${post.like_count}</span></button>
        <button class="action-btn">${ICONS.comment}<span>${comments.length}</span></button>
        <div class="spacer"></div>
      </div>
      ${post.caption ? `<div class="post-caption"><span class="cap-name">${escapeHtml(post.author.full_name)}</span>${escapeHtml(post.caption)}</div>` : ''}
      <div style="height:14px;"></div>
    </div>

    <div id="comments-list"></div>

    <div style="position:sticky; bottom:0; background:var(--surface); border-top:1px solid var(--border); padding:12px 16px; display:flex; gap:8px; align-items:center;">
      <img class="avatar avatar-xs" src="${avatarSrc(me)}" alt="">
      <input type="text" id="comment-input" placeholder="Add a comment…" style="flex:1;border:1.5px solid var(--border);border-radius:var(--r-full);padding:9px 14px;font-size:13.5px;font-family:inherit;">
      <button class="btn btn-sm btn-primary" id="send-btn">Post</button>
    </div>
  `;

  renderComments(comments, post);

  document.getElementById('like-btn').addEventListener('click', async () => {
    const btn = document.getElementById('like-btn');
    const liked = btn.classList.contains('liked');
    try {
      const { post: updated } = liked ? await Api.unlike(postId) : await Api.like(postId);
      btn.classList.toggle('liked', updated.liked_by_viewer);
      btn.innerHTML = heartSvg(updated.liked_by_viewer) + `<span id="like-count">${updated.like_count}</span>`;
    } catch (err) { showToast(err.message); }
  });

  const deleteBtn = document.getElementById('delete-btn');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (!confirm("Delete this post? This can't be undone.")) return;
      try {
        await Api.deletePost(postId);
        window.location.href = 'profile.html?username=' + encodeURIComponent(me.username);
      } catch (err) { showToast(err.message); }
    });
  }

  document.getElementById('send-btn').addEventListener('click', sendComment);
  document.getElementById('comment-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendComment(); });
}

function renderComments(comments, post) {
  const list = document.getElementById('comments-list');
  if (comments.length === 0) {
    list.innerHTML = `<div class="empty-state"><div class="e-icon">💬</div><h3>No comments yet</h3><p>Be the first to say something.</p></div>`;
    return;
  }
  list.innerHTML = comments.map(c => `
    <div class="list-row" data-comment-id="${c.id}">
      <a href="profile.html?username=${encodeURIComponent(c.author.username)}"><img class="avatar avatar-sm" src="${avatarSrc(c.author)}" alt=""></a>
      <div class="info">
        <div class="name">${escapeHtml(c.author.full_name)} <span style="font-weight:400;color:var(--text-tertiary);font-size:12px;">${timeAgo(c.created_at)}</span></div>
        <div class="sub" style="color:var(--text); font-size:13.5px;">${escapeHtml(c.content)}</div>
      </div>
      ${(c.author.username === me.username || post.author.username === me.username) ? `<button class="icon-btn del-comment-btn" data-id="${c.id}">${ICONS.trash}</button>` : ''}
    </div>
  `).join('');

  list.querySelectorAll('.del-comment-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await Api.deleteComment(postId, btn.dataset.id);
        btn.closest('.list-row').remove();
      } catch (err) { showToast(err.message); }
    });
  });
}

async function sendComment() {
  const input = document.getElementById('comment-input');
  const content = input.value.trim();
  if (!content) return;
  try {
    await Api.addComment(postId, content);
    input.value = '';
    load();
  } catch (err) { showToast(err.message); }
}

load();
