/**
 * PulseLoop Shared Navigation Renderer
 * Renders desktop sidebar, mobile top bar, and mobile bottom navigation.
 */
const PulseNav = (() => {
  const ICONS = {
    logo: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10"/><path d="M12 6a6 6 0 1 0 6 6"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M22 2 14.5 9.5"/></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9.5 9-7 9 7V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/></svg>`,
    plusPlain: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
    logout: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  };

  function updateBadge(count) {
    const safeCount = Math.max(0, Number(count) || 0);
    const label = safeCount > 99 ? '99+' : String(safeCount);
    document.querySelectorAll('[data-notif-badge]').forEach((el) => {
      el.textContent = label;
      el.classList.toggle('hidden', safeCount === 0);
    });
  }

  function render({ active = 'feed', user }) {
    const shell = document.querySelector('.app-shell');
    if (!shell) return;

    const unread = user?.unreadNotificationsCount || 0;
    const badgeClass = unread > 0 ? '' : 'hidden';
    const badgeLabel = unread > 99 ? '99+' : String(unread);

    // Mobile topbar
    const topbar = document.createElement('header');
    topbar.className = 'mobile-topbar';
    topbar.innerHTML = `
      <a href="/" class="brand">
        <span class="brand-mark">${ICONS.logo}</span>
        <span>Pulse<span class="brand-text-gradient">Loop</span></span>
      </a>
      <div style="display:flex;align-items:center;gap:4px;">
        <a href="/search" class="icon-btn" aria-label="Search">${ICONS.search}</a>
        <a href="/notifications" class="icon-btn" style="position:relative;" aria-label="Notifications">
          ${ICONS.bell}
          <span data-notif-badge class="bottomnav-badge ${badgeClass}">${badgeLabel}</span>
        </a>
        <button id="mobile-logout-btn" class="icon-btn" title="Log out" aria-label="Log out">${ICONS.logout}</button>
      </div>
    `;

    // Desktop sidebar
    const sidebar = document.createElement('aside');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <a href="/" class="brand">
          <span class="brand-mark">${ICONS.logo}</span>
          <span class="brand-label">Pulse<span class="brand-text-gradient">Loop</span></span>
        </a>
      </div>

      <nav class="sidebar-nav" aria-label="Primary">
        <a href="/" class="nav-link ${active === 'feed' ? 'active' : ''}">
          ${ICONS.home}
          <span class="nav-label">Home Feed</span>
        </a>
        <a href="/search" class="nav-link ${active === 'search' ? 'active' : ''}">
          ${ICONS.search}
          <span class="nav-label">Search Users</span>
        </a>
        <a href="/notifications" class="nav-link ${active === 'notifications' ? 'active' : ''}">
          ${ICONS.bell}
          <span class="nav-label">Notifications</span>
          <span data-notif-badge class="nav-badge ${badgeClass}">${badgeLabel}</span>
        </a>
        <a href="/profile" class="nav-link ${active === 'profile' ? 'active' : ''}">
          ${ICONS.user}
          <span class="nav-label">My Profile</span>
        </a>

        <a href="/create" class="btn btn-primary btn-lg sidebar-create-btn">
          ${ICONS.plusPlain}
          <span class="btn-label">Create Post</span>
        </a>
      </nav>

      <div class="sidebar-footer">
        <a href="/profile" class="sidebar-user">
          ${PulseAPI.renderAvatar(user, 'avatar-sm')}
          <div class="sidebar-user-meta">
            <div class="sidebar-user-name">${PulseAPI.escapeHtml(user.fullName)}</div>
            <div class="sidebar-user-handle">@${PulseAPI.escapeHtml(user.username)}</div>
          </div>
        </a>
        <button id="sidebar-logout-btn" class="btn btn-ghost btn-block sidebar-logout-btn" style="justify-content:flex-start;padding-left:14px;">
          ${ICONS.logout}
          <span>Log out</span>
        </button>
      </div>
    `;

    // Mobile bottomnav
    const bottomnav = document.createElement('nav');
    bottomnav.className = 'mobile-bottomnav';
    bottomnav.setAttribute('aria-label', 'Mobile navigation');
    bottomnav.innerHTML = `
      <a href="/" class="bottomnav-item ${active === 'feed' ? 'active' : ''}" aria-label="Home">${ICONS.home}</a>
      <a href="/search" class="bottomnav-item ${active === 'search' ? 'active' : ''}" aria-label="Search">${ICONS.search}</a>
      <a href="/create" class="bottomnav-item create-fab" aria-label="Create post">${ICONS.plusPlain}</a>
      <a href="/notifications" class="bottomnav-item ${active === 'notifications' ? 'active' : ''}" aria-label="Notifications">
        ${ICONS.bell}
        <span data-notif-badge class="bottomnav-badge ${badgeClass}">${badgeLabel}</span>
      </a>
      <a href="/profile" class="bottomnav-item ${active === 'profile' ? 'active' : ''}" aria-label="Profile">${ICONS.user}</a>
    `;

    shell.parentNode.insertBefore(topbar, shell);
    shell.insertBefore(sidebar, shell.firstChild);
    document.body.appendChild(bottomnav);

    document.getElementById('sidebar-logout-btn')?.addEventListener('click', () => PulseAPI.logout());
    document.getElementById('mobile-logout-btn')?.addEventListener('click', () => PulseAPI.logout());

    // Fetch fresh unread count just in case
    refreshUnreadCount();
    PulseSocket.connect();
  }

  async function refreshUnreadCount() {
    try {
      const res = await PulseAPI.request('/api/notifications/unread-count', { skipAuthRedirect: true });
      updateBadge(res.unreadCount);
    } catch (_err) {}
  }

  return { render, updateBadge, refreshUnreadCount };
})();

window.PulseNav = PulseNav;
