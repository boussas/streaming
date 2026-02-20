const express = require('express');
const videoController = require('../controllers/video.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const { uploadVideo } = require('../middlewares/upload');

const router = express.Router();

// Get video by ID
router.get('/:id', authenticate, videoController.getById);

// Upload video to course
router.post('/course/:courseId', authenticate, authorize('TEACHER', 'ADMIN'), uploadVideo.single('video'), videoController.upload);

// Update video
router.patch('/:id', authenticate, authorize('TEACHER', 'ADMIN'), videoController.update);

// Delete video
router.delete('/:id', authenticate, authorize('TEACHER', 'ADMIN'), videoController.delete);

// Reorder videos in course
router.patch('/course/:courseId/reorder', authenticate, authorize('TEACHER', 'ADMIN'), videoController.reorder);

// Progress tracking
router.get('/:id/progress', authenticate, videoController.getProgress);
router.post('/:id/progress', authenticate, videoController.updateProgress);

module.exports = router;
