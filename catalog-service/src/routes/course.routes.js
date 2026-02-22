const express = require('express');
const courseController = require('../controllers/course.controller');
const { authenticate, authorize, optionalAuth } = require('../middlewares/auth');
const { uploadThumbnail } = require('../middlewares/upload');

const router = express.Router();

// Public routes
router.get('/', optionalAuth, courseController.getAll);
router.post('/batch', optionalAuth, courseController.getBatchCourses);
router.get('/recent', optionalAuth, courseController.getRecent);
router.get('/:id', optionalAuth, courseController.getById);

// Protected routes
router.post('/', authenticate, authorize('TEACHER', 'ADMIN'), courseController.create);
router.patch('/:id', authenticate, authorize('TEACHER', 'ADMIN'), courseController.update);
router.patch('/:id/thumbnail', authenticate, authorize('TEACHER', 'ADMIN'), uploadThumbnail.single('thumbnail'), courseController.updateThumbnail);
router.delete('/:id', authenticate, authorize('TEACHER', 'ADMIN'), courseController.delete);

// Teacher stats/courses
router.get('/user/teaching', authenticate, authorize('TEACHER', 'ADMIN'), courseController.getMyCourses);

// Get stats summary (admin only)
router.get('/stats/summary', authenticate, authorize('ADMIN'), courseController.getSummary);

module.exports = router;
