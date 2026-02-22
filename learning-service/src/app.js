require('dotenv').config();
const express = require('express');
const cors = require('cors');

const enrollmentRoutes = require('./routes/enrollment.routes');
const progressRoutes = require('./routes/progress.routes');
const quizRoutes = require('./routes/quiz.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/quizzes', quizRoutes);

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'Learning-Service' }));

// Middleware
app.use(errorHandler);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

const PORT = 3003; // Internal port for Learning Service

if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Learning Service running on port ${PORT}`);
    });
}

module.exports = app;
