/**
 * PulseLoop Notifications Page Controller (notifications.html)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await PulseAPI.requireAuth();
  if (!currentUser) return;

  PulseNav.render({ active: 'notifications', user: currentUser });

  const listEl = document.getElementById('notif-list');
  const markAllBtn = document.getElementById('mark-all-read-btn');
  let activeFilter = 'all';

  const TYPE_ICON = {
    like: '❤️',
    comment: '💬',
    follow: '👤',
  };

  function renderNotifications(notifications) {
    if (!notifications.length) {
      listEl.innerHTML = `
        <div class="card empty-state">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          </div>
          <h3>You're all caught up!</h3>
          <p>When someone likes your post, leaves a comment, or follows you, you'll see it here in real time.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = notifications
      .map((n) => {
        const sender = n.sender || {};
        const thumb = n.post?.image
          ? `<img src="${PulseAPI.escapeHtml(n.post.image)}" alt="Post thumbnail" class="notif-thumb">`
          : '';
        return `
          <div class="notif-item ${n.isRead ? '' : 'unread'} animate-in" data-notif-id="${n._id}" data-sender-username="${PulseAPI.escapeHtml(sender.username || '')}">
            <div class="notif-avatar-wrap">
              ${PulseAPI.renderAvatar(sender, 'avatar-md')}
              <span class="notif-type-icon ${n.type}" style="font-size:10px;">${TYPE_ICON[n.type] || '•'}</span>
            </div>
            <div class="notif-body">
              <div class="notif-message">${PulseAPI.escapeHtml(n.message)}</div>
              <div class="notif-time">${PulseAPI.escapeHtml(PulseAPI.timeAgo(n.createdAt))}</div>
            </div>
            ${thumb}
            ${!n.isRead ? `<span class="notif-unread-dot" title="Unread"></span>` : ''}
            <button type="button" class="icon-btn" data-delete-notif="${n._id}" title="Remove notification" aria-label="Remove notification" style="width:30px;height:30px;font-size:13px;">✕</button>
          </div>
        `;
      })
      .join('');
  }

  async function loadNotifications() {
    const query = activeFilter === 'all' ? '' : `?type=${activeFilter}`;
    try {
      const res = await PulseAPI.request(`/api/notifications${query}`);
      renderNotifications(res.notifications);
      PulseNav.updateBadge(res.unreadCount);
      if (markAllBtn) markAllBtn.disabled = res.unreadCount === 0;
    } catch (err) {
      listEl.innerHTML = `<div class="card empty-state"><p>${PulseAPI.escapeHtml(err.message)}</p></div>`;
    }
  }

  document.querySelectorAll('[data-notif-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeFilter = tab.dataset.notifTab;
      document.querySelectorAll('[data-notif-tab]').forEach((t) => t.classList.toggle('active', t === tab));
      loadNotifications();
    });
  });

  markAllBtn?.addEventListener('click', async () => {
    markAllBtn.disabled = true;
    try {
      await PulseAPI.request('/api/notifications/read-all', { method: 'PATCH' });
      PulseNav.updateBadge(0);
      document.querySelectorAll('.notif-item.unread').forEach((el) => {
        el.classList.remove('unread');
        el.querySelector('.notif-unread-dot')?.remove();
      });
      PulseAPI.toast('All notifications marked as read.', 'success');
    } catch (err) {
      markAllBtn.disabled = false;
      PulseAPI.toast(err.message, 'error');
    }
  });

  listEl.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-delete-notif]');
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.dataset.deleteNotif;
      try {
        const res = await PulseAPI.request(`/api/notifications/${id}`, { method: 'DELETE' });
        delBtn.closest('.notif-item')?.remove();
        PulseNav.updateBadge(res.unreadCount);
      } catch (err) {
        PulseAPI.toast(err.message, 'error');
      }
      return;
    }

    const item = e.target.closest('[data-notif-id]');
    if (!item) return;
    const id = item.dataset.notifId;
    const username = item.dataset.senderUsername;

    if (item.classList.contains('unread')) {
      try {
        const res = await PulseAPI.request(`/api/notifications/${id}/read`, { method: 'PATCH' });
        item.classList.remove('unread');
        item.querySelector('.notif-unread-dot')?.remove();
        PulseNav.updateBadge(res.unreadCount);
      } catch (_err) {}
    }

    if (username) {
      window.location.href = `/profile/${encodeURIComponent(username)}`;
    }
  });

  // Live refresh when a new notification arrives via Socket.io
  PulseSocket.on('notification:new', () => {
    loadNotifications();
  });

  await loadNotifications();
});
