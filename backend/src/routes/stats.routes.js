const express = require('express');
const statsController = require('../controllers/stats.controller');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

// Teacher stats
router.get('/teacher', authenticate, authorize('TEACHER', 'ADMIN'), statsController.getTeacherStats);
router.get('/course/:courseId', authenticate, authorize('TEACHER', 'ADMIN'), statsController.getCourseStats);

// Admin stats
router.get('/global', authenticate, authorize('ADMIN'), statsController.getGlobalStats);

// User watch stats
router.get('/watch', authenticate, statsController.getUserWatchStats);
router.get('/watch/:userId', authenticate, authorize('ADMIN'), statsController.getUserWatchStats);

module.exports = router;
