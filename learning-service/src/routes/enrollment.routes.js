const express = require('express');
const enrollmentController = require('../controllers/enrollment.controller');
const { authenticate, authorize, optionalAuth } = require('../middlewares/auth');

const router = express.Router();

// User enrollments
router.get('/my', authenticate, enrollmentController.getMyEnrollments);
router.post('/course/:courseId', authenticate, enrollmentController.enroll);
router.delete('/course/:courseId', authenticate, enrollmentController.unenroll);
router.get('/course/:courseId/status', authenticate, enrollmentController.getEnrollmentStatus);
router.get('/course/:courseId/count', optionalAuth, enrollmentController.getCourseCount);
router.post('/stats', optionalAuth, enrollmentController.getBatchStats);

// Get stats summary (admin only)
router.get('/stats/summary', authenticate, authorize('ADMIN'), enrollmentController.getSummary);

module.exports = router;
