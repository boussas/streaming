const prisma = require('../config/database');
const bcrypt = require('bcryptjs');

class AdminController {
    // Get all users with pagination
    async getUsers(req, res, next) {
        try {
            const { role, search, page = 1, limit = 20 } = req.query;
            const skip = (parseInt(page) - 1) * parseInt(limit);

            const where = {
                ...(role && { role }),
                ...(search && {
                    OR: [
                        { email: { contains: search, mode: 'insensitive' } },
                        { firstName: { contains: search, mode: 'insensitive' } },
                        { lastName: { contains: search, mode: 'insensitive' } }
                    ]
                })
            };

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
                        createdAt: true,
                        _count: {
                            select: {
                                enrollments: true,
                                courses: true
                            }
                        }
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

    // Create a new user (teacher or student)
    async createUser(req, res, next) {
        try {
            const { email, password, firstName, lastName, role } = req.body;

            // Validate role
            if (!['STUDENT', 'TEACHER'].includes(role)) {
                return res.status(400).json({ error: 'Le rôle doit être STUDENT ou TEACHER' });
            }

            // Check if email exists
            const existingUser = await prisma.user.findUnique({ where: { email } });
            if (existingUser) {
                return res.status(400).json({ error: 'Cet email est déjà utilisé' });
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 12);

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

            res.status(201).json({
                message: 'Utilisateur créé avec succès',
                user
            });
        } catch (error) {
            next(error);
        }
    }

    // Update user email or password
    async updateUser(req, res, next) {
        try {
            const { id } = req.params;
            const { email, password, firstName, lastName, role } = req.body;

            // Check if user exists
            const existingUser = await prisma.user.findUnique({ where: { id } });
            if (!existingUser) {
                return res.status(404).json({ error: 'Utilisateur non trouvé' });
            }

            // Prevent editing admins
            if (existingUser.role === 'ADMIN' && req.user.id !== id) {
                return res.status(403).json({ error: 'Impossible de modifier un autre administrateur' });
            }

            // Check if new email is already used
            if (email && email !== existingUser.email) {
                const emailExists = await prisma.user.findUnique({ where: { email } });
                if (emailExists) {
                    return res.status(400).json({ error: 'Cet email est déjà utilisé' });
                }
            }

            const updateData = {};
            if (email) updateData.email = email;
            if (firstName) updateData.firstName = firstName;
            if (lastName) updateData.lastName = lastName;
            if (role && ['STUDENT', 'TEACHER'].includes(role)) updateData.role = role;
            if (password) updateData.password = await bcrypt.hash(password, 12);

            const user = await prisma.user.update({
                where: { id },
                data: updateData,
                select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                    role: true,
                    createdAt: true
                }
            });

            res.json({
                message: 'Utilisateur mis à jour avec succès',
                user
            });
        } catch (error) {
            next(error);
        }
    }

    // Delete user
    async deleteUser(req, res, next) {
        try {
            const { id } = req.params;

            const user = await prisma.user.findUnique({ where: { id } });
            if (!user) {
                return res.status(404).json({ error: 'Utilisateur non trouvé' });
            }

            // Prevent deleting admins
            if (user.role === 'ADMIN') {
                return res.status(403).json({ error: 'Impossible de supprimer un administrateur' });
            }

            await prisma.user.delete({ where: { id } });

            res.json({ message: 'Utilisateur supprimé avec succès' });
        } catch (error) {
            next(error);
        }
    }

    // ========= COURSE MANAGEMENT =========

    // Get all courses (admin view - all statuses)
    async getCourses(req, res, next) {
        try {
            const { status, search, categoryId, page = 1, limit = 20 } = req.query;
            const skip = (parseInt(page) - 1) * parseInt(limit);

            const where = {
                ...(status && { status }),
                ...(categoryId && { categoryId }),
                ...(search && {
                    OR: [
                        { title: { contains: search, mode: 'insensitive' } },
                        { description: { contains: search, mode: 'insensitive' } }
                    ]
                })
            };

            const [courses, total] = await Promise.all([
                prisma.course.findMany({
                    where,
                    skip,
                    take: parseInt(limit),
                    include: {
                        teacher: {
                            select: { id: true, firstName: true, lastName: true }
                        },
                        category: { select: { id: true, name: true, slug: true } },
                        _count: { select: { videos: true, enrollments: true, ratings: true } },
                        ratings: { select: { score: true } }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.course.count({ where })
            ]);

            const coursesWithRating = courses.map(course => ({
                ...course,
                averageRating: course.ratings.length > 0
                    ? Math.round((course.ratings.reduce((sum, r) => sum + r.score, 0) / course.ratings.length) * 10) / 10
                    : 0,
                ratings: undefined
            }));

            res.json({
                courses: coursesWithRating,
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

    // Update course status (publish, archive, draft)
    async updateCourseStatus(req, res, next) {
        try {
            const { id } = req.params;
            const { status } = req.body;

            if (!['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(status)) {
                return res.status(400).json({ error: 'Statut invalide' });
            }

            const course = await prisma.course.update({
                where: { id },
                data: { status },
                include: {
                    teacher: { select: { id: true, firstName: true, lastName: true } },
                    category: { select: { id: true, name: true } }
                }
            });

            res.json({ message: 'Statut du cours mis à jour', course });
        } catch (error) {
            if (error.code === 'P2025') {
                return res.status(404).json({ error: 'Cours non trouvé' });
            }
            next(error);
        }
    }

    // Delete course (admin)
    async deleteCourse(req, res, next) {
        try {
            const { id } = req.params;

            const course = await prisma.course.findUnique({ where: { id } });
            if (!course) {
                return res.status(404).json({ error: 'Cours non trouvé' });
            }

            await prisma.course.delete({ where: { id } });

            res.json({ message: 'Cours supprimé avec succès' });
        } catch (error) {
            next(error);
        }
    }

    // ========= MODERATION =========

    // Get all comments (admin moderation)
    async getComments(req, res, next) {
        try {
            const { search, courseId, page = 1, limit = 20 } = req.query;
            const skip = (parseInt(page) - 1) * parseInt(limit);

            const where = {
                ...(courseId && { courseId }),
                ...(search && {
                    content: { contains: search, mode: 'insensitive' }
                })
            };

            const [comments, total] = await Promise.all([
                prisma.comment.findMany({
                    where,
                    skip,
                    take: parseInt(limit),
                    include: {
                        user: { select: { id: true, firstName: true, lastName: true, email: true } },
                        course: { select: { id: true, title: true } }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.comment.count({ where })
            ]);

            res.json({
                comments,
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

    // Delete comment (admin)
    async deleteComment(req, res, next) {
        try {
            const { id } = req.params;

            const comment = await prisma.comment.findUnique({ where: { id } });
            if (!comment) {
                return res.status(404).json({ error: 'Commentaire non trouvé' });
            }

            await prisma.comment.delete({ where: { id } });
            res.json({ message: 'Commentaire supprimé' });
        } catch (error) {
            next(error);
        }
    }

    // Get all ratings (admin moderation)
    async getRatings(req, res, next) {
        try {
            const { courseId, score, page = 1, limit = 20 } = req.query;
            const skip = (parseInt(page) - 1) * parseInt(limit);

            const where = {
                ...(courseId && { courseId }),
                ...(score && { score: parseInt(score) })
            };

            const [ratings, total] = await Promise.all([
                prisma.rating.findMany({
                    where,
                    skip,
                    take: parseInt(limit),
                    include: {
                        user: { select: { id: true, firstName: true, lastName: true, email: true } },
                        course: { select: { id: true, title: true } }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.rating.count({ where })
            ]);

            res.json({
                ratings,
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

    // Delete rating (admin)
    async deleteRating(req, res, next) {
        try {
            const { id } = req.params;

            const rating = await prisma.rating.findUnique({ where: { id } });
            if (!rating) {
                return res.status(404).json({ error: 'Note non trouvée' });
            }

            await prisma.rating.delete({ where: { id } });
            res.json({ message: 'Note supprimée' });
        } catch (error) {
            next(error);
        }
    }

    // ========= ACTIVITY SUPERVISION =========

    async getActivityStats(req, res, next) {
        try {
            // Total platform watch time
            const totalWatch = await prisma.watchHistory.aggregate({
                _sum: { progress: true },
                _count: true
            });

            const totalSeconds = totalWatch._sum.progress || 0;
            const totalHours = Math.floor(totalSeconds / 3600);
            const totalMinutes = Math.floor((totalSeconds % 3600) / 60);

            // Active users (users who have watched at least one video)
            const activeUsersCount = await prisma.watchHistory.groupBy({
                by: ['userId'],
                _count: true
            });

            // Total playlists
            const totalPlaylists = await prisma.playlist.count();

            // Top viewers — users with most watch time
            const userWatchTimes = await prisma.watchHistory.groupBy({
                by: ['userId'],
                _sum: { progress: true },
                _count: true,
                orderBy: { _sum: { progress: 'desc' } },
                take: 15
            });

            // Get user details for top viewers
            const userIds = userWatchTimes.map(u => u.userId);
            const users = await prisma.user.findMany({
                where: { id: { in: userIds } },
                select: { id: true, firstName: true, lastName: true, email: true, role: true }
            });
            const usersMap = users.reduce((acc, u) => { acc[u.id] = u; return acc; }, {});

            const topViewers = userWatchTimes.map(u => {
                const user = usersMap[u.userId];
                const secs = u._sum.progress || 0;
                return {
                    userId: u.userId,
                    firstName: user?.firstName || '',
                    lastName: user?.lastName || '',
                    email: user?.email || '',
                    role: user?.role || '',
                    totalSeconds: secs,
                    hours: Math.floor(secs / 3600),
                    minutes: Math.floor((secs % 3600) / 60),
                    videosWatched: u._count
                };
            });

            // Per-course watch time
            const courseWatchRaw = await prisma.watchHistory.findMany({
                select: {
                    progress: true,
                    video: {
                        select: {
                            course: { select: { id: true, title: true } }
                        }
                    }
                }
            });

            const courseMap = {};
            courseWatchRaw.forEach(wh => {
                const cId = wh.video.course.id;
                if (!courseMap[cId]) {
                    courseMap[cId] = { courseId: cId, title: wh.video.course.title, totalSeconds: 0, viewCount: 0 };
                }
                courseMap[cId].totalSeconds += wh.progress;
                courseMap[cId].viewCount++;
            });

            const courseWatchTimes = Object.values(courseMap)
                .sort((a, b) => b.totalSeconds - a.totalSeconds)
                .slice(0, 15)
                .map(c => ({
                    ...c,
                    hours: Math.floor(c.totalSeconds / 3600),
                    minutes: Math.floor((c.totalSeconds % 3600) / 60)
                }));

            // Recent activity — merge multiple event types
            const [recentWatches, recentCourses, recentVideos, recentPlaylists, recentComments] = await Promise.all([
                // Video watches
                prisma.watchHistory.findMany({
                    take: 15,
                    orderBy: { lastWatched: 'desc' },
                    include: {
                        user: { select: { firstName: true, lastName: true } },
                        video: {
                            select: {
                                title: true,
                                duration: true,
                                course: { select: { title: true } }
                            }
                        }
                    }
                }),
                // Course creations
                prisma.course.findMany({
                    take: 10,
                    orderBy: { createdAt: 'desc' },
                    include: {
                        teacher: { select: { firstName: true, lastName: true } }
                    }
                }),
                // Video uploads
                prisma.video.findMany({
                    take: 10,
                    orderBy: { createdAt: 'desc' },
                    include: {
                        course: {
                            select: {
                                title: true,
                                teacher: { select: { firstName: true, lastName: true } }
                            }
                        }
                    }
                }),
                // Playlist creations
                prisma.playlist.findMany({
                    take: 10,
                    orderBy: { createdAt: 'desc' },
                    include: {
                        user: { select: { firstName: true, lastName: true } },
                        _count: { select: { videos: true } }
                    }
                }),
                // Comments
                prisma.comment.findMany({
                    take: 15,
                    orderBy: { createdAt: 'desc' },
                    include: {
                        user: { select: { firstName: true, lastName: true } },
                        course: { select: { title: true } }
                    }
                })
            ]);

            // Build unified feed
            const feed = [];

            recentWatches.forEach(a => {
                feed.push({
                    type: 'watch',
                    user: `${a.user.firstName} ${a.user.lastName}`,
                    detail: a.video.title,
                    context: a.video.course.title,
                    extra: `${Math.floor(a.progress / 60)}m ${a.progress % 60}s`,
                    completed: a.completed,
                    date: a.lastWatched
                });
            });

            recentCourses.forEach(c => {
                feed.push({
                    type: 'course_created',
                    user: `${c.teacher.firstName} ${c.teacher.lastName}`,
                    detail: c.title,
                    context: c.status,
                    date: c.createdAt
                });
            });

            recentVideos.forEach(v => {
                feed.push({
                    type: 'video_uploaded',
                    user: `${v.course.teacher.firstName} ${v.course.teacher.lastName}`,
                    detail: v.title,
                    context: v.course.title,
                    date: v.createdAt
                });
            });

            recentPlaylists.forEach(p => {
                feed.push({
                    type: 'playlist_created',
                    user: `${p.user.firstName} ${p.user.lastName}`,
                    detail: p.name,
                    context: `${p._count.videos} vidéos`,
                    date: p.createdAt
                });
            });

            recentComments.forEach(c => {
                feed.push({
                    type: 'comment',
                    user: `${c.user.firstName} ${c.user.lastName}`,
                    detail: c.content.length > 60 ? c.content.substring(0, 60) + '...' : c.content,
                    context: c.course.title,
                    date: c.createdAt
                });
            });

            // Sort by date descending, take top 25
            feed.sort((a, b) => new Date(b.date) - new Date(a.date));
            const recentActivity = feed.slice(0, 25);

            res.json({
                activity: {
                    totalWatchTime: { hours: totalHours, minutes: totalMinutes, totalSeconds },
                    totalViews: totalWatch._count,
                    activeUsers: activeUsersCount.length,
                    totalPlaylists,
                    topViewers,
                    courseWatchTimes,
                    recentActivity
                }
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new AdminController();
