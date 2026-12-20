/**
 * PulseLoop User Profile Page Controller (profile.html)
 * Supports /profile, /profile/:username, and /profile?username=...
 */
document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await PulseAPI.requireAuth();
  if (!currentUser) return;

  // Determine target profile identifier from URL path or query string
  const params = new URLSearchParams(window.location.search);
  let targetIdentifier = params.get('username') || params.get('id') || '';

  if (!targetIdentifier) {
    const match = window.location.pathname.match(/^\/profile\/([^/]+)\/?$/);
    if (match) targetIdentifier = decodeURIComponent(match[1]);
  }
  if (!targetIdentifier) {
    targetIdentifier = currentUser.username;
  }

  const isOwnRoute = targetIdentifier.toLowerCase() === currentUser.username.toLowerCase() || targetIdentifier === currentUser._id;
  PulseNav.render({ active: isOwnRoute ? 'profile' : '', user: currentUser });
  PulsePostCard.bindRealtimeEvents(currentUser);

  const profileHeaderEl = document.getElementById('profile-header');
  const postsGridEl = document.getElementById('profile-posts-grid');
  const postsFeedEl = document.getElementById('profile-posts-feed');

  let profileUser = null;
  let profilePosts = [];
  let viewMode = 'grid';

  function renderProfileHeader(user) {
    const isSelf = user.isSelf;
    const websiteLink = user.website
      ? `<a href="${PulseAPI.escapeHtml(user.website)}" target="_blank" rel="noopener noreferrer">${PulseAPI.escapeHtml(user.website.replace(/^https?:\/\//, ''))}</a>`
      : '';

    profileHeaderEl.innerHTML = `
      <div class="profile-cover"></div>
      <div class="profile-header-body">
        <div class="profile-top-row">
          <div class="profile-avatar-wrap">
            ${PulseAPI.renderAvatar(user, 'avatar-xl')}
          </div>
          <div class="profile-actions">
            ${
              isSelf
                ? `<button type="button" id="edit-profile-btn" class="btn btn-secondary">Edit Profile</button>
                   <a href="/create" class="btn btn-primary">+ New Post</a>`
                : `<button type="button" id="profile-follow-btn" class="btn ${user.isFollowing ? 'btn-secondary' : 'btn-primary'}" data-following="${user.isFollowing}">
                     ${user.isFollowing ? 'Following' : 'Follow'}
                   </button>`
            }
          </div>
        </div>

        <h1 class="profile-name">
          <span>${PulseAPI.escapeHtml(user.fullName)}</span>
          ${PulseAPI.verifiedIcon(user.isVerified)}
        </h1>
        <div class="profile-handle">@${PulseAPI.escapeHtml(user.username)}</div>
        ${user.bio ? `<p class="profile-bio">${PulseAPI.formatCaptionHtml(user.bio)}</p>` : ''}

        <div class="profile-meta-row">
          ${user.location ? `<span class="profile-meta-item">📍 ${PulseAPI.escapeHtml(user.location)}</span>` : ''}
          ${websiteLink ? `<span class="profile-meta-item">🔗 ${websiteLink}</span>` : ''}
          <span class="profile-meta-item">📅 Joined ${new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
        </div>

        <div class="profile-stats">
          <div class="stat-btn" style="cursor:default;">
            <span class="stat-value" id="stat-posts">${user.postsCount}</span>
            <span class="stat-label">${user.postsCount === 1 ? 'post' : 'posts'}</span>
          </div>
          <button type="button" class="stat-btn" id="open-followers-btn">
            <span class="stat-value" id="stat-followers">${user.followersCount}</span>
            <span class="stat-label">${user.followersCount === 1 ? 'follower' : 'followers'}</span>
          </button>
          <button type="button" class="stat-btn" id="open-following-btn">
            <span class="stat-value" id="stat-following">${user.followingCount}</span>
            <span class="stat-label">following</span>
          </button>
        </div>
      </div>
    `;

    document.getElementById('open-followers-btn')?.addEventListener('click', () => openConnectionsModal('followers'));
    document.getElementById('open-following-btn')?.addEventListener('click', () => openConnectionsModal('following'));
    document.getElementById('edit-profile-btn')?.addEventListener('click', openEditProfileModal);

    const followBtn = document.getElementById('profile-follow-btn');
    followBtn?.addEventListener('click', async () => {
      const isFollowing = followBtn.dataset.following === 'true';
      followBtn.disabled = true;
      try {
        const res = await PulseAPI.request(`/api/users/${user._id}/follow`, {
          method: isFollowing ? 'DELETE' : 'POST',
        });
        user.isFollowing = res.isFollowing;
        user.followersCount = res.followersCount;
        followBtn.dataset.following = String(res.isFollowing);
        followBtn.textContent = res.isFollowing ? 'Following' : 'Follow';
        followBtn.className = `btn ${res.isFollowing ? 'btn-secondary' : 'btn-primary'}`;
        document.getElementById('stat-followers').textContent = String(res.followersCount);
        PulseAPI.toast(res.message, 'success');
      } catch (err) {
        PulseAPI.toast(err.message, 'error');
      } finally {
        followBtn.disabled = false;
      }
    });
  }

  function renderPosts() {
    postsGridEl.style.display = viewMode === 'grid' ? 'grid' : 'none';
    postsFeedEl.style.display = viewMode === 'feed' ? 'flex' : 'none';

    if (!profilePosts.length) {
      const emptyHtml = `
        <div class="card empty-state" style="grid-column:1/-1;">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
          </div>
          <h3>No posts yet</h3>
          <p>${profileUser?.isSelf ? 'Share your first photo or thought with the community!' : `@${PulseAPI.escapeHtml(profileUser?.username)} hasn't published any posts yet.`}</p>
          ${profileUser?.isSelf ? `<a href="/create" class="btn btn-primary">Create Post</a>` : ''}
        </div>
      `;
      postsGridEl.innerHTML = emptyHtml;
      postsFeedEl.innerHTML = emptyHtml;
      return;
    }

    // Grid view
    postsGridEl.innerHTML = profilePosts
      .map((p) => {
        const inner = p.image
          ? `<img src="${PulseAPI.escapeHtml(p.image)}" alt="${PulseAPI.escapeHtml((p.caption || 'Post').slice(0, 80))}" loading="lazy">`
          : `<div class="grid-tile-text">${PulseAPI.escapeHtml((p.caption || '').length > 110 ? (p.caption || '').slice(0, 110).trim() + '…' : (p.caption || ''))}</div>`;
        return `
          <div class="grid-tile" data-open-post="${p._id}">
            ${inner}
            <div class="grid-tile-overlay">
              <span class="grid-tile-stat">❤️ ${p.likesCount || 0}</span>
              <span class="grid-tile-stat">💬 ${p.commentsCount || 0}</span>
            </div>
          </div>
        `;
      })
      .join('');

    // Feed view
    postsFeedEl.innerHTML = '';
    profilePosts.forEach((post) => {
      const card = PulsePostCard.createElement(post, currentUser, {
        onUpdated: (updated) => {
          const idx = profilePosts.findIndex((p) => p._id === updated._id);
          if (idx >= 0) profilePosts[idx] = { ...profilePosts[idx], ...updated };
        },
        onDeleted: (deletedId) => {
          profilePosts = profilePosts.filter((p) => p._id !== deletedId);
          profileUser.postsCount = profilePosts.length;
          const statPosts = document.getElementById('stat-posts');
          if (statPosts) statPosts.textContent = String(profilePosts.length);
          renderPosts();
        },
      });
      postsFeedEl.appendChild(card);
    });
  }

  postsGridEl.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-open-post]');
    if (!tile) return;
    const postId = tile.dataset.openPost;
    viewMode = 'feed';
    document.querySelectorAll('[data-profile-tab]').forEach((t) =>
      t.classList.toggle('active', t.dataset.profileTab === 'feed')
    );
    renderPosts();
    setTimeout(() => {
      const target = postsFeedEl.querySelector(`[data-post-id="${postId}"]`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  });

  document.querySelectorAll('[data-profile-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      viewMode = tab.dataset.profileTab;
      document.querySelectorAll('[data-profile-tab]').forEach((t) =>
        t.classList.toggle('active', t === tab)
      );
      renderPosts();
    });
  });

  // Followers / Following Modal
  async function openConnectionsModal(type) {
    const titleEl = document.getElementById('connections-modal-title');
    const bodyEl = document.getElementById('connections-modal-body');
    titleEl.textContent = type === 'followers' ? 'Followers' : 'Following';
    bodyEl.innerHTML = `<div style="text-align:center;padding:24px;color:var(--text-muted);">Loading...</div>`;
    PulseAPI.openModal('connections-modal');

    try {
      const res = await PulseAPI.request(`/api/users/${profileUser._id}/${type}`);
      if (!res.users.length) {
        bodyEl.innerHTML = `<div style="text-align:center;padding:28px;color:var(--text-muted);">No ${type} yet.</div>`;
        return;
      }

      bodyEl.innerHTML = res.users
        .map((u) => `
          <div class="suggestion-item" style="padding:10px 0;">
            <a href="/profile/${PulseAPI.escapeHtml(u.username)}">${PulseAPI.renderAvatar(u, 'avatar-md')}</a>
            <div class="suggestion-meta">
              <a href="/profile/${PulseAPI.escapeHtml(u.username)}" class="suggestion-name">
                <span>${PulseAPI.escapeHtml(u.fullName)}</span>
                ${PulseAPI.verifiedIcon(u.isVerified)}
              </a>
              <div class="suggestion-handle">@${PulseAPI.escapeHtml(u.username)}</div>
            </div>
            ${
              u.isSelf
                ? `<span style="font-size:12px;color:var(--text-muted);font-weight:600;">You</span>`
                : `<button type="button" class="btn ${u.isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm btn-pill" data-modal-follow="${u._id}" data-following="${u.isFollowing}">${u.isFollowing ? 'Following' : 'Follow'}</button>`
            }
          </div>
        `)
        .join('');
    } catch (err) {
      bodyEl.innerHTML = `<div style="color:var(--danger);padding:16px;">${PulseAPI.escapeHtml(err.message)}</div>`;
    }
  }

  document.getElementById('connections-modal-body')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-modal-follow]');
    if (!btn) return;
    const uid = btn.dataset.modalFollow;
    const isFollowing = btn.dataset.following === 'true';
    btn.disabled = true;
    try {
      const res = await PulseAPI.request(`/api/users/${uid}/follow`, {
        method: isFollowing ? 'DELETE' : 'POST',
      });
      btn.dataset.following = String(res.isFollowing);
      btn.textContent = res.isFollowing ? 'Following' : 'Follow';
      btn.className = `btn ${res.isFollowing ? 'btn-secondary' : 'btn-primary'} btn-sm btn-pill`;
      if (profileUser.isSelf && typeof res.currentUserFollowingCount === 'number') {
        profileUser.followingCount = res.currentUserFollowingCount;
        document.getElementById('stat-following').textContent = String(res.currentUserFollowingCount);
      }
      PulseAPI.toast(res.message, 'success');
    } catch (err) {
      PulseAPI.toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  // Edit Profile Modal
  const editAvatarInput = document.getElementById('edit-avatar-input');
  const editAvatarPreview = document.getElementById('edit-avatar-preview');
  const editProfileForm = document.getElementById('edit-profile-form');
  const editProfileErr = document.getElementById('edit-profile-error');

  function openEditProfileModal() {
    document.getElementById('edit-fullname').value = profileUser.fullName || '';
    document.getElementById('edit-username').value = profileUser.username || '';
    document.getElementById('edit-bio').value = profileUser.bio || '';
    document.getElementById('edit-location').value = profileUser.location || '';
    document.getElementById('edit-website').value = profileUser.website || '';
    editAvatarPreview.innerHTML = PulseAPI.renderAvatar(profileUser, 'avatar-lg');
    editAvatarInput.value = '';
    editProfileErr.classList.remove('visible');
    PulseAPI.openModal('edit-profile-modal');
  }

  editAvatarInput?.addEventListener('change', () => {
    const file = editAvatarInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      PulseAPI.toast('Please select an image file.', 'error');
      editAvatarInput.value = '';
      return;
    }
    const url = URL.createObjectURL(file);
    editAvatarPreview.innerHTML = `<span class="avatar avatar-lg"><img src="${url}" alt="Avatar preview"></span>`;
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => PulseAPI.closeModal(btn.dataset.closeModal));
  });

  editProfileForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    editProfileErr.classList.remove('visible');
    const saveBtn = document.getElementById('save-profile-btn');

    const formData = new FormData();
    formData.append('fullName', document.getElementById('edit-fullname').value.trim());
    formData.append('username', document.getElementById('edit-username').value.trim().toLowerCase());
    formData.append('bio', document.getElementById('edit-bio').value.trim());
    formData.append('location', document.getElementById('edit-location').value.trim());
    formData.append('website', document.getElementById('edit-website').value.trim());
    if (editAvatarInput.files?.[0]) {
      formData.append('avatar', editAvatarInput.files[0]);
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      const res = await PulseAPI.request('/api/users/profile', {
        method: 'PUT',
        body: formData,
      });
      profileUser = res.user;
      PulseAPI.setUser({ ...currentUser, ...res.user });
      renderProfileHeader(profileUser);
      PulseAPI.closeModal('edit-profile-modal');
      PulseAPI.toast('Profile updated!', 'success');
      // Refresh posts so updated author name/avatar reflect cleanly
      await loadProfile();
    } catch (err) {
      editProfileErr.textContent = err.message;
      editProfileErr.classList.add('visible');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Profile';
    }
  });

  async function loadProfile() {
    try {
      const res = await PulseAPI.request(`/api/users/${encodeURIComponent(targetIdentifier)}`);
      profileUser = res.user;
      profilePosts = res.posts || [];
      document.title = `${profileUser.fullName} (@${profileUser.username}) — PulseLoop`;
      renderProfileHeader(profileUser);
      renderPosts();
    } catch (err) {
      profileHeaderEl.innerHTML = `
        <div class="empty-state">
          <h3>Profile not found</h3>
          <p>${PulseAPI.escapeHtml(err.message)}</p>
          <a href="/" class="btn btn-primary">Back to Feed</a>
        </div>
      `;
    }
  }

  await loadProfile();
});
