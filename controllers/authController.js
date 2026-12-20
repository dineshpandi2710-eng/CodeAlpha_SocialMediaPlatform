const User = require('../models/User');
const Post = require('../models/Post');
const Notification = require('../models/Notification');
const { generateToken } = require('../utils/generateToken');

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user account
 * @access  Public
 */
async function register(req, res, next) {
  try {
    const { fullName, username, email, password } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }],
    });

    if (existingUser) {
      const conflictField =
        existingUser.email === email.toLowerCase() ? 'Email address' : 'Username';
      return res.status(409).json({
        success: false,
        message: `${conflictField} is already taken.`,
      });
    }

    const user = await User.create({
      fullName: fullName.trim(),
      username: username.toLowerCase().trim(),
      email: email.toLowerCase().trim(),
      password,
    });

    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully! Welcome to PulseLoop.',
      token,
      user: {
        ...user.toPublicProfile(user._id),
        email: user.email,
        postsCount: 0,
        unreadNotificationsCount: 0,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user using email or username + password
 * @access  Public
 */
async function login(req, res, next) {
  try {
    const identifier = (req.body.identifier || req.body.email || '').toLowerCase().trim();
    const { password } = req.body;

    const user = await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please check your username/email and password.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please check your username/email and password.',
      });
    }

    const [postsCount, unreadNotificationsCount] = await Promise.all([
      Post.countDocuments({ author: user._id }),
      Notification.countDocuments({ recipient: user._id, isRead: false }),
    ]);

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: `Welcome back, ${user.fullName.split(' ')[0]}!`,
      token,
      user: {
        ...user.toPublicProfile(user._id),
        email: user.email,
        postsCount,
        unreadNotificationsCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   GET /api/auth/me
 * @desc    Get currently logged-in user
 * @access  Private
 */
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const [postsCount, unreadNotificationsCount] = await Promise.all([
      Post.countDocuments({ author: user._id }),
      Notification.countDocuments({ recipient: user._id, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      user: {
        ...user.toPublicProfile(user._id),
        email: user.email,
        postsCount,
        unreadNotificationsCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   POST /api/auth/logout
 * @desc    Acknowledge logout (JWT is cleared client-side)
 * @access  Public / Private
 */
function logout(_req, res) {
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

module.exports = { register, login, getMe, logout };
