/**
 * PulseLoop Home Feed Controller (index.html)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await PulseAPI.requireAuth();
  if (!currentUser) return;

  PulseNav.render({ active: 'feed', user: currentUser });
  PulsePostCard.bindRealtimeEvents(currentUser);

  const feedList = document.getElementById('feed-list');
  const loadMoreBtn = document.getElementById('load-more-btn');
  const loadMoreWrap = document.getElementById('load-more-wrap');
  const newPostsBanner = document.getElementById('new-posts-banner');
  const storiesStrip = document.getElementById('stories-strip');
  const suggestionsBox = document.getElementById('suggestions-list');
  const railProfileBox = document.getElementById('rail-profile-card');
  const composerAvatar = document.getElementById('composer-avatar');

  let activeFeed = 'all';
  let currentPage = 1;
  let pendingNewCount = 0;

  if (composerAvatar) {
    composerAvatar.innerHTML = PulseAPI.renderAvatar(currentUser, 'avatar-md');
  }

  // Render mini profile card in right rail
  if (railProfileBox) {
    railProfileBox.innerHTML = `
      <a href="/profile" style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
        <span class="avatar-ring">${PulseAPI.renderAvatar(currentUser, 'avatar-lg')}</span>
        <div style="min-width:0;flex:1;">
          <div style="font-weight:700;font-size:15px;display:flex;align-items:center;gap:4px;">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${PulseAPI.escapeHtml(currentUser.fullName)}</span>
            ${PulseAPI.verifiedIcon(currentUser.isVerified)}
          </div>
          <div style="font-size:13px;color:var(--text-muted);">@${PulseAPI.escapeHtml(currentUser.username)}</div>
        </div>
      </a>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);text-align:center;gap:8px;padding-top:12px;border-top:1px solid var(--border);">
        <a href="/profile">
          <div style="font-weight:800;font-size:16px;">${currentUser.postsCount || 0}</div>
          <div style="font-size:11.5px;color:var(--text-muted);">Posts</div>
        </a>
        <a href="/profile">
          <div style="font-weight:800;font-size:16px;">${currentUser.followersCount || 0}</div>
          <div style="font-size:11.5px;color:var(--text-muted);">Followers</div>
        </a>
        <a href="/profile">
          <div style="font-weight:800;font-size:16px;" id="rail-following-count">${currentUser.followingCount || 0}</div>
          <div style="font-size:11.5px;color:var(--text-muted);">Following</div>
        </a>
      </div>
    `;
  }

  function showSkeletons() {
    feedList.innerHTML = [1, 2].map(() => `
      <div class="card skeleton-card">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="skeleton" style="width:42px;height:42px;border-radius:99px;"></div>
          <div style="flex:1;display:flex;flex-direction:column;gap:6px;">
            <div class="skeleton" style="width:140px;height:13px;"></div>
            <div class="skeleton" style="width:90px;height:11px;"></div>
          </div>
        </div>
        <div class="skeleton" style="width:100%;height:300px;border-radius:14px;"></div>
        <div class="skeleton" style="width:65%;height:14px;"></div>
      </div>
    `).join('');
  }

  async function loadFeed({ page = 1, append = false } = {}) {
    if (!append) showSkeletons();
    try {
      const res = await PulseAPI.request(`/api/posts?feed=${activeFeed}&page=${page}&limit=10`);
      if (!append) feedList.innerHTML = '';

      if (!res.posts.length && !append) {
        feedList.innerHTML = `
          <div class="card empty-state">
            <div class="empty-state-icon">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
            </div>
            <h3>${activeFeed === 'following' ? 'Your Following feed is quiet' : 'No posts yet'}</h3>
            <p>${activeFeed === 'following' ? 'Follow more creators to see their latest photos and updates here.' : 'Be the first to share a moment with the PulseLoop community!'}</p>
            <a href="${activeFeed === 'following' ? '/search' : '/create'}" class="btn btn-primary">${activeFeed === 'following' ? 'Discover People' : 'Create First Post'}</a>
          </div>
        `;
        loadMoreWrap.style.display = 'none';
        return;
      }

      res.posts.forEach((post) => {
        const el = PulsePostCard.createElement(post, currentUser);
        feedList.appendChild(el);
      });

      currentPage = res.pagination.page;
      loadMoreWrap.style.display = res.pagination.hasMore ? 'flex' : 'none';
    } catch (err) {
      feedList.innerHTML = `<div class="card empty-state"><h3>Couldn't load feed</h3><p>${PulseAPI.escapeHtml(err.message)}</p></div>`;
    }
  }

  // Feed filter tabs (Explore All / Following)
  document.querySelectorAll('[data-feed-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextFeed = tab.dataset.feedTab;
      if (nextFeed === activeFeed) return;
      activeFeed = nextFeed;
      document.querySelectorAll('[data-feed-tab]').forEach((t) => t.classList.toggle('active', t === tab));
      pendingNewCount = 0;
      newPostsBanner.classList.remove('visible');
      loadFeed({ page: 1, append: false });
    });
  });

  loadMoreBtn?.addEventListener('click', async () => {
    loadMoreBtn.disabled = true;
    loadMoreBtn.textContent = 'Loading...';
    await loadFeed({ page: currentPage + 1, append: true });
    loadMoreBtn.disabled = false;
    loadMoreBtn.textContent = 'Load more posts';
  });

  newPostsBanner?.addEventListener('click', () => {
    pendingNewCount = 0;
    newPostsBanner.classList.remove('visible');
    loadFeed({ page: 1, append: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Real-time new post indicator
  PulseSocket.on('post:created', (payload) => {
    if (String(payload.authorId) === String(currentUser._id)) return;
    pendingNewCount += 1;
    newPostsBanner.textContent = `↑ ${pendingNewCount} new ${pendingNewCount === 1 ? 'post' : 'posts'} — Click to refresh`;
    newPostsBanner.classList.add('visible');
  });

  // Quick composer on home feed
  const quickForm = document.getElementById('quick-composer-form');
  const quickCaption = document.getElementById('quick-caption');
  const quickFile = document.getElementById('quick-image-input');
  const quickPreview = document.getElementById('quick-preview');
  const quickPreviewImg = document.getElementById('quick-preview-img');
  const quickRemoveImg = document.getElementById('quick-remove-img');
  const quickSubmit = document.getElementById('quick-submit-btn');

  quickFile?.addEventListener('change', () => {
    const file = quickFile.files?.[0];
    if (!file) {
      quickPreview.style.display = 'none';
      return;
    }
    if (!file.type.startsWith('image/')) {
      PulseAPI.toast('Please select a valid image file (JPEG, PNG, GIF, or WebP).', 'error');
      quickFile.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      PulseAPI.toast('Image must be 5 MB or smaller.', 'error');
      quickFile.value = '';
      return;
    }
    quickPreviewImg.src = URL.createObjectURL(file);
    quickPreview.style.display = 'block';
  });

  quickRemoveImg?.addEventListener('click', () => {
    quickFile.value = '';
    quickPreviewImg.src = '';
    quickPreview.style.display = 'none';
  });

  quickForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const caption = quickCaption.value.trim();
    const file = quickFile.files?.[0];
    if (!caption && !file) {
      PulseAPI.toast('Write something or attach a photo to share.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('caption', caption);
    if (file) formData.append('image', file);

    quickSubmit.disabled = true;
    quickSubmit.textContent = 'Posting...';
    try {
      const res = await PulseAPI.request('/api/posts', {
        method: 'POST',
        body: formData,
      });
      quickCaption.value = '';
      quickFile.value = '';
      quickPreview.style.display = 'none';

      // Remove empty state if visible
      if (feedList.querySelector('.empty-state')) feedList.innerHTML = '';
      const newCard = PulsePostCard.createElement(res.post, currentUser);
      feedList.insertBefore(newCard, feedList.firstChild);
      PulseAPI.toast('Post published!', 'success');
    } catch (err) {
      PulseAPI.toast(err.message, 'error');
    } finally {
      quickSubmit.disabled = false;
      quickSubmit.textContent = 'Publish';
    }
  });

  // Load active community creators strip
  async function loadStoriesStrip() {
    if (!storiesStrip) return;
    try {
      const res = await PulseAPI.request('/api/users/search?limit=10');
      storiesStrip.innerHTML = res.users
        .map((u) => `
          <a href="/profile/${PulseAPI.escapeHtml(u.username)}" class="story-item" title="${PulseAPI.escapeHtml(u.fullName)}">
            <span class="avatar-ring">${PulseAPI.renderAvatar(u, 'avatar-md')}</span>
            <span class="story-name">${PulseAPI.escapeHtml(u.isSelf ? 'You' : u.fullName.split(' ')[0])}</span>
          </a>
        `)
        .join('');
    } catch (_err) {
      storiesStrip.style.display = 'none';
    }
  }

  // Load suggested people in right rail
  async function loadSuggestions() {
    if (!suggestionsBox) return;
    try {
      const res = await PulseAPI.request('/api/users/suggestions');
      if (!res.users.length) {
        suggestionsBox.innerHTML = `<div style="font-size:13px;color:var(--text-muted);">You're following everyone! 🎉</div>`;
        return;
      }

      suggestionsBox.innerHTML = res.users
        .map((u) => `
          <div class="suggestion-item" data-suggest-id="${u._id}">
            <a href="/profile/${PulseAPI.escapeHtml(u.username)}">${PulseAPI.renderAvatar(u, 'avatar-sm')}</a>
            <div class="suggestion-meta">
              <a href="/profile/${PulseAPI.escapeHtml(u.username)}" class="suggestion-name">
                <span>${PulseAPI.escapeHtml(u.fullName)}</span>
                ${PulseAPI.verifiedIcon(u.isVerified)}
              </a>
              <div class="suggestion-handle">@${PulseAPI.escapeHtml(u.username)}</div>
            </div>
            <button type="button" class="btn btn-soft btn-sm btn-pill" data-follow-toggle="${u._id}" data-following="false">Follow</button>
          </div>
        `)
        .join('');

      suggestionsBox.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-follow-toggle]');
        if (!btn) return;
        const userId = btn.dataset.followToggle;
        const isFollowing = btn.dataset.following === 'true';
        btn.disabled = true;
        try {
          const res = await PulseAPI.request(`/api/users/${userId}/follow`, {
            method: isFollowing ? 'DELETE' : 'POST',
          });
          btn.dataset.following = String(res.isFollowing);
          btn.textContent = res.isFollowing ? 'Following' : 'Follow';
          btn.className = res.isFollowing
            ? 'btn btn-secondary btn-sm btn-pill'
            : 'btn btn-soft btn-sm btn-pill';
          const railFollowing = document.getElementById('rail-following-count');
          if (railFollowing && typeof res.currentUserFollowingCount === 'number') {
            railFollowing.textContent = String(res.currentUserFollowingCount);
          }
          PulseAPI.toast(res.message, 'success');
        } catch (err) {
          PulseAPI.toast(err.message, 'error');
        } finally {
          btn.disabled = false;
        }
      });
    } catch (_err) {
      suggestionsBox.innerHTML = '';
    }
  }

  await Promise.all([loadFeed({ page: 1 }), loadStoriesStrip(), loadSuggestions()]);
});
