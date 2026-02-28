const express = require('express');
const { body } = require('express-validator');
const classController = require('../controllers/class.controller');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

// Validation middleware
const validateClass = [
    body('name').trim().notEmpty().withMessage('Class name is required')
];

// All routes require authentication
router.use(authenticate);

// Admin and teachers can read class structure
router.get('/', authorize('ADMIN', 'TEACHER'), classController.getAll);
router.get('/unassigned-students', authorize('ADMIN', 'TEACHER'), classController.getUnassignedStudents);
router.get('/:id', authorize('ADMIN', 'TEACHER'), classController.getById);

// Admin strictly handles modification
router.post('/', authorize('ADMIN'), validateClass, classController.create);
router.patch('/:id', authorize('ADMIN'), classController.update);
router.delete('/:id', authorize('ADMIN'), classController.delete);
router.post('/:classId/students', authorize('ADMIN'), classController.addStudent);
router.delete('/:classId/students/:studentId', authorize('ADMIN'), classController.removeStudent);

module.exports = router;
