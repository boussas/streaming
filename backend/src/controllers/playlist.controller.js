const prisma = require('../config/database');

class PlaylistController {
    async getAll(req, res, next) {
        try {
            const playlists = await prisma.playlist.findMany({
                where: { userId: req.user.id },
                include: {
                    _count: { select: { videos: true } }
                },
                orderBy: { createdAt: 'desc' }
            });

            res.json({ playlists });
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const playlist = await prisma.playlist.findFirst({
                where: {
                    id: req.params.id,
                    OR: [
                        { userId: req.user?.id },
                        { isPublic: true }
                    ]
                },
                include: {
                    user: { select: { firstName: true, lastName: true } },
                    videos: {
                        include: {
                            video: {
                                include: {
                                    course: {
                                        select: {
                                            id: true,
                                            title: true,
                                            thumbnail: true,
                                            teacher: { select: { firstName: true, lastName: true } },
                                            _count: { select: { videos: true } }
                                        }
                                    }
                                }
                            }
                        },
                        orderBy: { order: 'asc' }
                    }
                }
            });

            if (!playlist) {
                return res.status(404).json({ error: 'Playlist not found' });
            }

            res.json({ playlist });
        } catch (error) {
            next(error);
        }
    }


    async create(req, res, next) {
        try {
            const { name } = req.body;

            const playlist = await prisma.playlist.create({
                data: {
                    name,
                    isPublic: false,
                    userId: req.user.id
                }
            });

            res.status(201).json({ playlist });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const { id } = req.params;
            const { name } = req.body;

            const playlist = await prisma.playlist.updateMany({
                where: { id, userId: req.user.id },
                data: {
                    ...(name && { name })
                }
            });

            if (playlist.count === 0) {
                return res.status(404).json({ error: 'Playlist not found' });
            }

            const updated = await prisma.playlist.findUnique({ where: { id } });
            res.json({ playlist: updated });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const { id } = req.params;

            const result = await prisma.playlist.deleteMany({
                where: { id, userId: req.user.id }
            });

            if (result.count === 0) {
                return res.status(404).json({ error: 'Playlist not found' });
            }

            res.json({ message: 'Playlist deleted successfully' });
        } catch (error) {
            next(error);
        }
    }

    async addVideo(req, res, next) {
        try {
            const { id } = req.params;
            const { videoId } = req.body;

            // Verify ownership
            const playlist = await prisma.playlist.findFirst({
                where: { id, userId: req.user.id }
            });

            if (!playlist) {
                return res.status(404).json({ error: 'Playlist not found' });
            }

            const videoCount = await prisma.playlistVideo.count({
                where: { playlistId: id }
            });

            const playlistVideo = await prisma.playlistVideo.create({
                data: {
                    playlistId: id,
                    videoId,
                    order: videoCount + 1
                }
            });

            res.status(201).json({ playlistVideo });
        } catch (error) {
            if (error.code === 'P2002') {
                return res.status(400).json({ error: 'Video already in playlist' });
            }
            next(error);
        }
    }

    async removeVideo(req, res, next) {
        try {
            const { id, videoId } = req.params;

            await prisma.playlistVideo.deleteMany({
                where: {
                    playlistId: id,
                    videoId,
                    playlist: { userId: req.user.id }
                }
            });

            res.json({ message: 'Video removed from playlist' });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new PlaylistController();
