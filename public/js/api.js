/**
 * PulseLoop API & Utility Layer
 * Handles authenticated requests, JWT storage, XSS-safe escaping, relative time, and toast UI.
 */

const PulseAPI = (() => {
  const TOKEN_KEY = 'pulseloop_token';
  const USER_KEY = 'pulseloop_user';

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_e) {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (_e) {}
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function setUser(user) {
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch (_e) {}
  }

  function clearSession() {
    setToken('');
    setUser(null);
  }

  async function request(endpoint, options = {}) {
    const token = getToken();
    const headers = new Headers(options.headers || {});

    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && typeof options.body === 'object' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
      options.body = JSON.stringify(options.body);
    }

    let response;
    try {
      response = await fetch(endpoint, { ...options, headers });
    } catch (_networkErr) {
      const err = new Error('Unable to reach the server. Please check your connection.');
      err.status = 0;
      throw err;
    }

    let data = {};
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = { success: response.ok, message: text };
    }

    if (response.status === 401 && !options.skipAuthRedirect) {
      clearSession();
      const path = window.location.pathname;
      if (path !== '/login' && path !== '/register' && !path.endsWith('login.html') && !path.endsWith('register.html')) {
        window.location.href = '/login';
      }
    }

    if (!response.ok || data.success === false) {
      const err = new Error(data.message || `Request failed (${response.status})`);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  /**
   * Ensure user is authenticated on protected pages and refresh /api/auth/me.
   */
  async function requireAuth() {
    const token = getToken();
    if (!token) {
      window.location.href = '/login';
      return null;
    }

    try {
      const res = await request('/api/auth/me');
      setUser(res.user);
      return res.user;
    } catch (_err) {
      clearSession();
      window.location.href = '/login';
      return null;
    }
  }

  /**
   * Redirect authenticated users away from login/register pages.
   */
  async function redirectIfAuthenticated() {
    const token = getToken();
    if (!token) return false;
    try {
      const res = await request('/api/auth/me', { skipAuthRedirect: true });
      setUser(res.user);
      window.location.href = '/';
      return true;
    } catch (_err) {
      clearSession();
      return false;
    }
  }

  async function logout() {
    try {
      await request('/api/auth/logout', { method: 'POST', skipAuthRedirect: true });
    } catch (_e) {}
    clearSession();
    window.location.href = '/login';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Renders safe caption HTML with highlighted #hashtags and clickable @mentions.
   */
  function formatCaptionHtml(caption) {
    const escaped = escapeHtml(caption || '');
    return escaped
      .replace(/(^|\s)(#[a-zA-Z0-9_]+)/g, '$1<span class="caption-hashtag">$2</span>')
      .replace(
        /(^|\s)@([a-zA-Z0-9._]+)/g,
        '$1<a class="caption-mention" href="/profile/$2">@$2</a>'
      );
  }

  function getInitials(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function renderAvatar(user, sizeClass = 'avatar-md') {
    const safeName = escapeHtml(user?.fullName || user?.username || 'User');
    const initials = escapeHtml(getInitials(user?.fullName || user?.username));
    if (user?.avatar) {
      const safeSrc = escapeHtml(user.avatar);
      return `<span class="avatar ${sizeClass}"><img src="${safeSrc}" alt="${safeName}" loading="lazy"></span>`;
    }
    return `<span class="avatar ${sizeClass}" aria-label="${safeName}">${initials}</span>`;
  }

  const VERIFIED_SVG = `<span class="verified-badge" title="Verified account" aria-label="Verified"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 2l2.39 1.69 2.91-.37 1.12 2.71 2.71 1.12-.37 2.91L22.45 12l-1.69 2.39.37 2.91-2.71 1.12-1.12 2.71-2.91-.37L12 22.45l-2.39-1.69-2.91.37-1.12-2.71-2.71-1.12.37-2.91L1.55 12l1.69-2.39-.37-2.91 2.71-1.12 1.12-2.71 2.91.37L12 2zm-1.18 13.71l5.18-5.18-1.41-1.41-3.77 3.77-1.77-1.77-1.41 1.41 3.18 3.18z"/></svg></span>`;

  function verifiedIcon(isVerified) {
    return isVerified ? VERIFIED_SVG : '';
  }

  function timeAgo(dateStr) {
    const date = new Date(dateStr);
    const now = Date.now();
    const diffSec = Math.max(0, Math.floor((now - date.getTime()) / 1000));

    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
  }

  function fullDate(dateStr) {
    return new Date(dateStr).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function toast(message, type = 'default', duration = 3400) {
    const container = ensureToastContainer();
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(10px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, duration);
  }

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) {
      el.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) {
      el.classList.remove('open');
      document.body.style.overflow = '';
    }
  }

  // Close modal when clicking backdrop or pressing Escape
  document.addEventListener('click', (e) => {
    if (e.target.classList?.contains('modal-backdrop')) {
      e.target.classList.remove('open');
      document.body.style.overflow = '';
    }
    if (!e.target.closest?.('.post-menu-wrap')) {
      document.querySelectorAll('.post-dropdown.open').forEach((d) => d.classList.remove('open'));
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
      document.body.style.overflow = '';
    }
  });

  return {
    getToken,
    setToken,
    getUser,
    setUser,
    clearSession,
    request,
    requireAuth,
    redirectIfAuthenticated,
    logout,
    escapeHtml,
    formatCaptionHtml,
    getInitials,
    renderAvatar,
    verifiedIcon,
    timeAgo,
    fullDate,
    toast,
    openModal,
    closeModal,
  };
})();

window.PulseAPI = PulseAPI;
