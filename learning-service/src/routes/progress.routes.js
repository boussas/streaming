const express = require('express');
const progressController = require('../controllers/progress.controller');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

router.get('/history/recent', progressController.getRecentHistory);
router.get('/video/:videoId', authenticate, progressController.getProgress);
router.post('/video/:videoId', authenticate, progressController.updateProgress);

module.exports = router;
