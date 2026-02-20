const prisma = require('../config/database');
const authService = require('../services/auth.service');

class UserController {
    async getAll(req, res, next) {
        try {
            const { role, page = 1, limit = 10 } = req.query;
            const skip = (parseInt(page) - 1) * parseInt(limit);

            const where = role ? { role: role.toUpperCase() } : {};

            const [users, total] = await Promise.all([
                prisma.user.findMany({
                    where,
                    skip,
                    take: parseInt(limit),
                    select: {
                        id: true,
                        email: true,
                        firstName: true,
                        lastName: true,
                        role: true,
                        avatar: true,
                        createdAt: true
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.user.count({ where })
            ]);

            res.json({
                users,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / parseInt(limit))
                }
            });
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const user = await prisma.user.findUnique({
                where: { id: req.params.id },
                select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                    role: true,
                    avatar: true,
                    bio: true,
                    createdAt: true,
                    _count: {
                        select: {
                            courses: true,
                            enrollments: true
                        }
                    }
                }
            });

            if (!user) {
                return res.status(404).json({ error: 'User not found' });
            }

            res.json({ user });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { firstName, lastName, bio } = req.body;

            // Only allow users to update their own profile (unless admin)
            if (req.user.id !== id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            const user = await prisma.user.update({
                where: { id },
                data: {
                    ...(firstName && { firstName }),
                    ...(lastName && { lastName }),
                    ...(bio !== undefined && { bio })
                },
                select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                    role: true,
                    avatar: true,
                    bio: true
                }
            });

            res.json({ user });
        } catch (error) {
            next(error);
        }
    }

    async updateAvatar(req, res, next) {
        try {
            const { id } = req.params;

            if (req.user.id !== id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            const avatarPath = `/uploads/avatars/${req.file.filename}`;

            const user = await prisma.user.update({
                where: { id },
                data: { avatar: avatarPath },
                select: {
                    id: true,
                    avatar: true
                }
            });

            res.json({ user });
        } catch (error) {
            next(error);
        }
    }

    async updatePassword(req, res, next) {
        try {
            const { id } = req.params;
            const { currentPassword, newPassword } = req.body;

            if (req.user.id !== id) {
                return res.status(403).json({ error: 'Access denied' });
            }

            const user = await prisma.user.findUnique({ where: { id } });

            const isValid = await authService.comparePassword(currentPassword, user.password);
            if (!isValid) {
                return res.status(400).json({ error: 'Current password is incorrect' });
            }

            const hashedPassword = await authService.hashPassword(newPassword);

            await prisma.user.update({
                where: { id },
                data: { password: hashedPassword }
            });

            res.json({ message: 'Password updated successfully' });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const { id } = req.params;

            await prisma.user.delete({ where: { id } });

            res.json({ message: 'User deleted successfully' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new UserController();
