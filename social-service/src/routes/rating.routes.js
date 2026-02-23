const express = require('express');
const ratingController = require('../controllers/rating.controller');
const { authenticate, optionalAuth, authorize } = require('../middlewares/auth');

const router = express.Router();

// Get all ratings (admin only)
router.get('/', authenticate, authorize('ADMIN'), ratingController.getAll);

// Get recent ratings
router.get('/recent', ratingController.getRecent);

// Get ratings for course
router.get('/course/:courseId', ratingController.getByCourse);

// Get user's rating for course
router.get('/course/:courseId/me', authenticate, ratingController.getUserRating);

// Rate course
router.post('/course/:courseId', authenticate, ratingController.rate);

// Delete rating by ID (admin only)
router.delete('/:id', authenticate, authorize('ADMIN'), ratingController.deleteById);

// Delete user's own rating
router.delete('/course/:courseId', authenticate, ratingController.delete);

// Batch stats
router.post('/stats', optionalAuth, ratingController.getBatchStats);

module.exports = router;
