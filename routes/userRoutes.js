const express = require('express');
const router = express.Router();
const {
  searchUsers,
  getSuggestions,
  getProfile,
  updateProfile,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const { uploadAvatarImage } = require('../middleware/upload');
const {
  validateObjectId,
  updateProfileValidation,
  searchValidation,
} = require('../middleware/validate');

router.use(protect);

router.get('/search', searchValidation, searchUsers);
router.get('/suggestions', getSuggestions);
router.put('/profile', uploadAvatarImage, updateProfileValidation, updateProfile);

router.post('/:id/follow', validateObjectId('id'), followUser);
router.delete('/:id/follow', validateObjectId('id'), unfollowUser);
router.get('/:id/followers', validateObjectId('id'), getFollowers);
router.get('/:id/following', validateObjectId('id'), getFollowing);

router.get('/:identifier', getProfile);

module.exports = router;
