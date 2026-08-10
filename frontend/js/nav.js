// nav.js — renders the bottom nav bar and wires up the notification badge

function renderBottomNav(active) {
  const user = Auth.getUser();
  const profileHref = user ? `profile.html?username=${encodeURIComponent(user.username)}` : 'index.html';

  const items = [
    { key: 'home', label: 'Home', href: 'home.html', icon: ICONS.home },
    { key: 'search', label: 'Search', href: 'search.html', icon: ICONS.search },
    { key: 'create', label: 'Create', href: 'create-post.html', icon: ICONS.plus, isCreate: true },
    { key: 'activity', label: 'Activity', href: 'activity.html', icon: ICONS.bell },
    { key: 'profile', label: 'Profile', href: profileHref, icon: ICONS.user }
  ];

  const html = items.map(item => {
    const isActive = item.key === active;
    if (item.isCreate) {
      return `
        <a class="nav-item create ${isActive ? 'active' : ''}" href="${item.href}">
          <span class="nav-icon-circle">${item.icon}</span>
        </a>`;
    }
    return `
      <a class="nav-item ${isActive ? 'active' : ''}" href="${item.href}" ${item.key === 'activity' ? 'id="nav-activity"' : ''}>
        ${item.icon}
        <span>${item.label}</span>
      </a>`;
  }).join('');

  const nav = document.createElement('nav');
  nav.className = 'bottom-nav';
  nav.innerHTML = html;
  document.body.querySelector('.app-shell').appendChild(nav);

  // notification badge
  if (Auth.isLoggedIn()) {
    Api.unreadCount().then(({ count }) => {
      if (count > 0) {
        const navActivity = document.getElementById('nav-activity');
        if (navActivity) {
          const dot = document.createElement('span');
          dot.className = 'badge-dot';
          dot.style.position = 'absolute';
          dot.textContent = count > 9 ? '9+' : String(count);
          navActivity.style.position = 'relative';
          navActivity.appendChild(dot);
        }
      }
    }).catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const shell = document.querySelector('.app-shell');
  const active = shell ? shell.dataset.nav : null;
  if (active) renderBottomNav(active);
});
