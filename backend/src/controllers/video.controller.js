const prisma = require('../config/database');
const videoService = require('../services/video.service');
const path = require('path');

class VideoController {
    async getById(req, res, next) {
        try {
            const video = await prisma.video.findUnique({
                where: { id: req.params.id },
                include: {
                    course: {
                        select: { id: true, title: true, teacherId: true }
                    }
                }
            });

            if (!video) {
                return res.status(404).json({ error: 'Video not found' });
            }

            res.json({ video });
        } catch (error) {
            next(error);
        }
    }

    async upload(req, res, next) {
        try {
            const { courseId } = req.params;
            const { title, description } = req.body;

            if (!req.file) {
                return res.status(400).json({ error: 'No video file uploaded' });
            }

            // Verify course ownership
            const course = await prisma.course.findFirst({
                where: { id: courseId, teacherId: req.user.id }
            });

            if (!course && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            // Get video count for ordering
            const videoCount = await prisma.video.count({ where: { courseId } });

            // Create video record
            const video = await prisma.video.create({
                data: {
                    title: title || req.file.originalname,
                    description,
                    filename: req.file.filename,
                    courseId,
                    order: videoCount + 1
                }
            });

            // Process video asynchronously
            const filePath = req.file.path;

            videoService.processVideo(filePath, video.id)
                .then(async (result) => {
                    await prisma.video.update({
                        where: { id: video.id },
                        data: {
                            hlsPath: result.hlsPath,
                            duration: result.duration
                        }
                    });

                    // Update course total duration
                    const videos = await prisma.video.findMany({
                        where: { courseId },
                        select: { duration: true }
                    });
                    const totalDuration = videos.reduce((sum, v) => sum + v.duration, 0);
                    await prisma.course.update({
                        where: { id: courseId },
                        data: { duration: totalDuration }
                    });
                })
                .catch(console.error);

            res.status(201).json({
                message: 'Video uploaded, processing started',
                video
            });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { title, description, order } = req.body;

            const video = await prisma.video.update({
                where: { id },
                data: {
                    ...(title && { title }),
                    ...(description !== undefined && { description }),
                    ...(order !== undefined && { order })
                }
            });

            res.json({ video });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const { id } = req.params;

            const video = await prisma.video.findUnique({
                where: { id },
                include: {
                    course: { select: { teacherId: true } }
                }
            });

            if (!video) {
                return res.status(404).json({ error: 'Video not found' });
            }

            if (video.course.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            // Delete video files
            const sourcePath = path.join(process.env.UPLOAD_DIR || './uploads', 'videos', video.filename);
            await videoService.deleteVideoFiles(id, sourcePath);

            // Delete from database
            await prisma.video.delete({ where: { id } });

            res.json({ message: 'Video deleted successfully' });
        } catch (error) {
            next(error);
        }
    }

    async updateProgress(req, res, next) {
        try {
            const { id } = req.params;
            const { progress, completed } = req.body;

            // Check if already completed — never reset to false
            const existing = await prisma.watchHistory.findUnique({
                where: { userId_videoId: { userId: req.user.id, videoId: id } }
            });
            const isCompleted = completed || existing?.completed || false;

            const watchHistory = await prisma.watchHistory.upsert({
                where: {
                    userId_videoId: { userId: req.user.id, videoId: id }
                },
                update: {
                    progress: progress || 0,
                    completed: isCompleted,
                    lastWatched: new Date()
                },
                create: {
                    userId: req.user.id,
                    videoId: id,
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
            const { id } = req.params;

            const watchHistory = await prisma.watchHistory.findUnique({
                where: {
                    userId_videoId: { userId: req.user.id, videoId: id }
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

    async reorder(req, res, next) {
        try {
            const { courseId } = req.params;
            const { videos } = req.body; // Array of { id, order }

            // Verify course ownership
            const course = await prisma.course.findFirst({
                where: { id: courseId, teacherId: req.user.id }
            });

            if (!course && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Access denied' });
            }

            // Update video orders
            await Promise.all(
                videos.map(v =>
                    prisma.video.update({
                        where: { id: v.id },
                        data: { order: v.order }
                    })
                )
            );

            res.json({ message: 'Videos reordered successfully' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new VideoController();
