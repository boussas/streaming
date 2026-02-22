const prisma = require('../config/database');

class LiveStreamController {
    /**
     * Create a new live stream session
     * POST /api/livestreams
     */
    async create(req, res, next) {
        try {
            const { title, description, courseId } = req.body;

            if (!title) {
                return res.status(400).json({ error: 'Title is required' });
            }

            // Trust the API Gateway/Frontend for course ownership checks 
            // since we don't have the Course table here.

            const crypto = require('crypto');
            const generatedStreamKey = crypto.randomUUID();

            const stream = await prisma.liveStream.create({
                data: {
                    title,
                    description,
                    teacherId: req.user.id,
                    streamKey: generatedStreamKey,
                    courseId: courseId || null
                }
            });

            res.status(201).json({ stream });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get all active/recent live streams
     * GET /api/livestreams
     */
    async getAll(req, res, next) {
        try {
            const { status } = req.query;

            const where = {};
            if (status) {
                where.status = status;
            }

            const streams = await prisma.liveStream.findMany({
                where,
                orderBy: { startedAt: 'desc' }
            });

            // Fetch teacher details
            const teacherIds = [...new Set(streams.map(s => s.teacherId))];
            let usersMap = {};

            if (teacherIds.length > 0) {
                try {
                    const axios = require('axios');
                    const usersRes = await axios.post('http://iam-service:3001/api/users/batch', {
                        userIds: teacherIds
                    });
                    usersRes.data.users.forEach(u => { usersMap[u.id] = u; });
                } catch (err) {
                    console.error('Failed to fetch teacher details:', err.message);
                }
            }

            const socketModule = require('../socket');

            const enrichedStreams = streams.map(s => {
                return {
                    ...s,
                    teacher: usersMap[s.teacherId] || { firstName: 'Professeur', lastName: 'Inconnu' },
                    viewerCount: socketModule.getViewerCount(s.streamKey)
                };
            });

            res.json({ streams: enrichedStreams });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get teacher's own streams
     * GET /api/livestreams/my
     */
    async getMy(req, res, next) {
        try {
            const streams = await prisma.liveStream.findMany({
                where: { teacherId: req.user.id },
                orderBy: { startedAt: 'desc' }
            });

            res.json({ streams });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Get stream by ID
     * GET /api/livestreams/:id
     */
    async getById(req, res, next) {
        try {
            const stream = await prisma.liveStream.findUnique({
                where: { id: req.params.id }
            });

            if (!stream) {
                return res.status(404).json({ error: 'Stream not found' });
            }

            res.json({ stream });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Update stream info
     * PATCH /api/livestreams/:id
     */
    async update(req, res, next) {
        try {
            const stream = await prisma.liveStream.findUnique({
                where: { id: req.params.id }
            });

            if (!stream) {
                return res.status(404).json({ error: 'Stream not found' });
            }

            if (stream.teacherId !== req.user.id) {
                return res.status(403).json({ error: 'Forbidden' });
            }

            const { title, description, courseId, status } = req.body;

            const updated = await prisma.liveStream.update({
                where: { id: req.params.id },
                data: {
                    ...(title && { title }),
                    ...(description !== undefined && { description }),
                    ...(courseId !== undefined && { courseId }),
                    ...(status && { status })
                }
            });

            res.json({ stream: updated });
        } catch (error) {
            next(error);
        }
    }

    /**
     * Delete a stream
     * DELETE /api/livestreams/:id
     */
    async delete(req, res, next) {
        try {
            const stream = await prisma.liveStream.findUnique({
                where: { id: req.params.id }
            });

            if (!stream) {
                return res.status(404).json({ error: 'Stream not found' });
            }

            if (stream.teacherId !== req.user.id && req.user.role !== 'ADMIN') {
                return res.status(403).json({ error: 'Forbidden' });
            }

            await prisma.liveStream.delete({
                where: { id: req.params.id }
            });

            res.json({ message: 'Stream deleted' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new LiveStreamController();
