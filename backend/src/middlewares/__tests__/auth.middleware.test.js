const authMiddleware = require('../auth');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/database');
const jwtConfig = require('../../config/jwt');

// Mock dependencies
jest.mock('jsonwebtoken');
jest.mock('../../config/database', () => ({
    user: {
        findUnique: jest.fn()
    }
}));
jest.mock('../../config/jwt', () => ({
    secret: 'test-secret'
}));

describe('AuthMiddleware', () => {
    let req, res, next;

    beforeEach(() => {
        jest.clearAllMocks();
        req = {
            headers: {},
            user: null
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
    });

    describe('authenticate', () => {
        it('should authenticate user with valid token', async () => {
            const token = 'valid-token';
            const userId = 'user-123';
            const user = { id: userId, role: 'STUDENT' };

            req.headers.authorization = `Bearer ${token}`;
            jwt.verify.mockReturnValue({ userId });
            prisma.user.findUnique.mockResolvedValue(user);

            await authMiddleware.authenticate(req, res, next);

            expect(jwt.verify).toHaveBeenCalledWith(token, jwtConfig.secret);
            expect(prisma.user.findUnique).toHaveBeenCalledWith({
                where: { id: userId },
                select: expect.any(Object)
            });
            expect(req.user).toEqual(user);
            expect(next).toHaveBeenCalled();
        });

        it('should return 401 if no token provided', async () => {
            await authMiddleware.authenticate(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Access token required' }));
            expect(next).not.toHaveBeenCalled();
        });

        it('should return 401 if user not found', async () => {
            req.headers.authorization = 'Bearer valid-token';
            jwt.verify.mockReturnValue({ userId: 'unknown' });
            prisma.user.findUnique.mockResolvedValue(null);

            await authMiddleware.authenticate(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'User not found' }));
        });

        it('should return 401 on TokenExpiredError', async () => {
            req.headers.authorization = 'Bearer expired-token';
            const error = new Error('Expired');
            error.name = 'TokenExpiredError';
            jwt.verify.mockImplementation(() => { throw error; });

            await authMiddleware.authenticate(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Token expired' }));
        });
    });

    describe('authorize', () => {
        it('should call next if user has required role', () => {
            req.user = { role: 'ADMIN' };
            const middleware = authMiddleware.authorize('ADMIN', 'TEACHER');

            middleware(req, res, next);

            expect(next).toHaveBeenCalled();
        });

        it('should return 403 if user does not have required role', () => {
            req.user = { role: 'STUDENT' };
            const middleware = authMiddleware.authorize('ADMIN');

            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Access denied' }));
            expect(next).not.toHaveBeenCalled();
        });

        it('should return 401 if user is not authenticated', () => {
            const middleware = authMiddleware.authorize('ADMIN');

            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Authentication required' }));
        });
    });

    describe('optionalAuth', () => {
        it('should attach user if valid token provided', async () => {
            const token = 'valid-token';
            const userId = 'user-123';
            const user = { id: userId, role: 'STUDENT' };

            req.headers.authorization = `Bearer ${token}`;
            jwt.verify.mockReturnValue({ userId });
            prisma.user.findUnique.mockResolvedValue(user);

            await authMiddleware.optionalAuth(req, res, next);

            expect(req.user).toEqual(user);
            expect(next).toHaveBeenCalled();
        });

        it('should continue without user if no token provided', async () => {
            await authMiddleware.optionalAuth(req, res, next);

            expect(req.user).toBeNull();
            expect(next).toHaveBeenCalled();
        });

        it('should continue without user if token is invalid', async () => {
            req.headers.authorization = 'Bearer invalid-token';
            jwt.verify.mockImplementation(() => { throw new Error('Invalid'); });

            await authMiddleware.optionalAuth(req, res, next);

            expect(req.user).toBeNull();
            expect(next).toHaveBeenCalled();
        });
    });
});
