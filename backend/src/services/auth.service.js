const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const jwtConfig = require('../config/jwt');
const prisma = require('../config/database');

class AuthService {
    /**
     * Hash a password
     */
    async hashPassword(password) {
        const salt = await bcrypt.genSalt(12);
        return bcrypt.hash(password, salt);
    }

    /**
     * Compare password with hash
     */
    async comparePassword(password, hash) {
        return bcrypt.compare(password, hash);
    }

    /**
     * Generate JWT token
     */
    generateToken(userId, role) {
        return jwt.sign(
            { userId, role },
            jwtConfig.secret,
            { expiresIn: jwtConfig.expiresIn }
        );
    }

    /**
     * Generate refresh token
     */
    generateRefreshToken(userId) {
        return jwt.sign(
            { userId, type: 'refresh' },
            jwtConfig.secret,
            { expiresIn: jwtConfig.refreshExpiresIn }
        );
    }

    /**
     * Register a new user
     */
    async register({ email, password, firstName, lastName, role = 'STUDENT' }) {
        // Check if user exists
        const existingUser = await prisma.user.findUnique({
            where: { email }
        });

        if (existingUser) {
            throw { status: 409, message: 'Email already registered' };
        }

        // Hash password
        const hashedPassword = await this.hashPassword(password);

        // Create user
        const user = await prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                firstName,
                lastName,
                role
            },
            select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                role: true,
                createdAt: true
            }
        });

        // Generate tokens
        const token = this.generateToken(user.id, user.role);
        const refreshToken = this.generateRefreshToken(user.id);

        return { user, token, refreshToken };
    }

    /**
     * Login a user
     */
    async login(email, password) {
        // Find user
        const user = await prisma.user.findUnique({
            where: { email },
            include: {
                _count: {
                    select: { enrollments: true }
                }
            }
        });

        if (!user) {
            throw { status: 401, message: 'Invalid email or password' };
        }

        // Verify password
        const isValid = await this.comparePassword(password, user.password);

        if (!isValid) {
            throw { status: 401, message: 'Invalid email or password' };
        }

        // Generate tokens
        const token = this.generateToken(user.id, user.role);
        const refreshToken = this.generateRefreshToken(user.id);

        return {
            user: {
                id: user.id,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                role: user.role,
                avatar: user.avatar,
                _count: user._count
            },
            token,
            refreshToken
        };
    }

    /**
     * Refresh access token
     */
    async refreshToken(refreshToken) {
        try {
            const decoded = jwt.verify(refreshToken, jwtConfig.secret);

            if (decoded.type !== 'refresh') {
                throw { status: 401, message: 'Invalid refresh token' };
            }

            const user = await prisma.user.findUnique({
                where: { id: decoded.userId },
                select: { id: true, role: true }
            });

            if (!user) {
                throw { status: 401, message: 'User not found' };
            }

            const newToken = this.generateToken(user.id, user.role);
            const newRefreshToken = this.generateRefreshToken(user.id);

            return { token: newToken, refreshToken: newRefreshToken };
        } catch (error) {
            if (error.status) throw error;
            throw { status: 401, message: 'Invalid refresh token' };
        }
    }
}

module.exports = new AuthService();
