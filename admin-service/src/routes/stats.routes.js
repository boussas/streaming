const express = require('express');
const statsController = require('../controllers/stats.controller');
const { authenticate, authorize, optionalAuth } = require('../middlewares/auth');

const router = express.Router();

// Teacher stats
router.get('/teacher', authenticate, authorize('TEACHER', 'ADMIN'), statsController.getTeacherStats);

// Course stats
router.get('/course/:courseId', optionalAuth, statsController.getCourseStats);
router.post('/batch', optionalAuth, statsController.getBatchCourseStats);

// Admin stats
router.get('/global', authenticate, authorize('ADMIN'), statsController.getGlobalStats);

// User watch stats
router.get('/watch', authenticate, statsController.getUserWatchStats);
router.get('/watch/:userId', authenticate, authorize('ADMIN'), statsController.getUserWatchStats);

module.exports = router;
