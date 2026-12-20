const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');
const Notification = require('../models/Notification');
const { safeDeleteUpload } = require('../middleware/upload');
const { createAndEmitNotification } = require('../utils/notify');

/**
 * Helper to escape special regex characters in search queries.
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * @route   GET /api/users/search?q=...
 * @desc    Search users by username or full name
 * @access  Private
 */
async function searchUsers(req, res, next) {
  try {
    const rawQuery = (req.query.q || '').trim();
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    const filter = {};
    if (rawQuery) {
      const safe = escapeRegex(rawQuery.replace(/^@/, ''));
      const regex = new RegExp(safe, 'i');
      filter.$or = [{ username: regex }, { fullName: regex }];
    }

    const users = await User.find(filter)
      .select('fullName username avatar bio location isVerified followers following createdAt')
      .sort({ isVerified: -1, createdAt: -1 })
      .limit(limit);

    // Count posts per returned user in a single aggregation
    const userIds = users.map((u) => u._id);
    const postCounts = await Post.aggregate([
      { $match: { author: { $in: userIds } } },
      { $group: { _id: '$author', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(postCounts.map((c) => [String(c._id), c.count]));

    const results = users.map((u) => ({
      ...u.toPublicProfile(req.user._id),
      postsCount: countMap.get(String(u._id)) || 0,
      isSelf: String(u._id) === String(req.user._id),
    }));

    return res.status(200).json({
      success: true,
      count: results.length,
      users: results,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   GET /api/users/suggestions
 * @desc    Get suggested accounts to follow (excludes self and already-followed users)
 * @access  Private
 */
async function getSuggestions(req, res, next) {
  try {
    const currentUser = await User.findById(req.user._id).select('following');
    const excludeIds = [req.user._id, ...(currentUser?.following || [])];

    const users = await User.find({ _id: { $nin: excludeIds } })
      .select('fullName username avatar bio isVerified followers following createdAt')
      .sort({ createdAt: -1 })
      .limit(6);

    const suggestions = users.map((u) => ({
      ...u.toPublicProfile(req.user._id),
      isSelf: false,
    }));

    return res.status(200).json({
      success: true,
      users: suggestions,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   GET /api/users/:identifier
 * @desc    Get user profile by username or MongoDB ObjectId
 * @access  Private
 */
async function getProfile(req, res, next) {
  try {
    const { identifier } = req.params;
    let user = null;

    if (mongoose.isValidObjectId(identifier)) {
      user = await User.findById(identifier);
    }
    if (!user) {
      user = await User.findOne({ username: identifier.toLowerCase().trim() });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.',
      });
    }

    const [postsCount, posts] = await Promise.all([
      Post.countDocuments({ author: user._id }),
      Post.find({ author: user._id })
        .sort({ createdAt: -1 })
        .populate('author', 'fullName username avatar isVerified'),
    ]);

    const currentIdStr = String(req.user._id);
    const formattedPosts = posts.map((p) => ({
      ...p.toJSON(),
      likesCount: p.likes.length,
      isLiked: p.likes.some((id) => String(id) === currentIdStr),
      isOwner: String(p.author._id) === currentIdStr,
    }));

    return res.status(200).json({
      success: true,
      user: {
        ...user.toPublicProfile(req.user._id),
        postsCount,
        isSelf: String(user._id) === currentIdStr,
      },
      posts: formattedPosts,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   PUT /api/users/profile
 * @desc    Update own profile (fullName, username, bio, location, website, avatar)
 * @access  Private
 */
async function updateProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { fullName, username, bio, location, website, removeAvatar } = req.body;

    if (username !== undefined) {
      const normalizedUsername = username.toLowerCase().trim();
      if (normalizedUsername !== user.username) {
        const taken = await User.findOne({ username: normalizedUsername, _id: { $ne: user._id } });
        if (taken) {
          return res.status(409).json({
            success: false,
            message: 'That username is already taken.',
          });
        }
        user.username = normalizedUsername;
      }
    }

    if (fullName !== undefined) user.fullName = fullName.trim();
    if (bio !== undefined) user.bio = bio.trim();
    if (location !== undefined) user.location = location.trim();
    if (website !== undefined) {
      const trimmed = website.trim();
      user.website =
        trimmed && !trimmed.startsWith('http://') && !trimmed.startsWith('https://')
          ? `https://${trimmed}`
          : trimmed;
    }

    if (req.file) {
      const previousAvatar = user.avatar;
      user.avatar = `/uploads/avatars/${req.file.filename}`;
      if (previousAvatar && previousAvatar !== user.avatar) {
        safeDeleteUpload(previousAvatar);
      }
    } else if (String(removeAvatar) === 'true') {
      safeDeleteUpload(user.avatar);
      user.avatar = '';
    }

    await user.save();

    const postsCount = await Post.countDocuments({ author: user._id });

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: {
        ...user.toPublicProfile(user._id),
        email: user.email,
        postsCount,
        isSelf: true,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   POST /api/users/:id/follow
 * @desc    Follow a user (prevents self-follow and duplicate follows)
 * @access  Private
 */
async function followUser(req, res, next) {
  try {
    const targetId = req.params.id;
    const currentId = String(req.user._id);

    if (String(targetId) === currentId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot follow your own account.',
      });
    }

    const targetUser = await User.findById(targetId).select('username fullName followers');
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const alreadyFollowing = targetUser.followers.some((fid) => String(fid) === currentId);
    if (alreadyFollowing) {
      return res.status(409).json({
        success: false,
        message: `You are already following @${targetUser.username}.`,
      });
    }

    const [updatedTarget, updatedCurrent] = await Promise.all([
      User.findByIdAndUpdate(
        targetId,
        { $addToSet: { followers: req.user._id } },
        { new: true }
      ).select('followers following'),
      User.findByIdAndUpdate(
        req.user._id,
        { $addToSet: { following: targetUser._id } },
        { new: true }
      ).select('followers following'),
    ]);

    await createAndEmitNotification(req, {
      recipientId: targetUser._id,
      senderId: req.user._id,
      type: 'follow',
      message: `${req.user.fullName} started following you`,
    });

    return res.status(200).json({
      success: true,
      message: `Now following @${targetUser.username}.`,
      isFollowing: true,
      followersCount: updatedTarget.followers.length,
      currentUserFollowingCount: updatedCurrent.following.length,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   DELETE /api/users/:id/follow
 * @desc    Unfollow a user
 * @access  Private
 */
async function unfollowUser(req, res, next) {
  try {
    const targetId = req.params.id;
    const currentId = String(req.user._id);

    if (String(targetId) === currentId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid operation on your own account.',
      });
    }

    const targetUser = await User.findById(targetId).select('username followers');
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const [updatedTarget, updatedCurrent] = await Promise.all([
      User.findByIdAndUpdate(
        targetId,
        { $pull: { followers: req.user._id } },
        { new: true }
      ).select('followers following'),
      User.findByIdAndUpdate(
        req.user._id,
        { $pull: { following: targetUser._id } },
        { new: true }
      ).select('followers following'),
    ]);

    // Remove stale follow notification if it exists
    await Notification.deleteMany({
      recipient: targetUser._id,
      sender: req.user._id,
      type: 'follow',
    });

    return res.status(200).json({
      success: true,
      message: `Unfollowed @${targetUser.username}.`,
      isFollowing: false,
      followersCount: updatedTarget.followers.length,
      currentUserFollowingCount: updatedCurrent.following.length,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   GET /api/users/:id/followers
 * @desc    List followers of a user
 * @access  Private
 */
async function getFollowers(req, res, next) {
  try {
    const user = await User.findById(req.params.id).populate(
      'followers',
      'fullName username avatar bio isVerified followers'
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const currentIdStr = String(req.user._id);
    const list = (user.followers || []).map((f) => ({
      ...f.toPublicProfile(req.user._id),
      isSelf: String(f._id) === currentIdStr,
    }));

    return res.status(200).json({
      success: true,
      count: list.length,
      users: list,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   GET /api/users/:id/following
 * @desc    List accounts followed by a user
 * @access  Private
 */
async function getFollowing(req, res, next) {
  try {
    const user = await User.findById(req.params.id).populate(
      'following',
      'fullName username avatar bio isVerified followers'
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const currentIdStr = String(req.user._id);
    const list = (user.following || []).map((f) => ({
      ...f.toPublicProfile(req.user._id),
      isSelf: String(f._id) === currentIdStr,
    }));

    return res.status(200).json({
      success: true,
      count: list.length,
      users: list,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  searchUsers,
  getSuggestions,
  getProfile,
  updateProfile,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
};
