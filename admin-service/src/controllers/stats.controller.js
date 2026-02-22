const axios = require('axios');

class StatsController {
    /**
     * Get global platform statistics (admin only)
     * API Composition: Fetches simultaneously from all microservices.
     */
    async getGlobalStats(req, res, next) {
        try {
            const authConfig = { headers: { Authorization: req.headers.authorization } };

            const [usersRes, coursesRes, learningRes, socialRes] = await Promise.allSettled([
                axios.get('http://iam-service:3001/api/users/stats/summary', authConfig),
                axios.get('http://catalog-service:3002/api/courses/stats/summary', authConfig),
                axios.get('http://learning-service:3003/api/enrollments/stats/summary', authConfig),
                axios.get('http://social-service:3004/api/playlists/stats/summary', authConfig)
            ]);

            const usersData = usersRes.status === 'fulfilled' ? usersRes.value.data : {};
            const coursesData = coursesRes.status === 'fulfilled' ? coursesRes.value.data : {};
            const learningData = learningRes.status === 'fulfilled' ? learningRes.value.data : {};
            const socialData = socialRes.status === 'fulfilled' ? socialRes.value.data : {};

            const totalWatchTime = learningData.totalWatchTime || 0;

            res.json({
                stats: {
                    totalUsers: usersData.total || 0,
                    usersByRole: usersData.roles || { student: 0, teacher: 0, admin: 0 },
                    totalCourses: coursesData.totalCourses || 0,
                    coursesByStatus: coursesData.statuses || { published: 0, draft: 0, archived: 0 },
                    totalVideos: coursesData.totalVideos || 0,
                    totalDocuments: coursesData.totalDocuments || 0,
                    totalWatchTimeHours: Math.floor(totalWatchTime / 3600),
                    totalWatchTimeMinutes: Math.floor((totalWatchTime % 3600) / 60),
                    totalWatchedVideos: learningData.totalWatchedVideos || 0,
                    totalQuizzes: learningData.totalQuizzes || 0,
                    totalPlaylists: socialData.totalPlaylists || 0,
                    status: 'Aggregated via Full API Composition'
                }
            });
        } catch (error) {
            next(error);
        }
    }

    async getTeacherStats(req, res, next) {
        try {
            const authConfig = { headers: { Authorization: req.headers.authorization } };

            // 1. Fetch courses from Catalog
            const coursesRes = await axios.get('http://catalog-service:3002/api/courses/user/teaching', authConfig);
            const courses = coursesRes.data.courses || [];

            if (courses.length === 0) {
                return res.json({
                    stats: {
                        totalCourses: 0,
                        totalEnrollments: 0,
                        totalVideos: 0,
                        averageRating: 0,
                        courses: []
                    }
                });
            }

            const courseIds = courses.map(c => c.id);

            // 2. Fetch batch stats from other services in parallel
            const [enrollmentsRes, ratingsRes] = await Promise.all([
                axios.post('http://learning-service:3003/api/enrollments/stats', { courseIds }, authConfig),
                axios.post('http://social-service:3004/api/ratings/stats', { courseIds }, authConfig)
            ]);

            const enrollmentStats = enrollmentsRes.data.stats || [];
            const ratingStats = ratingsRes.data.stats || [];

            // 3. Aggregate totals
            const totalVideos = courses.reduce((sum, c) => sum + (c._count?.videos || 0), 0);
            const totalEnrollments = enrollmentStats.reduce((sum, s) => sum + s.enrollmentCount, 0);

            // Global average rating
            const ratingsWithCount = ratingStats.filter(s => s.totalRatings > 0);
            const averageRating = ratingsWithCount.length > 0
                ? Math.round((ratingsWithCount.reduce((sum, s) => sum + s.averageRating, 0) / ratingsWithCount.length) * 10) / 10
                : 0;

            res.json({
                stats: {
                    totalCourses: courses.length,
                    totalEnrollments,
                    totalVideos,
                    averageRating,
                    courses: courses.map(c => {
                        const enr = enrollmentStats.find(s => s.courseId === c.id);
                        const rat = ratingStats.find(s => s.courseId === c.id);
                        return {
                            id: c.id,
                            title: c.title,
                            status: c.status,
                            enrollmentCount: enr?.enrollmentCount || 0,
                            averageRating: rat?.averageRating || 0,
                            videosCount: c._count?.videos || 0
                        };
                    })
                }
            });
        } catch (error) {
            console.error('Teacher stats aggregation error:', error.message);
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Failed to aggregate teacher stats' });
        }
    }

    /**
     * Get course statistics for a teacher
     */
    async getCourseStats(req, res, next) {
        try {
            const { courseId } = req.params;
            const authConfig = req.headers.authorization
                ? { headers: { Authorization: req.headers.authorization } }
                : {};

            // Detailed stats require catalog + social + learning
            const [courseRes, commentsRes, ratingsRes, enrollmentsRes] = await Promise.allSettled([
                axios.get(`http://catalog-service:3002/api/courses/${courseId}`),
                axios.get(`http://social-service:3004/api/comments/course/${courseId}`),
                axios.get(`http://social-service:3004/api/ratings/course/${courseId}`),
                axios.get(`http://learning-service:3003/api/enrollments/course/${courseId}/count`, authConfig)
            ]);

            const enrollmentInfo = enrollmentsRes.status === 'fulfilled' ? enrollmentsRes.value.data : null;

            console.log(`Course stats for ${courseId}: Enrollment status: ${enrollmentsRes.status}, Count: ${enrollmentInfo?.count}`);

            const courseInfo = courseRes.status === 'fulfilled' ? courseRes.value.data.course : null;
            const commentsInfo = commentsRes.status === 'fulfilled' ? commentsRes.value.data : null;
            const ratingsInfo = ratingsRes.status === 'fulfilled' ? ratingsRes.value.data : null;

            if (!courseInfo) return res.status(404).json({ error: 'Course not found' });

            res.json({
                stats: {
                    courseId: courseInfo.id,
                    title: courseInfo.title,
                    totalComments: commentsInfo?.pagination?.total || commentsInfo?.comments?.length || 0,
                    averageRating: ratingsInfo?.average || 0,
                    totalRatings: ratingsInfo?.total || 0,
                    totalEnrollments: enrollmentInfo?.count || 0,
                    status: 'Aggregated'
                }
            });
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Failed' });
        }
    }

    /**
     * Get user watch history statistics
     */
    async getUserWatchStats(req, res, next) {
        try {
            const authConfig = { headers: { Authorization: req.headers.authorization } };
            const userId = req.params.userId || req.user.id;

            // Proxy to learning service progress endpoint
            const watchRes = await axios.get(`http://learning-service:3003/api/progress`, authConfig);

            res.json({
                stats: {
                    userId,
                    watchHistory: watchRes.data.progress || []
                }
            });
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Failed' });
        }
    }
    /**
     * Get batch course statistics for public cards
     */
    async getBatchCourseStats(req, res, next) {
        try {
            const { courseIds } = req.body;
            if (!courseIds || !Array.isArray(courseIds)) {
                return res.status(400).json({ error: 'courseIds array is required' });
            }

            const authConfig = req.headers.authorization
                ? { headers: { Authorization: req.headers.authorization } }
                : {};

            const [enrollmentsRes, ratingsRes] = await Promise.allSettled([
                axios.post('http://learning-service:3003/api/enrollments/stats', { courseIds }, authConfig),
                axios.post('http://social-service:3004/api/ratings/stats', { courseIds }, authConfig)
            ]);

            const enrollmentStats = enrollmentsRes.status === 'fulfilled' ? enrollmentsRes.value.data.stats : [];
            const ratingStats = ratingsRes.status === 'fulfilled' ? ratingsRes.value.data.stats : [];

            const stats = courseIds.map(id => {
                const enr = enrollmentStats.find(s => s.courseId === id);
                const rat = ratingStats.find(s => s.courseId === id);
                return {
                    courseId: id,
                    enrollmentCount: enr?.enrollmentCount || 0,
                    averageRating: rat?.averageRating || 0,
                    totalRatings: rat?.totalRatings || 0
                };
            });

            res.json({ stats });
        } catch (error) {
            res.status(500).json({ error: 'Failed to fetch batch stats' });
        }
    }
}

module.exports = new StatsController();
