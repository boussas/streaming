const prisma = require('../config/database');

class CommentController {
    async getByCourse(req, res, next) {
        try {
            const { courseId } = req.params;
            const { page = 1, limit = 20 } = req.query;
            const skip = (parseInt(page) - 1) * parseInt(limit);

            const [comments, total] = await Promise.all([
                prisma.comment.findMany({
                    where: { courseId },
                    skip,
                    take: parseInt(limit),
                    include: {
                        user: { select: { id: true, firstName: true, lastName: true, avatar: true } }
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.comment.count({ where: { courseId } })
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

    async create(req, res, next) {
        try {
            const { courseId } = req.params;
            const { content } = req.body;

            const comment = await prisma.comment.create({
                data: {
                    content,
                    userId: req.user.id,
                    courseId
                },
                include: {
                    user: { select: { id: true, firstName: true, lastName: true, avatar: true } }
                }
            });

            res.status(201).json({ comment });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { content } = req.body;

            const comment = await prisma.comment.updateMany({
                where: { id, userId: req.user.id },
                data: { content }
            });

            if (comment.count === 0) {
                return res.status(404).json({ error: 'Comment not found' });
            }

            const updated = await prisma.comment.findUnique({
                where: { id },
                include: {
                    user: { select: { id: true, firstName: true, lastName: true, avatar: true } }
                }
            });

            res.json({ comment: updated });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const { id } = req.params;

            // Allow user to delete their own or admin to delete any
            const where = req.user.role === 'ADMIN'
                ? { id }
                : { id, userId: req.user.id };

            const result = await prisma.comment.deleteMany({ where });

            if (result.count === 0) {
                return res.status(404).json({ error: 'Comment not found' });
            }

            res.json({ message: 'Comment deleted successfully' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new CommentController();
