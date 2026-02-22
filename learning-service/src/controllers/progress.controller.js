const prisma = require('../config/database');

class ProgressController {
    async updateProgress(req, res, next) {
        try {
            const { videoId } = req.params;
            const { progress, completed } = req.body;

            // Check if already completed — never reset to false
            const existing = await prisma.watchHistory.findUnique({
                where: { userId_videoId: { userId: req.user.id, videoId } }
            });
            const isCompleted = completed || existing?.completed || false;

            const watchHistory = await prisma.watchHistory.upsert({
                where: {
                    userId_videoId: { userId: req.user.id, videoId }
                },
                update: {
                    progress: progress || 0,
                    completed: isCompleted,
                    lastWatched: new Date()
                },
                create: {
                    userId: req.user.id,
                    videoId,
                    progress: progress || 0,
                    completed: isCompleted
                }
            });

            res.json({ watchHistory });
        } catch (error) {
            next(error);
        }
    }

    async getProgress(req, res, next) {
        try {
            const { videoId } = req.params;

            const watchHistory = await prisma.watchHistory.findUnique({
                where: {
                    userId_videoId: { userId: req.user.id, videoId }
                }
            });

            res.json({
                progress: watchHistory?.progress || 0,
                completed: watchHistory?.completed || false
            });
        } catch (error) {
            next(error);
        }
    }

    async getRecentHistory(req, res, next) {
        try {
            const history = await prisma.watchHistory.findMany({
                take: 10,
                orderBy: { lastWatched: 'desc' }
            });
            res.json({ history });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ProgressController();
