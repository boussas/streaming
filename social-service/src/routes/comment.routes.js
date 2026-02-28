const express = require('express');
const commentController = require('../controllers/comment.controller');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

// Get all comments (admin only)
router.get('/', authenticate, authorize('ADMIN'), commentController.getAll);

// Get recent comments
router.get('/recent', commentController.getRecent);

// Get comments for video
router.get('/video/:videoId', commentController.getByVideo);

// Create comment
router.post('/video/:videoId', authenticate, commentController.create);

// Update comment
router.patch('/:id', authenticate, commentController.update);

// Delete comment
router.delete('/:id', authenticate, commentController.delete);

module.exports = router;
