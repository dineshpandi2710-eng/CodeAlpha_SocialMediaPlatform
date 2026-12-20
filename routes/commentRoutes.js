const express = require('express');
const router = express.Router();
const { deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/validate');

router.use(protect);
router.delete('/:id', validateObjectId('id'), deleteComment);

module.exports = router;
