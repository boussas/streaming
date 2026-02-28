require('dotenv').config();
const express = require('express');
const cors = require('cors');

const commentRoutes = require('./routes/comment.routes');
const ratingRoutes = require('./routes/rating.routes');
const playlistRoutes = require('./routes/playlist.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/comments', commentRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/playlists', playlistRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Social-Service' }));

// Middleware
app.use(errorHandler);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

const PORT = 3004; // Internal port for Social Service

if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Social Service running on port ${PORT}`);
    });
}

module.exports = app;
