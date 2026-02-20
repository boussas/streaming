const express = require('express');
const router = express.Router();
const classController = require('../controllers/class.controller');
const { authenticate, authorize } = require('../middlewares/auth');

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('ADMIN'));

// Class CRUD
router.get('/', classController.getAll);
router.get('/unassigned-students', classController.getUnassignedStudents);
router.get('/:id', classController.getById);
router.post('/', classController.create);
router.patch('/:id', classController.update);
router.delete('/:id', classController.delete);

// Student management
router.post('/:id/students', classController.addStudent);
router.delete('/:id/students/:studentId', classController.removeStudent);

module.exports = router;
