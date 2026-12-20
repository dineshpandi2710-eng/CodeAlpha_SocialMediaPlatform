const express = require('express');
const router = express.Router();
const {
  getFeed,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  toggleLike,
} = require('../controllers/postController');
const { getComments, addComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const { uploadPostImage } = require('../middleware/upload');
const {
  validateObjectId,
  updatePostValidation,
  commentValidation,
} = require('../middleware/validate');

router.use(protect);

router.get('/', getFeed);
router.post('/', uploadPostImage, createPost);

router.get('/:id', validateObjectId('id'), getPostById);
router.put('/:id', validateObjectId('id'), uploadPostImage, updatePostValidation, updatePost);
router.delete('/:id', validateObjectId('id'), deletePost);

router.post('/:id/like', validateObjectId('id'), toggleLike);

router.get('/:postId/comments', validateObjectId('postId'), getComments);
router.post('/:postId/comments', validateObjectId('postId'), commentValidation, addComment);

module.exports = router;
