const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const { safeDeleteUpload } = require('../middleware/upload');
const { broadcast, createAndEmitNotification } = require('../utils/notify');

function formatPost(post, currentUserId, extra = {}) {
  const currentIdStr = String(currentUserId);
  const authorObj = post.author && typeof post.author === 'object' ? post.author : { _id: post.author };
  const likesArr = Array.isArray(post.likes) ? post.likes : [];

  return {
    _id: post._id,
    id: post._id,
    author: {
      _id: authorObj._id,
      fullName: authorObj.fullName,
      username: authorObj.username,
      avatar: authorObj.avatar || '',
      isVerified: Boolean(authorObj.isVerified),
    },
    caption: post.caption || '',
    image: post.image || '',
    location: post.location || '',
    likesCount: likesArr.length,
    isLiked: likesArr.some((id) => String(id._id || id) === currentIdStr),
    commentsCount: post.commentsCount || 0,
    isEdited: Boolean(post.isEdited),
    isOwner: String(authorObj._id) === currentIdStr,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    ...extra,
  };
}

/**
 * @route   GET /api/posts
 * @desc    Get home feed posts (latest first). Supports ?feed=all|following and ?page=&limit=
 * @access  Private
 */
async function getFeed(req, res, next) {
  try {
    const feedType = (req.query.feed || 'all').toLowerCase();
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 50);
    const skip = (page - 1) * limit;

    const filter = {};
    if (feedType === 'following') {
      const followingIds = [...(req.user.following || []), req.user._id];
      filter.author = { $in: followingIds };
    }

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('author', 'fullName username avatar isVerified'),
      Post.countDocuments(filter),
    ]);

    // Fetch up to 2 latest comments preview per post in a clean batch
    const postIds = posts.map((p) => p._id);
    const recentComments = await Comment.find({ post: { $in: postIds } })
      .sort({ createdAt: 1 })
      .populate('author', 'fullName username avatar isVerified');

    const commentsByPost = new Map();
    for (const c of recentComments) {
      const key = String(c.post);
      if (!commentsByPost.has(key)) commentsByPost.set(key, []);
      commentsByPost.get(key).push({
        _id: c._id,
        post: c.post,
        text: c.text,
        author: c.author,
        isOwner: String(c.author?._id || c.author) === String(req.user._id),
        createdAt: c.createdAt,
      });
    }

    const formatted = posts.map((post) => {
      const allComments = commentsByPost.get(String(post._id)) || [];
      return formatPost(post, req.user._id, {
        commentsCount: allComments.length,
        commentsPreview: allComments.slice(-2),
      });
    });

    return res.status(200).json({
      success: true,
      posts: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
        hasMore: skip + posts.length < total,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   GET /api/posts/:id
 * @desc    Get a single post with all comments
 * @access  Private
 */
async function getPostById(req, res, next) {
  try {
    const post = await Post.findById(req.params.id).populate(
      'author',
      'fullName username avatar isVerified'
    );

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found.',
      });
    }

    const comments = await Comment.find({ post: post._id })
      .sort({ createdAt: 1 })
      .populate('author', 'fullName username avatar isVerified');

    const formattedComments = comments.map((c) => ({
      _id: c._id,
      post: c.post,
      text: c.text,
      author: c.author,
      isOwner: String(c.author?._id || c.author) === String(req.user._id),
      createdAt: c.createdAt,
    }));

    return res.status(200).json({
      success: true,
      post: formatPost(post, req.user._id, {
        commentsCount: formattedComments.length,
        comments: formattedComments,
      }),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   POST /api/posts
 * @desc    Create a new post (with uploaded image and/or caption)
 * @access  Private
 */
async function createPost(req, res, next) {
  try {
    const caption = (req.body.caption || '').trim();
    const location = (req.body.location || '').trim();
    const image = req.file ? `/uploads/posts/${req.file.filename}` : '';

    if (!image && !caption) {
      return res.status(400).json({
        success: false,
        message: 'Please add an image or write a caption before publishing.',
      });
    }

    if (caption.length > 2200) {
      if (image) safeDeleteUpload(image);
      return res.status(400).json({
        success: false,
        message: 'Caption cannot exceed 2200 characters.',
      });
    }

    const post = await Post.create({
      author: req.user._id,
      caption,
      location,
      image,
    });

    const populated = await Post.findById(post._id).populate(
      'author',
      'fullName username avatar isVerified'
    );

    const formatted = formatPost(populated, req.user._id, { commentsPreview: [] });

    broadcast(req, 'post:created', {
      postId: formatted._id,
      authorId: String(req.user._id),
      authorUsername: req.user.username,
    });

    return res.status(201).json({
      success: true,
      message: 'Post published successfully!',
      post: formatted,
    });
  } catch (err) {
    if (req.file) {
      safeDeleteUpload(`/uploads/posts/${req.file.filename}`);
    }
    return next(err);
  }
}

/**
 * @route   PUT /api/posts/:id
 * @desc    Edit own post (caption, location, optional new image)
 * @access  Private (owner only)
 */
async function updatePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      if (req.file) safeDeleteUpload(`/uploads/posts/${req.file.filename}`);
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (String(post.author) !== String(req.user._id)) {
      if (req.file) safeDeleteUpload(`/uploads/posts/${req.file.filename}`);
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to edit this post.',
      });
    }

    const nextCaption =
      req.body.caption !== undefined ? req.body.caption.trim() : post.caption;
    const nextLocation =
      req.body.location !== undefined ? req.body.location.trim() : post.location;
    const nextImage = req.file ? `/uploads/posts/${req.file.filename}` : post.image;

    if (!nextCaption && !nextImage) {
      if (req.file) safeDeleteUpload(nextImage);
      return res.status(400).json({
        success: false,
        message: 'Post must have at least a caption or an image.',
      });
    }

    const oldImage = post.image;
    post.caption = nextCaption;
    post.location = nextLocation;
    post.image = nextImage;
    post.isEdited = true;

    await post.save();

    if (req.file && oldImage && oldImage !== nextImage) {
      safeDeleteUpload(oldImage);
    }

    const populated = await Post.findById(post._id).populate(
      'author',
      'fullName username avatar isVerified'
    );

    return res.status(200).json({
      success: true,
      message: 'Post updated successfully.',
      post: formatPost(populated, req.user._id),
    });
  } catch (err) {
    if (req.file) safeDeleteUpload(`/uploads/posts/${req.file.filename}`);
    return next(err);
  }
}

/**
 * @route   DELETE /api/posts/:id
 * @desc    Delete own post (also removes its comments & notifications & uploaded image)
 * @access  Private (owner only)
 */
async function deletePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (String(post.author) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this post.',
      });
    }

    const postImage = post.image;

    await Promise.all([
      Comment.deleteMany({ post: post._id }),
      Notification.deleteMany({ post: post._id }),
      Post.findByIdAndDelete(post._id),
    ]);

    safeDeleteUpload(postImage);

    broadcast(req, 'post:deleted', { postId: String(post._id) });

    return res.status(200).json({
      success: true,
      message: 'Post deleted successfully.',
      postId: post._id,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   POST /api/posts/:id/like
 * @desc    Toggle like/unlike on a post (prevents duplicate likes using atomic $addToSet / $pull)
 * @access  Private
 */
async function toggleLike(req, res, next) {
  try {
    const post = await Post.findById(req.params.id).select('author likes caption');
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const currentIdStr = String(req.user._id);
    const alreadyLiked = post.likes.some((id) => String(id) === currentIdStr);

    let updatedPost;
    let isLiked;

    if (alreadyLiked) {
      updatedPost = await Post.findByIdAndUpdate(
        post._id,
        { $pull: { likes: req.user._id } },
        { new: true }
      ).select('likes');
      isLiked = false;

      await Notification.deleteMany({
        recipient: post.author,
        sender: req.user._id,
        type: 'like',
        post: post._id,
      });
    } else {
      updatedPost = await Post.findByIdAndUpdate(
        post._id,
        { $addToSet: { likes: req.user._id } },
        { new: true }
      ).select('likes');
      isLiked = true;

      await createAndEmitNotification(req, {
        recipientId: post.author,
        senderId: req.user._id,
        type: 'like',
        postId: post._id,
        message: `${req.user.fullName} liked your post`,
      });
    }

    const likesCount = updatedPost.likes.length;

    broadcast(req, 'post:liked', {
      postId: String(post._id),
      likesCount,
      userId: currentIdStr,
      isLiked,
    });

    return res.status(200).json({
      success: true,
      isLiked,
      likesCount,
      message: isLiked ? 'Post liked.' : 'Like removed.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getFeed,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  toggleLike,
};
