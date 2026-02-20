const prisma = require('../config/database');

class StatsService {
    /**
     * Get course statistics for a teacher
     */
    async getCourseStats(courseId, teacherId) {
        const course = await prisma.course.findFirst({
            where: { id: courseId, teacherId },
            include: {
                _count: {
                    select: {
                        enrollments: true,
                        comments: true,
                        ratings: true,
                        videos: true
                    }
                },
                ratings: {
                    select: { score: true }
                },
                videos: {
                    include: {
                        watchHistory: true
                    }
                }
            }
        });

        if (!course) {
            throw { status: 404, message: 'Course not found' };
        }

        // Calculate average rating
        const avgRating = course.ratings.length > 0
            ? course.ratings.reduce((sum, r) => sum + r.score, 0) / course.ratings.length
            : 0;

        // Calculate total watch time
        const totalWatchTime = course.videos.reduce((total, video) => {
            return total + video.watchHistory.reduce((sum, wh) => sum + wh.progress, 0);
        }, 0);

        // Calculate completion rate
        const totalEnrollments = course._count.enrollments;
        const completedWatches = course.videos.reduce((total, video) => {
            return total + video.watchHistory.filter(wh => wh.completed).length;
        }, 0);
        const totalPossibleCompletions = totalEnrollments * course.videos.length;
        const completionRate = totalPossibleCompletions > 0
            ? (completedWatches / totalPossibleCompletions) * 100
            : 0;

        return {
            courseId: course.id,
            title: course.title,
            enrollments: course._count.enrollments,
            totalVideos: course._count.videos,
            totalComments: course._count.comments,
            totalRatings: course._count.ratings,
            averageRating: Math.round(avgRating * 10) / 10,
            totalWatchTimeMinutes: Math.round(totalWatchTime / 60),
            completionRate: Math.round(completionRate * 10) / 10
        };
    }

    /**
     * Get all courses statistics for a teacher
     */
    async getTeacherStats(teacherId) {
        const courses = await prisma.course.findMany({
            where: { teacherId },
            include: {
                _count: {
                    select: {
                        enrollments: true,
                        videos: true
                    }
                },
                ratings: {
                    select: { score: true }
                }
            }
        });

        const totalCourses = courses.length;
        const totalEnrollments = courses.reduce((sum, c) => sum + c._count.enrollments, 0);
        const totalVideos = courses.reduce((sum, c) => sum + c._count.videos, 0);

        const allRatings = courses.flatMap(c => c.ratings);
        const avgRating = allRatings.length > 0
            ? allRatings.reduce((sum, r) => sum + r.score, 0) / allRatings.length
            : 0;

        return {
            totalCourses,
            totalEnrollments,
            totalVideos,
            averageRating: Math.round(avgRating * 10) / 10,
            courses: courses.map(c => ({
                id: c.id,
                title: c.title,
                enrollments: c._count.enrollments,
                videos: c._count.videos,
                avgRating: c.ratings.length > 0
                    ? Math.round((c.ratings.reduce((sum, r) => sum + r.score, 0) / c.ratings.length) * 10) / 10
                    : 0
            }))
        };
    }

    /**
     * Get global platform statistics (admin only)
     */
    async getGlobalStats() {
        const [
            totalUsers,
            totalCourses,
            totalVideos,
            totalEnrollments,
            totalPlaylists,
            totalQuizzes,
            totalDocuments,
            usersByRole,
            coursesByStatus,
            recentEnrollments
        ] = await Promise.all([
            prisma.user.count(),
            prisma.course.count(),
            prisma.video.count(),
            prisma.enrollment.count(),
            prisma.playlist.count(),
            prisma.quiz.count(),
            prisma.document.count(),
            prisma.user.groupBy({
                by: ['role'],
                _count: true
            }),
            prisma.course.groupBy({
                by: ['status'],
                _count: true
            }),
            prisma.enrollment.findMany({
                take: 10,
                orderBy: { enrolledAt: 'desc' },
                include: {
                    user: { select: { firstName: true, lastName: true } },
                    course: { select: { title: true } }
                }
            })
        ]);

        // Get total watch time and views
        const watchHistory = await prisma.watchHistory.aggregate({
            _sum: { progress: true },
            _count: true
        });

        return {
            totalUsers,
            totalCourses,
            totalVideos,
            totalEnrollments,
            totalPlaylists,
            totalQuizzes,
            totalDocuments,
            totalWatchedVideos: watchHistory._count || 0,
            totalWatchTimeHours: Math.floor((watchHistory._sum.progress || 0) / 3600),
            totalWatchTimeMinutes: Math.floor(((watchHistory._sum.progress || 0) % 3600) / 60),
            usersByRole: usersByRole.reduce((acc, item) => {
                acc[item.role.toLowerCase()] = item._count;
                return acc;
            }, {}),
            coursesByStatus: coursesByStatus.reduce((acc, item) => {
                acc[item.status.toLowerCase()] = item._count;
                return acc;
            }, {}),
            recentEnrollments: recentEnrollments.map(e => ({
                user: `${e.user.firstName} ${e.user.lastName}`,
                course: e.course.title,
                date: e.enrolledAt
            }))
        };
    }

    /**
     * Get user watch history statistics
     */
    async getUserWatchStats(userId) {
        const watchHistory = await prisma.watchHistory.findMany({
            where: { userId },
            include: {
                video: {
                    include: {
                        course: { select: { id: true, title: true } }
                    }
                }
            },
            orderBy: { lastWatched: 'desc' }
        });

        const totalWatchTime = watchHistory.reduce((sum, wh) => sum + wh.progress, 0);
        const completedVideos = watchHistory.filter(wh => wh.completed).length;

        // Group by course
        const courseProgress = {};
        watchHistory.forEach(wh => {
            const courseId = wh.video.course.id;
            if (!courseProgress[courseId]) {
                courseProgress[courseId] = {
                    courseId,
                    courseTitle: wh.video.course.title,
                    watchedVideos: 0,
                    completedVideos: 0,
                    totalWatchTime: 0
                };
            }
            courseProgress[courseId].watchedVideos++;
            if (wh.completed) courseProgress[courseId].completedVideos++;
            courseProgress[courseId].totalWatchTime += wh.progress;
        });

        return {
            userId,
            totalWatchTimeMinutes: Math.round(totalWatchTime / 60),
            totalVideosWatched: watchHistory.length,
            completedVideos,
            recentlyWatched: watchHistory.slice(0, 5).map(wh => ({
                videoTitle: wh.video.title,
                courseTitle: wh.video.course.title,
                progress: wh.progress,
                completed: wh.completed,
                lastWatched: wh.lastWatched
            })),
            courseProgress: Object.values(courseProgress)
        };
    }
}

module.exports = new StatsService();
