const prisma = require('../config/database');

class RatingController {
    async getAll(req, res, next) {
        try {
            const ratings = await prisma.rating.findMany({
                orderBy: { createdAt: 'desc' }
            });
            res.json({ ratings });
        } catch (error) {
            next(error);
        }
    }

    async getByCourse(req, res, next) {
        try {
            const { courseId } = req.params;

            const ratings = await prisma.rating.findMany({
                where: { courseId }
            });

            const average = ratings.length > 0
                ? Math.round((ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length) * 10) / 10
                : 0;

            const distribution = [1, 2, 3, 4, 5].map(score => ({
                score,
                count: ratings.filter(r => r.score === score).length
            }));

            res.json({
                average,
                total: ratings.length,
                distribution,
                ratings // In a decoupled app, frontend composites this with IAM user data if needed
            });
        } catch (error) {
            next(error);
        }
    }

    async getUserRating(req, res, next) {
        try {
            const { courseId } = req.params;

            const rating = await prisma.rating.findUnique({
                where: {
                    userId_courseId: { userId: req.user.id, courseId }
                }
            });

            res.json({ rating: rating?.score || null });
        } catch (error) {
            next(error);
        }
    }

    async rate(req, res, next) {
        try {
            const { courseId } = req.params;
            const { score, review } = req.body;

            if (score < 1 || score > 5) {
                return res.status(400).json({ error: 'Score must be between 1 and 5' });
            }

            const rating = await prisma.rating.upsert({
                where: {
                    userId_courseId: { userId: req.user.id, courseId }
                },
                update: { score, review },
                create: {
                    score,
                    review,
                    userId: req.user.id,
                    courseId
                }
            });

            res.json({ rating });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const { courseId } = req.params;

            await prisma.rating.delete({
                where: {
                    userId_courseId: { userId: req.user.id, courseId }
                }
            });

            res.json({ message: 'Rating removed' });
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
                    const ratings = await prisma.rating.findMany({
                        where: { courseId }
                    });

                    const average = ratings.length > 0
                        ? Math.round((ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length) * 10) / 10
                        : 0;

                    return { courseId, averageRating: average, totalRatings: ratings.length };
                })
            );

            res.json({ stats });
        } catch (error) {
            next(error);
        }
    }

    async getRecent(req, res, next) {
        try {
            const ratings = await prisma.rating.findMany({
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
            res.json({ ratings });
        } catch (error) {
            next(error);
        }
    }

    async deleteById(req, res, next) {
        try {
            const { id } = req.params;
            await prisma.rating.delete({
                where: { id }
            });
            res.json({ message: 'Rating deleted successfully' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new RatingController();
