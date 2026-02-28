const prisma = require('../config/database');

class EnrollmentController {
    async enroll(req, res, next) {
        try {
            const { courseId } = req.params;

            if (req.user.role !== 'STUDENT') {
                return res.status(403).json({ error: 'Only students can enroll in courses' });
            }

            const enrollment = await prisma.enrollment.create({
                data: {
                    userId: req.user.id,
                    courseId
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
            const { courseId } = req.params;

            await prisma.enrollment.delete({
                where: {
                    userId_courseId: { userId: req.user.id, courseId }
                }
            });

            res.json({ message: 'Unenrolled successfully' });
        } catch (error) {
            next(error);
        }
    }

    async getMyEnrollments(req, res, next) {
        try {
            // Note: Since 'Course' lives in the Catalog Service,
            // we can only return the bare enrollment data (with courseId) here.
            // A fully decoupled frontend will need to fetch course details from Catalog
            // or we'd need an API composition gateway.
            const enrollments = await prisma.enrollment.findMany({
                where: { userId: req.user.id },
                orderBy: { enrolledAt: 'desc' }
            });

            res.json({ enrollments });
        } catch (error) {
            next(error);
        }
    }

    async getEnrollmentStatus(req, res, next) {
        try {
            const { courseId } = req.params;
            const enrollment = await prisma.enrollment.findUnique({
                where: {
                    userId_courseId: { userId: req.user.id, courseId }
                }
            });

            res.json({ isEnrolled: !!enrollment });
        } catch (error) {
            next(error);
        }
    }

    async getCourseCount(req, res, next) {
        try {
            const { courseId } = req.params;
            const count = await prisma.enrollment.count({
                where: { courseId }
            });

            res.json({ count });
        } catch (error) {
            next(error);
        }
    }

    async getBatchStats(req, res, next) {
        try {
            const { courseIds } = req.body;

            if (!Array.isArray(courseIds)) {
                return res.status(400).json({ error: 'courseIds must be an array' });
            }

            const stats = await Promise.all(
                courseIds.map(async (courseId) => {
                    const count = await prisma.enrollment.count({
                        where: { courseId }
                    });
                    return { courseId, enrollmentCount: count };
                })
            );

            res.json({ stats });
        } catch (error) {
            next(error);
        }
    }

    async getSummary(req, res, next) {
        try {
            const [quizzesCount, watchStats] = await Promise.all([
                prisma.quiz.count(),
                prisma.watchHistory.aggregate({
                    _sum: { progress: true },
                    _count: { _all: true },
                    where: { completed: true }
                })
            ]);

            // Total watch time across all history
            const totalWatchTimeRes = await prisma.watchHistory.aggregate({
                _sum: { progress: true }
            });

            res.json({
                totalQuizzes: quizzesCount,
                totalWatchTime: totalWatchTimeRes._sum?.progress || 0,
                totalWatchedVideos: watchStats._count?._all || 0
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new EnrollmentController();
