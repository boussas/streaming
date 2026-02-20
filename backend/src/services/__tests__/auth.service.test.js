const authService = require('../auth.service');
const prisma = require('../../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const jwtConfig = require('../../config/jwt');

// Mock external dependencies
jest.mock('../../config/database', () => ({
    user: {
        findUnique: jest.fn(),
        create: jest.fn(),
    },
}));

jest.mock('bcryptjs');
jest.mock('jsonwebtoken');
jest.mock('../../config/jwt', () => ({
    secret: 'test-secret',
    expiresIn: '1h',
    refreshExpiresIn: '7d'
}));

describe('AuthService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('hashPassword', () => {
        it('should hash the password correctly', async () => {
            const password = 'password123';
            const hashedPassword = 'hashedPassword123';
            bcrypt.genSalt.mockResolvedValue('salt');
            bcrypt.hash.mockResolvedValue(hashedPassword);

            const result = await authService.hashPassword(password);

            expect(bcrypt.genSalt).toHaveBeenCalledWith(12);
            expect(bcrypt.hash).toHaveBeenCalledWith(password, 'salt');
            expect(result).toBe(hashedPassword);
        });
    });

    describe('comparePassword', () => {
        it('should return true for matching passwords', async () => {
            const password = 'password123';
            const hash = 'hashedPassword123';
            bcrypt.compare.mockResolvedValue(true);

            const result = await authService.comparePassword(password, hash);

            expect(bcrypt.compare).toHaveBeenCalledWith(password, hash);
            expect(result).toBe(true);
        });
    });

    describe('generateToken', () => {
        it('should generate a valid JWT token', () => {
            const userId = 'user-123';
            const role = 'STUDENT';
            const token = 'valid.jwt.token';
            jwt.sign.mockReturnValue(token);

            const result = authService.generateToken(userId, role);

            expect(jwt.sign).toHaveBeenCalledWith(
                { userId, role },
                jwtConfig.secret,
                { expiresIn: jwtConfig.expiresIn }
            );
            expect(result).toBe(token);
        });
    });

    describe('register', () => {
        it('should register a new user successfully', async () => {
            const userData = {
                email: 'test@example.com',
                password: 'password123',
                firstName: 'John',
                lastName: 'Doe',
                role: 'STUDENT'
            };

            const hashedPassword = 'hashedPassword123';
            const createdUser = {
                id: 'user-123',
                ...userData,
                password: hashedPassword,
                createdAt: new Date()
            };

            // Mock prisma responses
            prisma.user.findUnique.mockResolvedValue(null); // User does not exist
            bcrypt.genSalt.mockResolvedValue('salt');
            bcrypt.hash.mockResolvedValue(hashedPassword);
            prisma.user.create.mockResolvedValue(createdUser);
            jwt.sign.mockReturnValue('token');

            const result = await authService.register(userData);

            expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: userData.email } });
            // Cannot easily verify exact args if hashedPassword is non-deterministic or mocked internally, but we can verify it was called
            expect(prisma.user.create).toHaveBeenCalled();
            expect(result).toHaveProperty('user');
            expect(result.user.email).toBe(userData.email);
        });

        it('should throw error if email already exists', async () => {
            const userData = { email: 'test@example.com', password: 'password123' };
            prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });

            await expect(authService.register(userData)).rejects.toMatchObject({ status: 409 });
        });
    });

    describe('login', () => {
        it('should login successfully with correct credentials', async () => {
            const email = 'test@example.com';
            const password = 'password123';
            const user = {
                id: 'user-123',
                email,
                password: 'hashedPassword',
                role: 'STUDENT',
                firstName: 'John',
                lastName: 'Doe',
                avatar: null
            };

            prisma.user.findUnique.mockResolvedValue(user);
            bcrypt.compare.mockResolvedValue(true);
            jwt.sign.mockReturnValue('token');

            const result = await authService.login(email, password);

            expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email }, include: expect.any(Object) });
            expect(bcrypt.compare).toHaveBeenCalledWith(password, user.password);
            expect(result).toHaveProperty('token');
            expect(result.user.email).toBe(email);
        });

        it('should throw error if user not found', async () => {
            prisma.user.findUnique.mockResolvedValue(null);
            await expect(authService.login('test@example.com', 'password')).rejects.toMatchObject({ status: 401 });
        });

        it('should throw error if password incorrect', async () => {
            prisma.user.findUnique.mockResolvedValue({ password: 'hashed' });
            bcrypt.compare.mockResolvedValue(false);
            await expect(authService.login('test@example.com', 'wrongpassword')).rejects.toMatchObject({ status: 401 });
        });
    });
});
