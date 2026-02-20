const request = require('supertest');
const app = require('../../app');
const prisma = require('../../config/database');
const jwt = require('jsonwebtoken');
const jwtConfig = require('../../config/jwt');

// Mock Prisma
jest.mock('../../config/database', () => ({
    category: {
        findMany: jest.fn(),
        create: jest.fn(),
    },
    user: {
        findUnique: jest.fn(),
    }
}));

// Mock Console
jest.spyOn(console, 'log').mockImplementation(() => { });
jest.spyOn(console, 'error').mockImplementation(() => { });

describe('Category Integration Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /api/categories', () => {
        it('should return all categories (Public)', async () => {
            const categories = [{ id: 1, name: 'Web Dev', slug: 'web-dev' }];
            prisma.category.findMany.mockResolvedValue(categories);

            const res = await request(app).get('/api/categories');

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('categories');
            expect(res.body.categories).toHaveLength(1);
            expect(prisma.category.findMany).toHaveBeenCalled();
        });
    });

    describe('POST /api/categories', () => {
        it('should deny access without token (401)', async () => {
            const res = await request(app)
                .post('/api/categories')
                .send({ name: 'New Category' });

            expect(res.statusCode).toBe(401);
        });

        it('should create category with Admin token', async () => {
            // Generate Admin Token
            const adminId = 'admin-123';
            const token = jwt.sign({ userId: adminId, role: 'ADMIN' }, jwtConfig.secret);

            // Mock User lookup for middleware
            prisma.user.findUnique.mockResolvedValue({
                id: adminId,
                role: 'ADMIN',
                email: 'admin@example.com'
            });

            // Mock Category creation
            prisma.category.create.mockResolvedValue({
                id: 'cat-1',
                name: 'New Admin Category',
                slug: 'new-admin-category'
            });

            const res = await request(app)
                .post('/api/categories')
                .set('Authorization', `Bearer ${token}`)
                .send({ name: 'New Admin Category' });

            expect(res.statusCode).toBe(201);
            expect(res.body.category).toHaveProperty('name', 'New Admin Category');
        });

        it('should deny access for non-admin user (403)', async () => {
            // Generate Student Token
            const userId = 'student-123';
            const token = jwt.sign({ userId, role: 'STUDENT' }, jwtConfig.secret);

            // Mock User lookup
            prisma.user.findUnique.mockResolvedValue({
                id: userId,
                role: 'STUDENT',
                email: 'student@example.com'
            });

            const res = await request(app)
                .post('/api/categories')
                .set('Authorization', `Bearer ${token}`)
                .send({ name: 'Illegal Category' });

            expect(res.statusCode).toBe(403);
        });
    });
});
