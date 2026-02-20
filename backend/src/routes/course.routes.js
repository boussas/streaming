const express = require('express');
const courseController = require('../controllers/course.controller');
const { authenticate, authorize, optionalAuth } = require('../middlewares/auth');
const { uploadThumbnail } = require('../middlewares/upload');

const router = express.Router();

// Public routes
router.get('/', optionalAuth, courseController.getAll);
router.get('/recommendations', authenticate, courseController.getRecommendations);
router.get('/:id', optionalAuth, courseController.getById);

// Protected routes
router.post('/', authenticate, authorize('TEACHER', 'ADMIN'), courseController.create);
router.patch('/:id', authenticate, authorize('TEACHER', 'ADMIN'), courseController.update);
router.patch('/:id/thumbnail', authenticate, authorize('TEACHER', 'ADMIN'), uploadThumbnail.single('thumbnail'), courseController.updateThumbnail);
router.delete('/:id', authenticate, authorize('TEACHER', 'ADMIN'), courseController.delete);

// Enrollment
router.post('/:id/enroll', authenticate, courseController.enroll);
router.delete('/:id/enroll', authenticate, courseController.unenroll);
router.get('/user/enrollments', authenticate, courseController.getMyEnrollments);
router.get('/user/teaching', authenticate, authorize('TEACHER', 'ADMIN'), courseController.getMyCourses);

module.exports = router;
