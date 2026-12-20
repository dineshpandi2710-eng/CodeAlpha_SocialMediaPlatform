const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../utils/generateToken');

/**
 * Extracts Bearer token from Authorization header or cookie fallback.
 */
function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1].trim();
  }
  return null;
}

/**
 * Protect middleware — rejects requests without a valid JWT.
 */
async function protect(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in to continue.',
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account no longer exists. Please log in again.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
    });
  }
}

/**
 * Optional auth middleware — attaches req.user if token is valid, otherwise continues anonymously.
 */
async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.id).select('-password');
    if (user) req.user = user;
  } catch (_err) {
    // Silently ignore invalid/expired token for optional auth routes
  }
  return next();
}

/**
 * Socket.io JWT authentication middleware.
 */
async function authenticateSocket(socket, next) {
  try {
    const rawToken =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization?.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.split(' ')[1]
        : null);

    if (!rawToken) {
      return next(new Error('Authentication required'));
    }

    const decoded = jwt.verify(rawToken, getJwtSecret());
    const user = await User.findById(decoded.id).select('_id username fullName avatar');
    if (!user) {
      return next(new Error('User not found'));
    }

    socket.user = user;
    return next();
  } catch (_err) {
    return next(new Error('Invalid token'));
  }
}

module.exports = { protect, optionalAuth, authenticateSocket };
