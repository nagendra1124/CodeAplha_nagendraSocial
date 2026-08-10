// create-post.js — compose and submit a new post
Auth.requireLogin();
const me = Auth.getUser();

document.getElementById('me-avatar').src = avatarSrc(me);
document.getElementById('me-name').textContent = me.full_name;

const captionEl = document.getElementById('caption');
const imageInput = document.getElementById('image-input');
const previewGrid = document.getElementById('preview-grid');
const postBtn = document.getElementById('post-btn');
const locationTag = document.getElementById('location-tag');

let selectedFile = null;

imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  if (!file) return;
  selectedFile = file;
  const reader = new FileReader();
  reader.onload = () => {
    previewGrid.innerHTML = `
      <div class="thumb">
        <img src="${reader.result}" alt="Selected photo">
        <button type="button" id="remove-image">✕</button>
      </div>`;
    document.getElementById('remove-image').addEventListener('click', () => {
      selectedFile = null;
      imageInput.value = '';
      previewGrid.innerHTML = '';
    });
  };
  reader.readAsDataURL(file);
});

document.getElementById('video-btn').addEventListener('click', () => showToast('Video posts are coming soon'));
document.getElementById('poll-btn').addEventListener('click', () => showToast('Polls are coming soon'));
document.getElementById('location-btn').addEventListener('click', () => {
  const value = prompt('Add a location');
  if (value) {
    locationTag.classList.remove('hidden');
    locationTag.innerHTML = `${ICONS.mapPin} <span>${escapeHtml(value)}</span> <button id="clear-loc" style="border:none;background:none;color:var(--text-tertiary);cursor:pointer;margin-left:4px;">✕</button>`;
    document.getElementById('clear-loc').addEventListener('click', () => {
      locationTag.classList.add('hidden');
      locationTag.textContent = '';
    });
  }
});

postBtn.addEventListener('click', async () => {
  const caption = captionEl.value.trim();
  if (!caption && !selectedFile) {
    showToast('Add a caption or a photo first');
    return;
  }

  postBtn.disabled = true;
  postBtn.textContent = 'Posting…';
  try {
    const formData = new FormData();
    formData.append('caption', caption);
    if (selectedFile) formData.append('image', selectedFile);
    await Api.createPost(formData);
    window.location.href = 'home.html';
  } catch (err) {
    showToast(err.message);
    postBtn.disabled = false;
    postBtn.textContent = 'Post';
  }
});
