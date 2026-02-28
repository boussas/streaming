const express = require('express');
const playlistController = require('../controllers/playlist.controller');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

// Get stats summary (admin only)
router.get('/stats/summary', authenticate, authorize('ADMIN'), playlistController.getSummary);

// Get user's playlists
router.get('/', authenticate, playlistController.getAll);

// Get playlist by ID
router.get('/:id', authenticate, playlistController.getById);

// Create playlist
router.post('/', authenticate, playlistController.create);

// Update playlist
router.patch('/:id', authenticate, playlistController.update);

// Delete playlist
router.delete('/:id', authenticate, playlistController.delete);

// Add video to playlist
router.post('/:id/videos', authenticate, playlistController.addVideo);

// Remove video from playlist
router.delete('/:id/videos/:videoId', authenticate, playlistController.removeVideo);

module.exports = router;
