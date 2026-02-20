const prisma = require('../config/database');

class CourseController {
    async getAll(req, res, next) {
        try {
            const {
                category,
                search,
                status = 'PUBLISHED',
                page = 1,
                limit = 12
            } = req.query;

            const skip = (parseInt(page) - 1) * parseInt(limit);

            const where = {
                ...(status && { status }),
                ...(category && { category: { slug: category } }),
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
                            select: { id: true, firstName: true, lastName: true, avatar: true }
                        },
                        category: { select: { id: true, name: true, slug: true } },
                        _count: { select: { videos: true, enrollments: true, ratings: true } },
                        ratings: { select: { score: true } }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.course.count({ where })
            ]);

            // Calculate average ratings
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

    async getRecommendations(req, res, next) {
        try {
            const userId = req.user.id;
            const limit = 4;

            // 1. Get user's enrolled courses with their tags and categories
            const userEnrollments = await prisma.enrollment.findMany({
                where: { userId },
                include: {
                    course: {
                        include: {
                            tags: { include: { tag: true } },
                            category: true
                        }
                    }
                }
            });

            const enrolledCourseIds = userEnrollments.map(e => e.courseId);

            // 2. Build Interest Profile (Tag Weights)
            const tagWeights = {};
            const categoryWeights = {};

            userEnrollments.forEach(enrollment => {
                // Weight for Category: 2 points per course
                const catId = enrollment.course.categoryId;
                if (catId) {
                    categoryWeights[catId] = (categoryWeights[catId] || 0) + 2;
                }

                // Weight for Tags: 3 points per course
                enrollment.course.tags.forEach(courseTag => {
                    const tagName = courseTag.tag.name;
                    tagWeights[tagName] = (tagWeights[tagName] || 0) + 3;
                });
            });

            // 3. Find Candidate Courses (Not enrolled, Published)
            // We fetch a bit more than limit to filter/sort effectively
            const candidates = await prisma.course.findMany({
                where: {
                    id: { notIn: enrolledCourseIds },
                    status: 'PUBLISHED'
                },
                include: {
                    teacher: { select: { id: true, firstName: true, lastName: true, avatar: true } },
                    category: { select: { id: true, name: true, slug: true } },
                    tags: { include: { tag: true } },
                    _count: { select: { videos: true, enrollments: true, ratings: true } },
                    ratings: { select: { score: true } }
                },
                take: 50
            });

            // 4. Score Candidates
            const scoredCandidates = candidates.map(course => {
                let score = 0;

                // Category Match
                if (course.categoryId && categoryWeights[course.categoryId]) {
                    score += categoryWeights[course.categoryId];
                }

                // Tag Match
                course.tags.forEach(t => {
                    if (tagWeights[t.tag.name]) {
                        score += tagWeights[t.tag.name];
                    }
                });

                // Popularity Bonus (small factor)
                score += (course._count.enrollments * 0.1);
                score += (course.ratings.reduce((acc, r) => acc + r.score, 0) / (course.ratings.length || 1)) * 0.5;

                return { ...course, relevanceScore: score };
            });

            // 5. Sort by Score and slice
            let recommendations = scoredCandidates
                .sort((a, b) => b.relevanceScore - a.relevanceScore)
                .slice(0, limit);

            // 6. Fallback: If score is 0 or low data, fallback to most popular
            if (recommendations.length < limit || recommendations[0]?.relevanceScore === 0) {
                const popularRefill = scoredCandidates
                    .sort((a, b) => b._count.enrollments - a._count.enrollments)
                    .slice(0, limit);

                // Merge unique (if needed, but simpler to just use popular if not personalized)
                if (Object.keys(tagWeights).length === 0) {
                    recommendations = popularRefill;
                }
            }

            // Calculate ratings for response
            const finalRecommendations = recommendations.map(course => ({
                ...course,
                averageRating: course.ratings.length > 0
                    ? Math.round((course.ratings.reduce((sum, r) => sum + r.score, 0) / course.ratings.length) * 10) / 10
                    : 0,
                ratings: undefined,
                relevanceScore: undefined // internal use
            }));

            res.json({ courses: finalRecommendations });
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const course = await prisma.course.findUnique({
                where: { id: req.params.id },
                include: {
                    teacher: {
                        select: { id: true, firstName: true, lastName: true, avatar: true, bio: true }
                    },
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
                    _count: { select: { enrollments: true, comments: true, ratings: true } },
                    ratings: { select: { score: true } }
                }
            });

            if (!course) {
                return res.status(404).json({ error: 'Course not found' });
            }

            // Check if user is enrolled
            let isEnrolled = false;
            if (req.user) {
                const enrollment = await prisma.enrollment.findUnique({
                    where: {
                        userId_courseId: { userId: req.user.id, courseId: course.id }
                    }
                });
                isEnrolled = !!enrollment;
            }

            const averageRating = course.ratings.length > 0
                ? Math.round((course.ratings.reduce((sum, r) => sum + r.score, 0) / course.ratings.length) * 10) / 10
                : 0;

            res.json({
                course: {
                    ...course,
                    averageRating,
                    isEnrolled,
                    tags: course.tags.map(t => t.tag),
                    ratings: undefined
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
                    teacherId: req.user.id,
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
                    teacher: { select: { id: true, firstName: true, lastName: true } },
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

            // Verify ownership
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
                    teacher: { select: { id: true, firstName: true, lastName: true } },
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

            // Verify ownership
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

    async enroll(req, res, next) {
        try {
            const { id } = req.params;

            // Only students can enroll in courses
            if (req.user.role !== 'STUDENT') {
                return res.status(403).json({ error: 'Seuls les étudiants peuvent s\'inscrire aux cours' });
            }

            const enrollment = await prisma.enrollment.create({
                data: {
                    userId: req.user.id,
                    courseId: id
                }
            });

            res.status(201).json({
                message: 'Enrolled successfully',
                enrollment
            });
        } catch (error) {
            if (error.code === 'P2002') {
                return res.status(400).json({ error: 'Already enrolled in this course' });
            }
            next(error);
        }
    }

    async unenroll(req, res, next) {
        try {
            const { id } = req.params;

            await prisma.enrollment.delete({
                where: {
                    userId_courseId: { userId: req.user.id, courseId: id }
                }
            });

            res.json({ message: 'Unenrolled successfully' });
        } catch (error) {
            next(error);
        }
    }

    async getMyEnrollments(req, res, next) {
        try {
            const enrollments = await prisma.enrollment.findMany({
                where: { userId: req.user.id },
                include: {
                    course: {
                        include: {
                            teacher: { select: { id: true, firstName: true, lastName: true, avatar: true } },
                            category: { select: { id: true, name: true, slug: true } },
                            _count: { select: { videos: true, enrollments: true, ratings: true } },
                            ratings: { select: { score: true } }
                        }
                    }
                },
                orderBy: { enrolledAt: 'desc' }
            });

            const enrollmentsWithRating = enrollments.map(enrollment => {
                const course = enrollment.course;
                const averageRating = course.ratings.length > 0
                    ? Math.round((course.ratings.reduce((sum, r) => sum + r.score, 0) / course.ratings.length) * 10) / 10
                    : 0;

                return {
                    ...enrollment,
                    course: {
                        ...course,
                        averageRating,
                        ratings: undefined
                    }
                };
            });

            res.json({ enrollments: enrollmentsWithRating });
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
                    _count: { select: { videos: true, enrollments: true } }
                },
                orderBy: { createdAt: 'desc' }
            });

            // Flatten tags to match the format expected by the frontend
            const coursesWithTags = courses.map(course => ({
                ...course,
                tags: course.tags.map(t => t.tag)
            }));

            res.json({ courses: coursesWithTags });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new CourseController();
