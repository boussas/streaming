const express = require('express');
const ratingController = require('../controllers/rating.controller');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

// Get ratings for course
router.get('/course/:courseId', ratingController.getByCourse);

// Get user's rating for course
router.get('/course/:courseId/me', authenticate, ratingController.getUserRating);

// Rate course
router.post('/course/:courseId', authenticate, ratingController.rate);

// Delete rating
router.delete('/course/:courseId', authenticate, ratingController.delete);

module.exports = router;
