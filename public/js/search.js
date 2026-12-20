/**
 * PulseLoop Search & Explore Users Controller (search.html)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await PulseAPI.requireAuth();
  if (!currentUser) return;

  PulseNav.render({ active: 'search', user: currentUser });

  const searchInput = document.getElementById('search-input');
  const resultsEl = document.getElementById('search-results');
  const countLabel = document.getElementById('search-count-label');
  let debounceTimer = null;

  function renderUsers(users, query) {
    if (countLabel) {
      countLabel.textContent = query
        ? `Showing ${users.length} ${users.length === 1 ? 'account' : 'accounts'} matching "${query}"`
        : `Discover ${users.length} community ${users.length === 1 ? 'creator' : 'creators'}`;
    }

    if (!users.length) {
      resultsEl.innerHTML = `
        <div class="card empty-state">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </div>
          <h3>No users found</h3>
          <p>Try searching a different username or full name.</p>
        </div>
      `;
      return;
    }

    resultsEl.innerHTML = users
      .map((u) => `
        <div class="card user-card animate-in">
          <a href="/profile/${PulseAPI.escapeHtml(u.username)}">
            ${PulseAPI.renderAvatar(u, 'avatar-lg')}
          </a>
          <div class="user-card-info">
            <a href="/profile/${PulseAPI.escapeHtml(u.username)}" class="user-card-name">
              <span>${PulseAPI.escapeHtml(u.fullName)}</span>
              ${PulseAPI.verifiedIcon(u.isVerified)}
            </a>
            <div class="user-card-handle">@${PulseAPI.escapeHtml(u.username)}</div>
            ${u.bio ? `<div class="user-card-bio">${PulseAPI.escapeHtml(u.bio)}</div>` : ''}
            <div class="user-card-counts">
              <strong data-follower-count="${u._id}">${u.followersCount}</strong> followers · ${u.postsCount || 0} posts
            </div>
          </div>
          ${
            u.isSelf
              ? `<a href="/profile" class="btn btn-secondary btn-sm btn-pill">View Profile</a>`
              : `<button type="button" class="btn ${u.isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm btn-pill" data-follow-btn="${u._id}" data-following="${u.isFollowing}">
                   ${u.isFollowing ? 'Following' : 'Follow'}
                 </button>`
          }
        </div>
      `)
      .join('');
  }

  async function runSearch(query = '') {
    try {
      const res = await PulseAPI.request(`/api/users/search?q=${encodeURIComponent(query)}&limit=30`);
      renderUsers(res.users, query);
    } catch (err) {
      resultsEl.innerHTML = `<div class="card empty-state"><p>${PulseAPI.escapeHtml(err.message)}</p></div>`;
    }
  }

  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      runSearch(searchInput.value.trim());
    }, 240);
  });

  document.getElementById('search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(debounceTimer);
    runSearch(searchInput.value.trim());
  });

  resultsEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-follow-btn]');
    if (!btn) return;
    const uid = btn.dataset.followBtn;
    const isFollowing = btn.dataset.following === 'true';
    btn.disabled = true;
    try {
      const res = await PulseAPI.request(`/api/users/${uid}/follow`, {
        method: isFollowing ? 'DELETE' : 'POST',
      });
      btn.dataset.following = String(res.isFollowing);
      btn.textContent = res.isFollowing ? 'Following' : 'Follow';
      btn.className = `btn ${res.isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm btn-pill`;
      const counter = resultsEl.querySelector(`[data-follower-count="${uid}"]`);
      if (counter) counter.textContent = String(res.followersCount);
      PulseAPI.toast(res.message, 'success');
    } catch (err) {
      PulseAPI.toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  // Initial load shows all community users
  const urlQuery = new URLSearchParams(window.location.search).get('q') || '';
  if (urlQuery) searchInput.value = urlQuery;
  await runSearch(urlQuery);
});
