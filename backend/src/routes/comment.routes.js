const express = require('express');
const commentController = require('../controllers/comment.controller');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

// Get comments for course
router.get('/course/:courseId', commentController.getByCourse);

// Create comment
router.post('/course/:courseId', authenticate, commentController.create);

// Update comment
router.patch('/:id', authenticate, commentController.update);

// Delete comment
router.delete('/:id', authenticate, commentController.delete);

module.exports = router;
