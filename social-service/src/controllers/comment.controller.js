const prisma = require('../config/database');
const axios = require('axios');

class CommentController {
    async getAll(req, res, next) {
        try {
            const comments = await prisma.comment.findMany({
                orderBy: { createdAt: 'desc' }
            });
            res.json({ comments });
        } catch (error) {
            next(error);
        }
    }

    async getByVideo(req, res, next) {
        try {
            // Updated to be videoId rather than courseId since Comment schema has videoId
            const { videoId } = req.params;
            const { page = 1, limit = 20 } = req.query;
            const skip = (parseInt(page) - 1) * parseInt(limit);

            const [comments, total] = await Promise.all([
                prisma.comment.findMany({
                    where: { videoId },
                    skip,
                    take: parseInt(limit),
                    orderBy: { createdAt: 'desc' }
                }),
                prisma.comment.count({ where: { videoId } })
            ]);

            // Enrich comments with user details via API Composition
            let enrichedComments = comments;
            if (comments.length > 0) {
                try {
                    const userIds = [...new Set(comments.map(c => c.userId))];
                    const authConfig = req.headers.authorization
                        ? { headers: { Authorization: req.headers.authorization } }
                        : {};

                    const usersRes = await axios.post('http://iam-service:3001/api/users/batch', { userIds }, authConfig);
                    const usersMap = usersRes.data.users;

                    enrichedComments = comments.map(c => {
                        const user = usersMap.find(u => u.id === c.userId);
                        return {
                            ...c,
                            user: user || { firstName: 'Utilisateur', lastName: 'Inconnu' }
                        };
                    });
                } catch (error) {
                    console.error('Failed to fetch user details for comments:', error.message);
                }
            }

            res.json({
                comments: enrichedComments,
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
            // schema uses videoId
            const { videoId } = req.params;
            const { content } = req.body;

            const comment = await prisma.comment.create({
                data: {
                    content,
                    userId: req.user.id,
                    videoId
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
                where: { id }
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

    async getRecent(req, res, next) {
        try {
            const comments = await prisma.comment.findMany({
                take: 10,
                orderBy: { createdAt: 'desc' }
            });
            res.json({ comments });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new CommentController();
