const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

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

            // If courseId provided, verify the teacher owns the course
            if (courseId) {
                const course = await prisma.course.findUnique({
                    where: { id: courseId }
                });
                if (!course || course.teacherId !== req.user.id) {
                    return res.status(403).json({ error: 'You do not own this course' });
                }
            }

            const stream = await prisma.liveStream.create({
                data: {
                    title,
                    description,
                    teacherId: req.user.id,
                    courseId: courseId || null
                },
                include: {
                    teacher: {
                        select: { id: true, firstName: true, lastName: true }
                    },
                    course: {
                        select: { id: true, title: true }
                    }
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
                include: {
                    teacher: {
                        select: { id: true, firstName: true, lastName: true }
                    },
                    course: {
                        select: { id: true, title: true }
                    }
                },
                orderBy: { createdAt: 'desc' }
            });

            res.json({ streams });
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
                include: {
                    course: {
                        select: { id: true, title: true }
                    }
                },
                orderBy: { createdAt: 'desc' }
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
                where: { id: req.params.id },
                include: {
                    teacher: {
                        select: { id: true, firstName: true, lastName: true, avatar: true }
                    },
                    course: {
                        select: { id: true, title: true }
                    }
                }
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

            const { title, description, courseId } = req.body;

            const updated = await prisma.liveStream.update({
                where: { id: req.params.id },
                data: {
                    ...(title && { title }),
                    ...(description !== undefined && { description }),
                    ...(courseId !== undefined && { courseId })
                },
                include: {
                    teacher: {
                        select: { id: true, firstName: true, lastName: true }
                    },
                    course: {
                        select: { id: true, title: true }
                    }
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
