const express = require('express');
const router = express.Router();
const livestreamController = require('../controllers/livestream.controller');
const { authenticate, authorize } = require('../middlewares/auth');

// Public routes (accessible without login)
router.get('/', livestreamController.getAll);
router.get('/:id', livestreamController.getById);

// Authenticated routes
router.use(authenticate);

// Teacher's own streams
router.get('/my', livestreamController.getMy);

// CRUD - creation restricted to teachers/admins
router.post('/', authorize('TEACHER', 'ADMIN'), livestreamController.create);
router.patch('/:id', livestreamController.update);
router.delete('/:id', livestreamController.delete);

module.exports = router;
