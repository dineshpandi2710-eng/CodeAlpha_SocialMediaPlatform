/**
 * PulseLoop Real-Time Socket.io Client Wrapper
 */
const PulseSocket = (() => {
  let socket = null;
  const listeners = new Map();

  function connect() {
    const token = PulseAPI.getToken();
    if (!token || typeof window.io !== 'function') return null;
    if (socket && socket.connected) return socket;

    socket = window.io({
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      // Connected to user room automatically server-side
    });

    socket.on('notification:new', (payload) => {
      if (typeof payload?.unreadCount === 'number' && window.PulseNav) {
        window.PulseNav.updateBadge(payload.unreadCount);
      }
      if (payload?.notification?.message) {
        PulseAPI.toast(payload.notification.message, 'info', 4200);
      }
      emitLocal('notification:new', payload);
    });

    ['post:liked', 'post:commented', 'post:commentDeleted', 'post:created', 'post:deleted'].forEach(
      (evt) => {
        socket.on(evt, (payload) => emitLocal(evt, payload));
      }
    );

    return socket;
  }

  function on(eventName, handler) {
    if (!listeners.has(eventName)) listeners.set(eventName, new Set());
    listeners.get(eventName).add(handler);
  }

  function emitLocal(eventName, payload) {
    const set = listeners.get(eventName);
    if (!set) return;
    set.forEach((fn) => {
      try {
        fn(payload);
      } catch (_err) {}
    });
  }

  return { connect, on };
})();

window.PulseSocket = PulseSocket;
