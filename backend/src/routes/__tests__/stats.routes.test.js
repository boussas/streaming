const request = require('supertest');
const app = require('../../app');
const prisma = require('../../config/database');
const jwt = require('jsonwebtoken');
const jwtConfig = require('../../config/jwt');

// Mock Prisma
jest.mock('../../config/database', () => ({
    user: {
        count: jest.fn(),
        groupBy: jest.fn(),
        findUnique: jest.fn(),
    },
    course: {
        count: jest.fn(),
        groupBy: jest.fn(),
    },
    video: { count: jest.fn() },
    enrollment: {
        count: jest.fn(),
        findMany: jest.fn(),
    },
    playlist: { count: jest.fn() },
    quiz: { count: jest.fn() },
    document: { count: jest.fn() },
    watchHistory: { aggregate: jest.fn() },
}));

// Mock Console
jest.spyOn(console, 'log').mockImplementation(() => { });
jest.spyOn(console, 'error').mockImplementation(() => { });

describe('Stats Integration Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /api/stats/global', () => {
        it('should deny access without token (401)', async () => {
            const res = await request(app).get('/api/stats/global');
            expect(res.statusCode).toBe(401);
        });

        it('should deny access for non-admin user (403)', async () => {
            const userId = 'student-123';
            const token = jwt.sign({ userId, role: 'STUDENT' }, jwtConfig.secret);

            prisma.user.findUnique.mockResolvedValue({
                id: userId,
                role: 'STUDENT',
                email: 'student@example.com'
            });

            const res = await request(app)
                .get('/api/stats/global')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(403);
        });

        it('should return global stats for Admin', async () => {
            const adminId = 'admin-123';
            const token = jwt.sign({ userId: adminId, role: 'ADMIN' }, jwtConfig.secret);

            // Mock User lookup
            prisma.user.findUnique.mockResolvedValue({
                id: adminId,
                role: 'ADMIN',
                email: 'admin@example.com'
            });

            // Mock Counts
            prisma.user.count.mockResolvedValue(10);
            prisma.course.count.mockResolvedValue(5);
            prisma.video.count.mockResolvedValue(20);
            prisma.enrollment.count.mockResolvedValue(15);
            prisma.playlist.count.mockResolvedValue(2);
            prisma.quiz.count.mockResolvedValue(3);
            prisma.document.count.mockResolvedValue(4);

            // Mock GroupBy
            prisma.user.groupBy.mockResolvedValue([
                { role: 'STUDENT', _count: 8 },
                { role: 'TEACHER', _count: 2 }
            ]);
            prisma.course.groupBy.mockResolvedValue([
                { status: 'PUBLISHED', _count: 4 },
                { status: 'DRAFT', _count: 1 }
            ]);

            // Mock Recent Enrollments
            prisma.enrollment.findMany.mockResolvedValue([]);

            // Mock Watch History
            prisma.watchHistory.aggregate.mockResolvedValue({
                _sum: { progress: 3600 },
                _count: 50
            });

            const res = await request(app)
                .get('/api/stats/global')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.stats).toHaveProperty('totalUsers', 10);
            expect(res.body.stats).toHaveProperty('totalCourses', 5);
            expect(res.body.stats).toHaveProperty('usersByRole');
            expect(res.body.stats.usersByRole).toHaveProperty('student', 8);
        });
    });
});
