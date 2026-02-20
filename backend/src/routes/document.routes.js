const express = require('express');
const documentController = require('../controllers/document.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const { uploadDocument } = require('../middlewares/upload');

const router = express.Router();

// Get documents for a course
router.get('/course/:courseId', authenticate, documentController.getByCourse);

// Upload document to course
router.post('/course/:courseId', authenticate, authorize('TEACHER', 'ADMIN'), uploadDocument.single('document'), documentController.upload);

// Update document
router.patch('/:id', authenticate, authorize('TEACHER', 'ADMIN'), documentController.update);

// Delete document
router.delete('/:id', authenticate, authorize('TEACHER', 'ADMIN'), documentController.delete);

module.exports = router;
