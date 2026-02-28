const prisma = require('../config/database');
const axios = require('axios');

class CourseController {
    async getAll(req, res, next) {
        try {
            const {
                category,
                categoryId,
                search,
                status,
                page = 1,
                limit = 12
            } = req.query;

            const skip = (parseInt(page) - 1) * parseInt(limit);

            const where = {
                ...(status && { status }),
                ...(category && { category: { slug: category } }),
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
                        category: { select: { id: true, name: true, slug: true } },
                        _count: { select: { videos: true } }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.course.count({ where })
            ]);

            // Enrich with teacher details via API Composition
            let enrichedCourses = courses;
            if (courses.length > 0) {
                try {
                    const teacherIds = [...new Set(courses.map(c => c.teacherId))];
                    const authConfig = req.headers.authorization
                        ? { headers: { Authorization: req.headers.authorization } }
                        : {};

                    const usersRes = await axios.post('http://iam-service:3001/api/users/batch', { userIds: teacherIds }, authConfig);
                    const teachersMap = usersRes.data.users;

                    enrichedCourses = courses.map(c => ({
                        ...c,
                        teacher: teachersMap.find(u => u.id === c.teacherId) || { firstName: 'Enseignant', lastName: 'Inconnu' }
                    }));
                } catch (error) {
                    console.error('Failed to fetch teacher details for courses:', error.message);
                }
            }

            res.json({
                courses: enrichedCourses,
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
            const course = await prisma.course.findUnique({
                where: { id: req.params.id },
                include: {
                    category: true,
                    tags: { include: { tag: true } },
                    videos: {
                        orderBy: { order: 'asc' },
                        select: {
                            id: true,
                            title: true,
                            description: true,
                            duration: true,
                            order: true,
                            hlsPath: true
                        }
                    },
                    _count: { select: { videos: true } }
                }
            });

            if (!course) {
                return res.status(404).json({ error: 'Course not found' });
            }

            // Enrich with teacher details
            let teacher = { firstName: 'Enseignant', lastName: 'Inconnu' };
            try {
                const authConfig = req.headers.authorization
                    ? { headers: { Authorization: req.headers.authorization } }
                    : {};
                const userRes = await axios.post('http://iam-service:3001/api/users/batch', { userIds: [course.teacherId] }, authConfig);
                if (userRes.data.users && userRes.data.users.length > 0) {
                    teacher = userRes.data.users[0];
                }
            } catch (error) {
                console.error('Failed to fetch teacher details for course details:', error.message);
            }

            res.json({
                course: {
                    ...course,
                    teacher,
                    tags: course.tags.map(t => t.tag)
                }
            });
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const { title, description, categoryId, tags } = req.body;

            const course = await prisma.course.create({
                data: {
                    title,
                    description,
                    teacherId: req.user.id, // Comes from JWT
                    categoryId,
                    ...(tags && {
                        tags: {
                            create: tags.map(tagName => ({
                                tag: {
                                    connectOrCreate: {
                                        where: { name: tagName },
                                        create: { name: tagName }
                                    }
                                }
                            }))
                        }
                    })
                },
                include: {
                    category: true
                }
            });

            res.status(201).json({ course });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { title, description, categoryId, status } = req.body;

            const existing = await prisma.course.findFirst({
                where: { id, teacherId: req.user.id }
            });

            if (!existing && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            const course = await prisma.course.update({
                where: { id },
                data: {
                    ...(title && { title }),
                    ...(description && { description }),
                    ...(categoryId && { categoryId }),
                    ...(status && { status }),
                    ...(req.body.tags && {
                        tags: {
                            deleteMany: {},
                            create: req.body.tags.map(tagId => ({
                                tag: {
                                    connectOrCreate: {
                                        where: { name: tagId },
                                        create: { name: tagId }
                                    }
                                }
                            }))
                        }
                    })
                },
                include: {
                    category: true,
                    tags: { include: { tag: true } }
                }
            });

            res.json({ course });
        } catch (error) {
            next(error);
        }
    }

    async updateThumbnail(req, res, next) {
        try {
            const { id } = req.params;

            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded' });
            }

            const thumbnailPath = `/uploads/thumbnails/${req.file.filename}`;

            const course = await prisma.course.update({
                where: { id },
                data: { thumbnail: thumbnailPath },
                select: { id: true, thumbnail: true }
            });

            res.json({ course });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const { id } = req.params;

            const existing = await prisma.course.findFirst({
                where: { id, teacherId: req.user.id }
            });

            if (!existing && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            await prisma.course.delete({ where: { id } });

            res.json({ message: 'Course deleted successfully' });
        } catch (error) {
            next(error);
        }
    }

    async getMyCourses(req, res, next) {
        try {
            const courses = await prisma.course.findMany({
                where: { teacherId: req.user.id },
                include: {
                    category: true,
                    tags: { include: { tag: true } },
                    videos: {
                        orderBy: { order: 'asc' },
                        select: {
                            id: true,
                            title: true,
                            description: true,
                            duration: true,
                            order: true,
                            hlsPath: true
                        }
                    },
                    _count: { select: { videos: true } }
                },
                orderBy: { createdAt: 'desc' }
            });

            const coursesWithTags = courses.map(course => ({
                ...course,
                tags: course.tags.map(t => t.tag)
            }));

            res.json({ courses: coursesWithTags });
        } catch (error) {
            next(error);
        }
    }

    async getSummary(req, res, next) {
        try {
            const [statuses, totalVideos, totalDocuments] = await Promise.all([
                prisma.course.groupBy({
                    by: ['status'],
                    _count: true
                }),
                prisma.video.count(),
                prisma.document.count()
            ]);

            const statusCounts = {
                published: statuses.find(s => s.status === 'PUBLISHED')?._count || 0,
                draft: statuses.find(s => s.status === 'DRAFT')?._count || 0,
                archived: statuses.find(s => s.status === 'ARCHIVED')?._count || 0
            };

            const totalCourses = statusCounts.published + statusCounts.draft + statusCounts.archived;

            res.json({
                totalCourses,
                statuses: statusCounts,
                totalVideos,
                totalDocuments
            });
        } catch (error) {
            next(error);
        }
    }

    async getBatchCourses(req, res, next) {
        try {
            const { courseIds } = req.body;
            if (!Array.isArray(courseIds)) {
                return res.status(400).json({ error: 'courseIds must be an array' });
            }

            const courses = await prisma.course.findMany({
                where: {
                    id: { in: courseIds }
                },
                select: {
                    id: true,
                    title: true,
                    thumbnail: true,
                    status: true,
                    teacherId: true,
                    categoryId: true
                }
            });

            res.json({ courses });
        } catch (error) {
            next(error);
        }
    }

    async getRecent(req, res, next) {
        try {
            const courses = await prisma.course.findMany({
                take: 10,
                orderBy: { createdAt: 'desc' },
                include: {
                    category: { select: { name: true } }
                }
            });
            res.json({ courses });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new CourseController();
