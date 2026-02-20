const prisma = require('../config/database');

class RatingController {
    async getByCourse(req, res, next) {
        try {
            const { courseId } = req.params;

            const ratings = await prisma.rating.findMany({
                where: { courseId },
                include: {
                    user: { select: { firstName: true, lastName: true } }
                }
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
                distribution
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
            const { score } = req.body;

            if (score < 1 || score > 5) {
                return res.status(400).json({ error: 'Score must be between 1 and 5' });
            }

            const rating = await prisma.rating.upsert({
                where: {
                    userId_courseId: { userId: req.user.id, courseId }
                },
                update: { score },
                create: {
                    score,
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
}

module.exports = new RatingController();
