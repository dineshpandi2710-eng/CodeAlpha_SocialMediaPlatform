/**
 * PulseLoop Reusable Post Card Component
 * Supports: like/unlike with heart burst animation, inline comments add/delete,
 * edit post modal, delete post confirmation, and real-time socket sync.
 */
const PulsePostCard = (() => {
  const ICONS = {
    heart: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    heartFillBig: `<svg viewBox="0 0 24 24" width="88" height="88" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    comment: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    share: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
    dots: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    send: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
    pin: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  };

  let editingPostId = null;
  let editModalInitialized = false;
  let postCallbacks = { onUpdated: null, onDeleted: null };

  function ensureEditModal() {
    if (editModalInitialized || document.getElementById('edit-post-modal')) return;
    editModalInitialized = true;

    const modal = document.createElement('div');
    modal.id = 'edit-post-modal';
    modal.className = 'modal-backdrop';
    modal.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="edit-post-title">
        <div class="modal-header">
          <h3 id="edit-post-title" class="modal-title">Edit Post</h3>
          <button type="button" class="icon-btn" data-close-edit-post aria-label="Close">✕</button>
        </div>
        <form id="edit-post-form">
          <div class="modal-body">
            <div id="edit-post-error" class="form-error"></div>
            <div class="form-group">
              <label for="edit-post-caption" class="form-label">Caption</label>
              <textarea id="edit-post-caption" class="form-textarea" maxlength="2200" rows="4" placeholder="Update your caption..."></textarea>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label for="edit-post-location" class="form-label">Location (optional)</label>
              <input type="text" id="edit-post-location" class="form-input" maxlength="80" placeholder="Add a location">
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-close-edit-post>Cancel</button>
            <button type="submit" id="edit-post-submit" class="btn btn-primary">Save Changes</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelectorAll('[data-close-edit-post]').forEach((btn) =>
      btn.addEventListener('click', () => PulseAPI.closeModal('edit-post-modal'))
    );

    modal.querySelector('#edit-post-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!editingPostId) return;
      const errBox = document.getElementById('edit-post-error');
      const submitBtn = document.getElementById('edit-post-submit');
      errBox.classList.remove('visible');

      const caption = document.getElementById('edit-post-caption').value.trim();
      const location = document.getElementById('edit-post-location').value.trim();

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving...';
      try {
        const res = await PulseAPI.request(`/api/posts/${editingPostId}`, {
          method: 'PUT',
          body: { caption, location },
        });
        updateCardContent(res.post);
        PulseAPI.closeModal('edit-post-modal');
        PulseAPI.toast('Post updated!', 'success');
        if (postCallbacks.onUpdated) postCallbacks.onUpdated(res.post);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.add('visible');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save Changes';
      }
    });
  }

  function updateCardContent(post) {
    const card = document.querySelector(`[data-post-id="${post._id}"]`);
    if (!card) return;
    card._postData = post;

    const captionEl = card.querySelector('[data-post-caption]');
    if (captionEl) {
      if (post.caption) {
        captionEl.innerHTML = post.image
          ? `<a href="/profile/${PulseAPI.escapeHtml(post.author.username)}" class="caption-author">${PulseAPI.escapeHtml(post.author.username)}</a>${PulseAPI.formatCaptionHtml(post.caption)}`
          : PulseAPI.formatCaptionHtml(post.caption);
        captionEl.style.display = '';
      } else {
        captionEl.style.display = 'none';
      }
    }

    const metaEl = card.querySelector('[data-post-meta]');
    if (metaEl) {
      const parts = [
        `<span title="${PulseAPI.escapeHtml(PulseAPI.fullDate(post.createdAt))}">${PulseAPI.escapeHtml(PulseAPI.timeAgo(post.createdAt))}</span>`,
      ];
      if (post.location) parts.push(`<span>•</span><span style="display:inline-flex;align-items:center;gap:2px;">${ICONS.pin}${PulseAPI.escapeHtml(post.location)}</span>`);
      if (post.isEdited) parts.push(`<span>• Edited</span>`);
      metaEl.innerHTML = parts.join(' ');
    }
  }

  function renderCommentItem(comment, currentUser) {
    const author = comment.author || {};
    const canDelete = comment.isOwner || String(author._id || author) === String(currentUser?._id);
    const el = document.createElement('div');
    el.className = 'comment-item';
    el.dataset.commentId = comment._id;
    el.innerHTML = `
      <a href="/profile/${PulseAPI.escapeHtml(author.username || '')}" aria-label="${PulseAPI.escapeHtml(author.fullName || 'User')}">
        ${PulseAPI.renderAvatar(author, 'avatar-xs')}
      </a>
      <div class="comment-bubble">
        <div class="comment-header">
          <div>
            <a href="/profile/${PulseAPI.escapeHtml(author.username || '')}" class="comment-author">
              ${PulseAPI.escapeHtml(author.fullName || author.username || 'User')}
              ${PulseAPI.verifiedIcon(author.isVerified)}
            </a>
            <span class="comment-time">${PulseAPI.escapeHtml(PulseAPI.timeAgo(comment.createdAt))}</span>
          </div>
          ${canDelete ? `<button type="button" class="comment-delete-btn" data-delete-comment="${comment._id}" title="Delete comment" aria-label="Delete comment">Delete</button>` : ''}
        </div>
        <div class="comment-text">${PulseAPI.formatCaptionHtml(comment.text)}</div>
      </div>
    `;
    return el;
  }

  function createElement(post, currentUser, options = {}) {
    ensureEditModal();
    if (options.onUpdated) postCallbacks.onUpdated = options.onUpdated;
    if (options.onDeleted) postCallbacks.onDeleted = options.onDeleted;

    const article = document.createElement('article');
    article.className = 'card post-card';
    article.dataset.postId = post._id;
    article._postData = post;

    const author = post.author || {};
    const hasImage = Boolean(post.image);
    const commentsCount = Number(post.commentsCount) || 0;
    const likesCount = Number(post.likesCount) || 0;
    const startExpanded = Boolean(options.expandComments);

    const metaParts = [
      `<span title="${PulseAPI.escapeHtml(PulseAPI.fullDate(post.createdAt))}">${PulseAPI.escapeHtml(PulseAPI.timeAgo(post.createdAt))}</span>`,
    ];
    if (post.location) {
      metaParts.push(`<span>•</span><span style="display:inline-flex;align-items:center;gap:2px;">${ICONS.pin}${PulseAPI.escapeHtml(post.location)}</span>`);
    }
    if (post.isEdited) {
      metaParts.push(`<span>• Edited</span>`);
    }

    article.innerHTML = `
      <div class="post-header">
        <a href="/profile/${PulseAPI.escapeHtml(author.username)}" class="post-author">
          ${PulseAPI.renderAvatar(author, 'avatar-md')}
          <div class="post-author-info">
            <div class="post-author-name">
              <span>${PulseAPI.escapeHtml(author.fullName)}</span>
              ${PulseAPI.verifiedIcon(author.isVerified)}
            </div>
            <div class="post-meta" data-post-meta>
              ${metaParts.join(' ')}
            </div>
          </div>
        </a>
        ${
          post.isOwner
            ? `<div class="post-menu-wrap">
                 <button type="button" class="icon-btn" data-menu-toggle aria-label="Post options">${ICONS.dots}</button>
                 <div class="post-dropdown" role="menu">
                   <button type="button" class="dropdown-item" data-edit-post>${ICONS.edit}<span>Edit post</span></button>
                   <button type="button" class="dropdown-item danger" data-delete-post>${ICONS.trash}<span>Delete post</span></button>
                 </div>
               </div>`
            : `<a href="/profile/${PulseAPI.escapeHtml(author.username)}" class="btn btn-ghost btn-sm" style="color:var(--text-muted);">@${PulseAPI.escapeHtml(author.username)}</a>`
        }
      </div>

      ${
        !hasImage && post.caption
          ? `<div class="post-caption-top text-only" data-post-caption>${PulseAPI.formatCaptionHtml(post.caption)}</div>`
          : ''
      }

      ${
        hasImage
          ? `<div class="post-media" data-media-box title="Double-click to like">
               <img src="${PulseAPI.escapeHtml(post.image)}" alt="${PulseAPI.escapeHtml(post.caption ? post.caption.slice(0, 120) : 'Post image')}" loading="lazy">
               <div class="post-heart-burst" data-heart-burst>${ICONS.heartFillBig}</div>
             </div>`
          : ''
      }

      <div class="post-actions">
        <div class="post-actions-left">
          <button type="button" class="action-btn ${post.isLiked ? 'liked' : ''}" data-like-btn aria-label="${post.isLiked ? 'Unlike post' : 'Like post'}">
            ${ICONS.heart}
            <span data-likes-count>${likesCount}</span>
          </button>
          <button type="button" class="action-btn" data-comments-toggle aria-label="Toggle comments">
            ${ICONS.comment}
            <span data-comments-count>${commentsCount}</span>
          </button>
        </div>
        <button type="button" class="action-btn" data-share-btn title="Copy profile link" aria-label="Share">
          ${ICONS.share}
        </button>
      </div>

      <div class="post-body">
        <div class="post-stats">
          <span><strong data-likes-word>${likesCount} ${likesCount === 1 ? 'like' : 'likes'}</strong></span>
          <span>•</span>
          <span><strong data-comments-word>${commentsCount} ${commentsCount === 1 ? 'comment' : 'comments'}</strong></span>
        </div>

        ${
          hasImage && post.caption
            ? `<div class="post-caption" data-post-caption><a href="/profile/${PulseAPI.escapeHtml(author.username)}" class="caption-author">${PulseAPI.escapeHtml(author.username)}</a>${PulseAPI.formatCaptionHtml(post.caption)}</div>`
            : `<div class="post-caption" data-post-caption style="display:none;"></div>`
        }

        ${
          !startExpanded && commentsCount > 0
            ? `<button type="button" class="post-view-comments" data-comments-toggle>View all ${commentsCount} ${commentsCount === 1 ? 'comment' : 'comments'}</button>`
            : ''
        }
      </div>

      <div class="comments-section ${startExpanded ? '' : 'collapsed'}" data-comments-section>
        <div class="comments-list" data-comments-list></div>
        <form class="comment-form" data-comment-form>
          ${PulseAPI.renderAvatar(currentUser, 'avatar-xs')}
          <input type="text" class="comment-input" data-comment-input placeholder="Write a comment..." maxlength="1000" required>
          <button type="submit" class="btn btn-primary btn-sm btn-pill" style="padding:8px 13px;" aria-label="Post comment">
            ${ICONS.send}
          </button>
        </form>
      </div>
    `;

    // Wire preview comments if present
    const commentsList = article.querySelector('[data-comments-list]');
    const commentsSection = article.querySelector('[data-comments-section]');
    let allCommentsLoaded = false;

    const previewSource = post.comments || post.commentsPreview || [];
    if (previewSource.length > 0 && startExpanded) {
      previewSource.forEach((c) => commentsList.appendChild(renderCommentItem(c, currentUser)));
      if (post.comments) allCommentsLoaded = true;
    }

    async function loadAllComments() {
      if (allCommentsLoaded) return;
      try {
        const res = await PulseAPI.request(`/api/posts/${post._id}/comments`);
        commentsList.innerHTML = '';
        if (res.comments.length === 0) {
          commentsList.innerHTML = `<div style="font-size:13px;color:var(--text-muted);text-align:center;padding:8px 0;">No comments yet. Be the first to share a thought!</div>`;
        } else {
          res.comments.forEach((c) => commentsList.appendChild(renderCommentItem(c, currentUser)));
        }
        allCommentsLoaded = true;
        updateCommentCounters(article, res.comments.length);
      } catch (err) {
        PulseAPI.toast(err.message, 'error');
      }
    }

    // Like handler
    const likeBtn = article.querySelector('[data-like-btn]');
    let likeBusy = false;

    async function handleToggleLike(forceLikeOnly = false) {
      if (likeBusy) return;
      if (forceLikeOnly && article._postData.isLiked) return;
      likeBusy = true;
      try {
        const res = await PulseAPI.request(`/api/posts/${post._id}/like`, { method: 'POST' });
        article._postData.isLiked = res.isLiked;
        article._postData.likesCount = res.likesCount;
        updateLikeCounters(article, res.likesCount, res.isLiked);
      } catch (err) {
        PulseAPI.toast(err.message, 'error');
      } finally {
        likeBusy = false;
      }
    }

    likeBtn.addEventListener('click', () => handleToggleLike(false));

    // Double-click image heart burst
    const mediaBox = article.querySelector('[data-media-box]');
    if (mediaBox) {
      mediaBox.addEventListener('dblclick', () => {
        const burst = article.querySelector('[data-heart-burst]');
        if (burst) {
          burst.classList.remove('burst');
          void burst.offsetWidth;
          burst.classList.add('burst');
        }
        handleToggleLike(true);
      });
    }

    // Toggle comments panel
    article.querySelectorAll('[data-comments-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const isCollapsed = commentsSection.classList.toggle('collapsed');
        if (!isCollapsed) {
          await loadAllComments();
          article.querySelector('[data-comment-input]')?.focus();
        }
      });
    });

    // Submit new comment
    const commentForm = article.querySelector('[data-comment-form]');
    commentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = article.querySelector('[data-comment-input]');
      const text = input.value.trim();
      if (!text) return;

      const submitBtn = commentForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      try {
        const res = await PulseAPI.request(`/api/posts/${post._id}/comments`, {
          method: 'POST',
          body: { text },
        });
        // Remove empty hint if present
        if (commentsList.children.length === 1 && !commentsList.children[0].dataset.commentId) {
          commentsList.innerHTML = '';
        }
        if (!allCommentsLoaded) {
          await loadAllComments();
        } else {
          commentsList.appendChild(renderCommentItem(res.comment, currentUser));
        }
        input.value = '';
        updateCommentCounters(article, res.commentsCount);
        commentsList.scrollTop = commentsList.scrollHeight;
      } catch (err) {
        PulseAPI.toast(err.message, 'error');
      } finally {
        submitBtn.disabled = false;
      }
    });

    // Delete comment delegation
    commentsList.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-delete-comment]');
      if (!delBtn) return;
      const commentId = delBtn.dataset.deleteComment;
      delBtn.disabled = true;
      try {
        const res = await PulseAPI.request(`/api/comments/${commentId}`, { method: 'DELETE' });
        const item = commentsList.querySelector(`[data-comment-id="${commentId}"]`);
        if (item) item.remove();
        updateCommentCounters(article, res.commentsCount);
        if (res.commentsCount === 0) {
          commentsList.innerHTML = `<div style="font-size:13px;color:var(--text-muted);text-align:center;padding:8px 0;">No comments yet. Be the first to share a thought!</div>`;
        }
        PulseAPI.toast('Comment deleted.', 'success');
      } catch (err) {
        delBtn.disabled = false;
        PulseAPI.toast(err.message, 'error');
      }
    });

    // Share / copy link
    article.querySelector('[data-share-btn]')?.addEventListener('click', async () => {
      const shareUrl = `${window.location.origin}/profile/${author.username}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        PulseAPI.toast('Link copied to clipboard!', 'success');
      } catch (_err) {
        PulseAPI.toast(`Profile: @${author.username}`, 'info');
      }
    });

    // Owner dropdown menu
    const menuToggle = article.querySelector('[data-menu-toggle]');
    if (menuToggle) {
      const dropdown = article.querySelector('.post-dropdown');
      menuToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('.post-dropdown.open').forEach((d) => {
          if (d !== dropdown) d.classList.remove('open');
        });
        dropdown.classList.toggle('open');
      });

      article.querySelector('[data-edit-post]')?.addEventListener('click', () => {
        dropdown.classList.remove('open');
        editingPostId = post._id;
        document.getElementById('edit-post-caption').value = article._postData.caption || '';
        document.getElementById('edit-post-location').value = article._postData.location || '';
        document.getElementById('edit-post-error').classList.remove('visible');
        PulseAPI.openModal('edit-post-modal');
      });

      article.querySelector('[data-delete-post]')?.addEventListener('click', async () => {
        dropdown.classList.remove('open');
        const confirmed = window.confirm('Delete this post permanently? This cannot be undone.');
        if (!confirmed) return;
        try {
          await PulseAPI.request(`/api/posts/${post._id}`, { method: 'DELETE' });
          article.style.transition = 'all 0.25s ease';
          article.style.opacity = '0';
          article.style.transform = 'scale(0.96)';
          setTimeout(() => article.remove(), 260);
          PulseAPI.toast('Post deleted.', 'success');
          if (postCallbacks.onDeleted) postCallbacks.onDeleted(post._id);
        } catch (err) {
          PulseAPI.toast(err.message, 'error');
        }
      });
    }

    return article;
  }

  function updateLikeCounters(card, likesCount, isLiked) {
    const likeBtn = card.querySelector('[data-like-btn]');
    const countSpan = card.querySelector('[data-likes-count]');
    const wordSpan = card.querySelector('[data-likes-word]');
    if (typeof isLiked === 'boolean' && likeBtn) {
      likeBtn.classList.toggle('liked', isLiked);
      likeBtn.setAttribute('aria-label', isLiked ? 'Unlike post' : 'Like post');
    }
    if (countSpan) countSpan.textContent = String(likesCount);
    if (wordSpan) wordSpan.textContent = `${likesCount} ${likesCount === 1 ? 'like' : 'likes'}`;
  }

  function updateCommentCounters(card, commentsCount) {
    const countSpan = card.querySelector('[data-comments-count]');
    const wordSpan = card.querySelector('[data-comments-word]');
    const viewBtn = card.querySelector('.post-view-comments');
    if (countSpan) countSpan.textContent = String(commentsCount);
    if (wordSpan) wordSpan.textContent = `${commentsCount} ${commentsCount === 1 ? 'comment' : 'comments'}`;
    if (viewBtn) {
      if (commentsCount > 0) {
        viewBtn.textContent = `View all ${commentsCount} ${commentsCount === 1 ? 'comment' : 'comments'}`;
        viewBtn.style.display = '';
      } else {
        viewBtn.style.display = 'none';
      }
    }
  }

  function bindRealtimeEvents(currentUser) {
    if (!window.PulseSocket) return;
    PulseSocket.on('post:liked', (payload) => {
      const card = document.querySelector(`[data-post-id="${payload.postId}"]`);
      if (!card) return;
      const isSelf = String(payload.userId) === String(currentUser?._id);
      updateLikeCounters(card, payload.likesCount, isSelf ? payload.isLiked : undefined);
    });

    PulseSocket.on('post:commented', (payload) => {
      const card = document.querySelector(`[data-post-id="${payload.postId}"]`);
      if (!card) return;
      updateCommentCounters(card, payload.commentsCount);
      const list = card.querySelector('[data-comments-list]');
      if (list && payload.comment && !list.querySelector(`[data-comment-id="${payload.comment._id}"]`)) {
        if (list.children.length === 1 && !list.children[0].dataset.commentId) {
          list.innerHTML = '';
        }
        list.appendChild(renderCommentItem(payload.comment, currentUser));
      }
    });

    PulseSocket.on('post:commentDeleted', (payload) => {
      const card = document.querySelector(`[data-post-id="${payload.postId}"]`);
      if (!card) return;
      const item = card.querySelector(`[data-comment-id="${payload.commentId}"]`);
      if (item) item.remove();
      updateCommentCounters(card, payload.commentsCount);
    });

    PulseSocket.on('post:deleted', (payload) => {
      const card = document.querySelector(`[data-post-id="${payload.postId}"]`);
      if (card) card.remove();
    });
  }

  return { createElement, bindRealtimeEvents, updateLikeCounters, updateCommentCounters };
})();

window.PulsePostCard = PulsePostCard;
