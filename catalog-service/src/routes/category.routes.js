const express = require('express');
const categoryController = require('../controllers/category.controller');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

// Public
router.get('/', categoryController.getAll);
router.get('/:id', categoryController.getById);

// Admin only
router.post('/', authenticate, authorize('ADMIN'), categoryController.create);
router.patch('/:id', authenticate, authorize('ADMIN'), categoryController.update);
router.delete('/:id', authenticate, authorize('ADMIN'), categoryController.delete);

module.exports = router;
