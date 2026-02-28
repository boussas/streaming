require('dotenv').config();
const express = require('express');
const cors = require('cors');

const adminRoutes = require('./routes/admin.routes');
const statsRoutes = require('./routes/stats.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/admin', adminRoutes);
app.use('/api/stats', statsRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Admin-Service' }));

// Middleware
app.use(errorHandler);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

const PORT = 3006; // Internal port for Admin Service

if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Admin Service running on port ${PORT}`);
    });
}

module.exports = app;
