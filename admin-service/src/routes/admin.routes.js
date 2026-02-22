const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middlewares/auth');

// All routes require admin authentication
router.use(authenticate);
router.use(authorize('ADMIN'));

// User management
router.get('/users', adminController.getUsers);
router.post('/users', adminController.createUser);
router.patch('/users/:id', adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);

// Course management
router.get('/courses', adminController.getCourses);
router.patch('/courses/:id/status', adminController.updateCourseStatus);
router.delete('/courses/:id', adminController.deleteCourse);

// Moderation
router.get('/comments', adminController.getComments);
router.delete('/comments/:id', adminController.deleteComment);
router.get('/ratings', adminController.getRatings);
router.delete('/ratings/:id', adminController.deleteRating);

// Activity supervision
router.get('/activity', adminController.getActivityStats);

module.exports = router;
