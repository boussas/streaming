const statsService = require('../services/stats.service');

class StatsController {
    async getCourseStats(req, res, next) {
        try {
            const { courseId } = req.params;
            const stats = await statsService.getCourseStats(courseId, req.user.id);
            res.json({ stats });
        } catch (error) {
            next(error);
        }
    }

    async getTeacherStats(req, res, next) {
        try {
            const stats = await statsService.getTeacherStats(req.user.id);
            res.json({ stats });
        } catch (error) {
            next(error);
        }
    }

    async getGlobalStats(req, res, next) {
        try {
            const stats = await statsService.getGlobalStats();
            res.json({ stats });
        } catch (error) {
            next(error);
        }
    }

    async getUserWatchStats(req, res, next) {
        try {
            const userId = req.params.userId || req.user.id;
            const stats = await statsService.getUserWatchStats(userId);
            res.json({ stats });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new StatsController();
