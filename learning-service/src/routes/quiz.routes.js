const express = require('express');
const quizController = require('../controllers/quiz.controller');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

// Student routes
router.get('/my-results', authenticate, quizController.getMyResults);

// Get quizzes for a course
router.get('/course/:courseId', authenticate, quizController.getByCourse);

// Get quiz by ID
router.get('/:id', authenticate, quizController.getById);

// Submit quiz answers
router.post('/:id/submit', authenticate, quizController.submit);

// Reset quiz attempt
router.post('/:id/reset', authenticate, quizController.reset);

// Teacher routes
router.post('/course/:courseId', authenticate, authorize('TEACHER', 'ADMIN'), quizController.create);
router.patch('/:id', authenticate, authorize('TEACHER', 'ADMIN'), quizController.update);
router.delete('/:id', authenticate, authorize('TEACHER', 'ADMIN'), quizController.delete);

// Question management
router.post('/:id/questions', authenticate, authorize('TEACHER', 'ADMIN'), quizController.addQuestion);
router.delete('/questions/:questionId', authenticate, authorize('TEACHER', 'ADMIN'), quizController.deleteQuestion);

module.exports = router;
