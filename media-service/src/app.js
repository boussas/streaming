require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');

const livestreamRoutes = require('./routes/livestream.routes');
const errorHandler = require('./middlewares/errorHandler');
const socketModule = require('./socket');

const path = require('path');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

// Serve HLS chunks directly
app.use('/hls', express.static(path.join(__dirname, '../uploads/hls')));

// Initialize Socket.io
socketModule.init(server);

// Routes
app.use('/api/livestreams', livestreamRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Media-Service' }));

// Middleware
app.use(errorHandler);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

const PORT = 3005; // Internal port for Media Service

if (require.main === module) {
    server.listen(PORT, '0.0.0.0', () => {
        console.log(`Media Service running on port ${PORT}`);
    });
}

module.exports = server;
