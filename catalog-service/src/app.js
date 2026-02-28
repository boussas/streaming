require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const courseRoutes = require('./routes/course.routes');
const categoryRoutes = require('./routes/category.routes');
const documentRoutes = require('./routes/document.routes');
const videoRoutes = require('./routes/video.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Handle static file serving (since monolith is removed)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/hls', express.static(path.join(__dirname, '../uploads/hls')));

// Routes
app.use('/api/courses', courseRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/videos', videoRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Catalog-Service' }));

// Middleware
app.use(errorHandler);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

const PORT = 3002; // Internal port for Catalog

if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Catalog Service running on port ${PORT}`);
    });
}

module.exports = app;
