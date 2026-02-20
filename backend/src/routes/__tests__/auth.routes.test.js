const request = require('supertest');
const app = require('../../app');
const prisma = require('../../config/database');
const bcrypt = require('bcryptjs');

// Mock Prisma
jest.mock('../../config/database', () => ({
    user: {
        findUnique: jest.fn(),
        create: jest.fn(),
    },
}));

// Mock Console to keep output clean
jest.spyOn(console, 'log').mockImplementation(() => { });
jest.spyOn(console, 'error').mockImplementation(() => { });

describe('Auth Integration Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('POST /api/auth/register', () => {
        it('should register a new user successfully', async () => {
            const userData = {
                email: 'test@example.com',
                password: 'password123',
                firstName: 'John',
                lastName: 'Doe',
                role: 'STUDENT'
            };

            // Mock finding existing user (null = user doesn't exist)
            prisma.user.findUnique.mockResolvedValue(null);

            // Mock creating user
            prisma.user.create.mockImplementation((args) => Promise.resolve({
                id: 'user-123',
                ...args.data,
                password: 'hashedpassword'
            }));

            const res = await request(app)
                .post('/api/auth/register')
                .send(userData);

            expect(res.statusCode).toBe(201);
            expect(res.body).toHaveProperty('token');
            expect(res.body.user).toHaveProperty('email', 'test@example.com');
            expect(prisma.user.create).toHaveBeenCalled();
        });

        it('should return 409 if email already exists', async () => {
            const userData = {
                email: 'existing@example.com',
                password: 'password123',
                firstName: 'Jane',
                lastName: 'Doe'
            };

            // Mock finding existing user
            prisma.user.findUnique.mockResolvedValue({ id: 'exists', email: 'existing@example.com' });

            const res = await request(app)
                .post('/api/auth/register')
                .send(userData);

            expect(res.statusCode).toBe(409);
            expect(res.body).toHaveProperty('error', 'Email already registered');
        });
    });

    describe('POST /api/auth/login', () => {
        it('should login successfully with valid credentials', async () => {
            const loginData = {
                email: 'test@example.com',
                password: 'password123'
            };

            const hashedPassword = await bcrypt.hash('password123', 10);

            // Mock finding user
            prisma.user.findUnique.mockResolvedValue({
                id: 'user-123',
                email: 'test@example.com',
                password: hashedPassword,
                firstName: 'John',
                lastName: 'Doe',
                role: 'STUDENT',
                _count: { enrollments: 0 }
            });

            const res = await request(app)
                .post('/api/auth/login')
                .send(loginData);

            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('token');
            expect(res.body.user).toHaveProperty('email', 'test@example.com');
        });

        it('should return 401 for invalid credentials', async () => {
            const loginData = {
                email: 'test@example.com',
                password: 'wrongpassword'
            };

            const hashedPassword = await bcrypt.hash('correctpassword', 10);

            // Mock finding user
            prisma.user.findUnique.mockResolvedValue({
                id: 'user-123',
                email: 'test@example.com',
                password: hashedPassword,
                role: 'STUDENT'
            });

            const res = await request(app)
                .post('/api/auth/login')
                .send(loginData);

            expect(res.statusCode).toBe(401);
            expect(res.body).toHaveProperty('error', 'Invalid email or password'); // Updated to match actual response
        });
    });
});
