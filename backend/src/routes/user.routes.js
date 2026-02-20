const express = require('express');
const userController = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const { uploadAvatar } = require('../middlewares/upload');

const router = express.Router();

// Get all users (admin only)
router.get('/', authenticate, authorize('ADMIN'), userController.getAll);

// Get user by ID
router.get('/:id', authenticate, userController.getById);

// Update user
router.patch('/:id', authenticate, userController.update);

// Update avatar
router.patch('/:id/avatar', authenticate, uploadAvatar.single('avatar'), userController.updateAvatar);

// Update password
router.patch('/:id/password', authenticate, userController.updatePassword);

// Delete user (admin only)
router.delete('/:id', authenticate, authorize('ADMIN'), userController.delete);

module.exports = router;
