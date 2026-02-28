require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const classRoutes = require('./routes/class.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/classes', classRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'IAM-Service' }));

// Middleware
app.use(errorHandler);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

const PORT = 3001; // Internal port for IAM

if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`IAM Service running on port ${PORT}`);
    });
}

module.exports = app;
