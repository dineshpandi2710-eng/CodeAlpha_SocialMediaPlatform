const Comment = require('../models/Comment');
const Post = require('../models/Post');
const Notification = require('../models/Notification');
const { broadcast, createAndEmitNotification } = require('../utils/notify');

/**
 * @route   GET /api/posts/:postId/comments
 * @desc    Get all comments for a post
 * @access  Private
 */
async function getComments(req, res, next) {
  try {
    const postExists = await Post.exists({ _id: req.params.postId });
    if (!postExists) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const comments = await Comment.find({ post: req.params.postId })
      .sort({ createdAt: 1 })
      .populate('author', 'fullName username avatar isVerified');

    const currentIdStr = String(req.user._id);
    const formatted = comments.map((c) => ({
      _id: c._id,
      post: c.post,
      text: c.text,
      author: c.author,
      isOwner: String(c.author?._id || c.author) === currentIdStr,
      createdAt: c.createdAt,
    }));

    return res.status(200).json({
      success: true,
      count: formatted.length,
      comments: formatted,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   POST /api/posts/:postId/comments
 * @desc    Add a comment to a post
 * @access  Private
 */
async function addComment(req, res, next) {
  try {
    const post = await Post.findById(req.params.postId).select('author commentsCount');
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const comment = await Comment.create({
      post: post._id,
      author: req.user._id,
      text: req.body.text.trim(),
    });

    const updatedCount = await Comment.countDocuments({ post: post._id });
    await Post.findByIdAndUpdate(post._id, { commentsCount: updatedCount });

    const populated = await Comment.findById(comment._id).populate(
      'author',
      'fullName username avatar isVerified'
    );

    const formatted = {
      _id: populated._id,
      post: populated.post,
      text: populated.text,
      author: populated.author,
      isOwner: true,
      createdAt: populated.createdAt,
    };

    const preview =
      populated.text.length > 60 ? `${populated.text.slice(0, 60)}…` : populated.text;

    await createAndEmitNotification(req, {
      recipientId: post.author,
      senderId: req.user._id,
      type: 'comment',
      postId: post._id,
      commentId: populated._id,
      message: `${req.user.fullName} commented: "${preview}"`,
    });

    broadcast(req, 'post:commented', {
      postId: String(post._id),
      commentsCount: updatedCount,
      comment: {
        ...formatted,
        isOwner: false,
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Comment added.',
      comment: formatted,
      commentsCount: updatedCount,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * @route   DELETE /api/comments/:id
 * @desc    Delete own comment
 * @access  Private (owner only)
 */
async function deleteComment(req, res, next) {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found.' });
    }

    if (String(comment.author) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this comment.',
      });
    }

    const postId = comment.post;
    await Promise.all([
      Comment.findByIdAndDelete(comment._id),
      Notification.deleteMany({ comment: comment._id }),
    ]);

    const updatedCount = await Comment.countDocuments({ post: postId });
    await Post.findByIdAndUpdate(postId, { commentsCount: updatedCount });

    broadcast(req, 'post:commentDeleted', {
      postId: String(postId),
      commentId: String(comment._id),
      commentsCount: updatedCount,
    });

    return res.status(200).json({
      success: true,
      message: 'Comment deleted.',
      commentId: comment._id,
      postId,
      commentsCount: updatedCount,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getComments, addComment, deleteComment };
