const Notification = require('../models/Notification');

/**
 * Emits a Socket.io event to a specific user room (user:<userId>).
 */
function emitToUser(req, userId, event, payload) {
  const io = req.app?.get('io');
  if (io && userId) {
    io.to(`user:${String(userId)}`).emit(event, payload);
  }
}

/**
 * Broadcasts a Socket.io event to all connected authenticated clients.
 */
function broadcast(req, event, payload) {
  const io = req.app?.get('io');
  if (io) {
    io.emit(event, payload);
  }
}

/**
 * Creates a notification (skipping self-notifications) and pushes it live via Socket.io.
 */
async function createAndEmitNotification(req, { recipientId, senderId, type, postId = null, commentId = null, message }) {
  if (!recipientId || !senderId || String(recipientId) === String(senderId)) {
    return null;
  }

  // Avoid spamming duplicate like/follow notifications if already existing & unread
  if (type === 'like' && postId) {
    await Notification.deleteMany({
      recipient: recipientId,
      sender: senderId,
      type: 'like',
      post: postId,
    });
  } else if (type === 'follow') {
    await Notification.deleteMany({
      recipient: recipientId,
      sender: senderId,
      type: 'follow',
    });
  }

  const notification = await Notification.create({
    recipient: recipientId,
    sender: senderId,
    type,
    post: postId,
    comment: commentId,
    message,
  });

  const populated = await Notification.findById(notification._id)
    .populate('sender', 'fullName username avatar isVerified')
    .populate('post', 'image caption');

  const unreadCount = await Notification.countDocuments({
    recipient: recipientId,
    isRead: false,
  });

  emitToUser(req, recipientId, 'notification:new', {
    notification: populated,
    unreadCount,
  });

  return populated;
}

module.exports = { emitToUser, broadcast, createAndEmitNotification };
