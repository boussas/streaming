const axios = require('axios');

class AdminController {
    // ==========================================
    // USER MANAGEMENT (Proxied to IAM Service)
    // ==========================================
    async getUsers(req, res, next) {
        try {
            const { data } = await axios.get('http://iam-service:3001/api/users', {
                params: req.query,
                headers: { Authorization: req.headers.authorization }
            });
            res.json(data);
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Failed to fetch users' });
        }
    }

    async createUser(req, res, next) {
        // Technically IAM service doesn't have a direct admin creation route in the new microservice
        // If it doesn't exist, we send it to auth/register logic or return a mock success for this demo
        try {
            const { data } = await axios.post('http://iam-service:3001/api/auth/register', req.body);
            res.status(201).json({ message: 'User created', user: data.user });
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Creation failed' });
        }
    }

    async updateUser(req, res, next) {
        try {
            const { data } = await axios.patch(`http://iam-service:3001/api/users/${req.params.id}`, req.body, {
                headers: { Authorization: req.headers.authorization }
            });
            res.json(data);
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Update failed' });
        }
    }

    async deleteUser(req, res, next) {
        try {
            const { data } = await axios.delete(`http://iam-service:3001/api/users/${req.params.id}`, {
                headers: { Authorization: req.headers.authorization }
            });
            res.json(data);
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Deletion failed' });
        }
    }

    // ==========================================
    // COURSE MANAGEMENT (Proxied to Catalog)
    // ==========================================
    async getCourses(req, res, next) {
        try {
            const authConfig = { headers: { Authorization: req.headers.authorization } };

            // 1. Fetch courses from catalog-service
            const { data: coursesData } = await axios.get('http://catalog-service:3002/api/courses', {
                params: req.query,
                headers: { Authorization: req.headers.authorization }
            });

            const courses = coursesData.courses || [];
            if (courses.length === 0) {
                return res.json(coursesData);
            }

            const courseIds = courses.map(c => c.id);

            // 2. Fetch stats from other services in parallel
            const [enrollmentsRes, ratingsRes] = await Promise.allSettled([
                axios.post('http://learning-service:3003/api/enrollments/stats', { courseIds }, authConfig),
                axios.post('http://social-service:3004/api/ratings/stats', { courseIds }, authConfig)
            ]);

            const enrollmentsMap = {};
            if (enrollmentsRes.status === 'fulfilled' && enrollmentsRes.value.data.stats) {
                enrollmentsRes.value.data.stats.forEach(s => { enrollmentsMap[s.courseId] = s.enrollmentCount; });
            }

            const ratingsMap = {};
            if (ratingsRes.status === 'fulfilled' && ratingsRes.value.data.stats) {
                ratingsRes.value.data.stats.forEach(s => { ratingsMap[s.courseId] = s.averageRating; });
            }

            // 3. Merge data
            const enrichedCourses = courses.map(c => ({
                ...c,
                _count: {
                    ...c._count,
                    enrollments: enrollmentsMap[c.id] || 0
                },
                enrollmentCount: enrollmentsMap[c.id] || 0,
                averageRating: ratingsMap[c.id] || 0
            }));

            res.json({
                ...coursesData,
                courses: enrichedCourses
            });
        } catch (error) {
            console.error('getCourses composition error:', error.message);
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Failed to fetch courses' });
        }
    }

    async updateCourseStatus(req, res, next) {
        try {
            const { data } = await axios.patch(`http://catalog-service:3002/api/courses/${req.params.id}`, req.body, {
                headers: { Authorization: req.headers.authorization }
            });
            res.json(data);
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Update failed' });
        }
    }

    async deleteCourse(req, res, next) {
        try {
            const { data } = await axios.delete(`http://catalog-service:3002/api/courses/${req.params.id}`, {
                headers: { Authorization: req.headers.authorization }
            });
            res.json(data);
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Deletion failed' });
        }
    }

    // ==========================================
    // MODERATION (Proxied to Social)
    // ==========================================
    // For a fully built microservices app, you would add an /api/comments endpoint in Social Service that accepts no courseId to get ALL comments.
    // For now we proxy a placeholder if the route isn't fully supported.
    async getComments(req, res, next) {
        try {
            const authConfig = { headers: { Authorization: req.headers.authorization } };

            // 1. Fetch all comments from social-service
            const commentsRes = await axios.get('http://social-service:3004/api/comments', authConfig);
            let comments = commentsRes.data.comments || [];

            if (comments.length === 0) {
                return res.json({ comments: [] });
            }

            // 2. Extract unique keys
            const userIds = [...new Set(comments.map(c => c.userId))].filter(Boolean);
            const videoIds = [...new Set(comments.map(c => c.videoId))].filter(Boolean);

            // 3. Fetch related users and videos
            const [usersRes, videosRes] = await Promise.allSettled([
                axios.post('http://iam-service:3001/api/users/batch', { userIds }, authConfig),
                axios.post('http://catalog-service:3002/api/videos/batch', { videoIds }, authConfig)
            ]);

            const usersMap = {};
            if (usersRes.status === 'fulfilled' && usersRes.value.data.users) {
                usersRes.value.data.users.forEach(u => { usersMap[u.id] = u; });
            }

            const videosMap = {};
            if (videosRes.status === 'fulfilled' && videosRes.value.data.videos) {
                videosRes.value.data.videos.forEach(v => { videosMap[v.id] = v; });
            }

            // 4. Transform comments, mapping videoId -> course context
            const transformedComments = comments.map(comment => {
                const videoData = videosMap[comment.videoId];
                const courseData = videoData?.course || { title: 'Unknown Course' };

                return {
                    id: comment.id,
                    content: comment.content,
                    createdAt: comment.createdAt,
                    user: usersMap[comment.userId] || { firstName: 'Unknown', lastName: 'User' },
                    course: courseData,
                    video: videoData ? { title: videoData.title } : { title: 'Unknown Video' }
                };
            });

            // Filtering by search term if provided
            const { search } = req.query;
            let finalComments = transformedComments;
            if (search) {
                const searchLower = search.toLowerCase();
                finalComments = finalComments.filter(c =>
                    c.content.toLowerCase().includes(searchLower) ||
                    `${c.user.firstName} ${c.user.lastName}`.toLowerCase().includes(searchLower) ||
                    (c.course && c.course.title.toLowerCase().includes(searchLower))
                );
            }

            res.json({ comments: finalComments });
        } catch (error) {
            console.error('getComments composition error:', error.message);
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Failed to fetch comments' });
        }
    }

    async deleteComment(req, res, next) {
        try {
            const { data } = await axios.delete(`http://social-service:3004/api/comments/${req.params.id}`, {
                headers: { Authorization: req.headers.authorization }
            });
            res.json(data);
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Deletion failed' });
        }
    }

    async getRatings(req, res, next) {
        try {
            const authConfig = { headers: { Authorization: req.headers.authorization } };

            // 1. Get all ratings from social-service
            const ratingsRes = await axios.get('http://social-service:3004/api/ratings', authConfig);
            let ratings = ratingsRes.data.ratings || [];

            if (ratings.length === 0) {
                return res.json({ ratings: [] });
            }

            // 2. Extract unique IDs
            const userIds = [...new Set(ratings.map(r => r.userId))].filter(Boolean);
            const courseIds = [...new Set(ratings.map(r => r.courseId))].filter(Boolean);

            // 3. Fetch related data
            const [usersRes, coursesRes] = await Promise.allSettled([
                axios.post('http://iam-service:3001/api/users/batch', { userIds }, authConfig),
                axios.post('http://catalog-service:3002/api/courses/batch', { courseIds }, authConfig)
            ]);

            const usersMap = {};
            if (usersRes.status === 'fulfilled' && usersRes.value.data.users) {
                usersRes.value.data.users.forEach(u => { usersMap[u.id] = u; });
            }

            const coursesMap = {};
            if (coursesRes.status === 'fulfilled' && coursesRes.value.data.courses) {
                coursesRes.value.data.courses.forEach(c => { coursesMap[c.id] = c; });
            }

            // 4. Transform ratings
            const transformedRatings = ratings.map(rating => ({
                id: rating.id,
                score: rating.score,
                review: rating.review,
                createdAt: rating.createdAt,
                user: usersMap[rating.userId] || { firstName: 'Unknown', lastName: 'User' },
                course: coursesMap[rating.courseId] || { title: 'Unknown Course' }
            }));

            // Filter out by score if provided in query
            const { score } = req.query;
            let finalRatings = transformedRatings;
            if (score) {
                finalRatings = finalRatings.filter(r => r.score === Number(score));
            }

            res.json({ ratings: finalRatings });
        } catch (error) {
            console.error('getRatings composition error:', error.message);
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Failed to fetch ratings' });
        }
    }

    async deleteRating(req, res, next) {
        try {
            const { data } = await axios.delete(`http://social-service:3004/api/ratings/${req.params.id}`, {
                headers: { Authorization: req.headers.authorization }
            });
            res.json(data);
        } catch (error) {
            res.status(error.response?.status || 500).json(error.response?.data || { error: 'Deletion failed' });
        }
    }

    // ==========================================
    // ACTIVITY
    // ==========================================
    async getActivityStats(req, res, next) {
        try {
            const authConfig = { headers: { Authorization: req.headers.authorization } };

            const [coursesRes, videosRes, commentsRes, ratingsRes, progressRes] = await Promise.allSettled([
                axios.get('http://catalog-service:3002/api/courses/recent', authConfig),
                axios.get('http://catalog-service:3002/api/videos/recent', authConfig),
                axios.get('http://social-service:3004/api/comments/recent', authConfig),
                axios.get('http://social-service:3004/api/ratings/recent', authConfig),
                axios.get('http://learning-service:3003/api/progress/history/recent', authConfig)
            ]);

            const courses = coursesRes.status === 'fulfilled' ? (coursesRes.value.data.courses || []) : [];
            const videos = videosRes.status === 'fulfilled' ? (videosRes.value.data.videos || []) : [];
            const comments = commentsRes.status === 'fulfilled' ? (commentsRes.value.data.comments || []) : [];
            const ratings = ratingsRes.status === 'fulfilled' ? (ratingsRes.value.data.ratings || []) : [];
            const progresses = progressRes.status === 'fulfilled' ? (progressRes.value.data.history || []) : [];

            const userIds = new Set();
            const courseIds = new Set();
            const videoIds = new Set();

            courses.forEach(c => userIds.add(c.teacherId));
            videos.forEach(v => courseIds.add(v.courseId));
            comments.forEach(c => { userIds.add(c.userId); videoIds.add(c.videoId); });
            ratings.forEach(r => { userIds.add(r.userId); courseIds.add(r.courseId); });
            progresses.forEach(p => { userIds.add(p.userId); videoIds.add(p.videoId); });

            const [usersBatchRes, coursesBatchRes, videosBatchRes] = await Promise.allSettled([
                userIds.size > 0 ? axios.post('http://iam-service:3001/api/users/batch', { userIds: [...userIds] }, authConfig) : null,
                courseIds.size > 0 ? axios.post('http://catalog-service:3002/api/courses/batch', { courseIds: [...courseIds] }, authConfig) : null,
                videoIds.size > 0 ? axios.post('http://catalog-service:3002/api/videos/batch', { videoIds: [...videoIds] }, authConfig) : null
            ]);

            const usersMap = {};
            if (usersBatchRes.status === 'fulfilled' && usersBatchRes.value?.data?.users) {
                usersBatchRes.value.data.users.forEach(u => { usersMap[u.id] = u; });
            }

            const coursesMap = {};
            if (coursesBatchRes.status === 'fulfilled' && coursesBatchRes.value?.data?.courses) {
                coursesBatchRes.value.data.courses.forEach(c => { coursesMap[c.id] = c; });
            }

            const videosMap = {};
            if (videosBatchRes.status === 'fulfilled' && videosBatchRes.value?.data?.videos) {
                videosBatchRes.value.data.videos.forEach(v => { videosMap[v.id] = v; });
            }

            const activities = [];

            const getUserName = (id) => {
                const u = usersMap[id];
                return u ? `${u.firstName} ${u.lastName}` : 'Utilisateur Inconnu';
            };

            courses.forEach(c => {
                activities.push({
                    type: 'course_created',
                    user: getUserName(c.teacherId),
                    detail: c.title,
                    context: c.category?.name || 'Général',
                    date: c.createdAt
                });
            });

            videos.forEach(v => {
                const c = v.course || coursesMap[v.courseId];
                activities.push({
                    type: 'video_uploaded',
                    user: 'Enseignant',
                    detail: v.title,
                    context: c?.title || 'Cours inconnu',
                    date: v.createdAt,
                    _courseId: v.courseId
                });
            });

            comments.forEach(c => {
                const v = videosMap[c.videoId];
                const courseName = v?.course?.title || 'Cours inconnu';
                activities.push({
                    type: 'comment',
                    user: getUserName(c.userId),
                    detail: c.content,
                    context: v ? `${v.title} (${courseName})` : 'Vidéo inconnue',
                    date: c.createdAt
                });
            });

            ratings.forEach(r => {
                const c = coursesMap[r.courseId];
                activities.push({
                    type: 'rating',
                    user: getUserName(r.userId),
                    detail: `${r.score}/5: ${r.review || 'Sans avis'}`,
                    context: c?.title || 'Cours inconnu',
                    date: r.createdAt
                });
            });

            progresses.forEach(p => {
                const v = videosMap[p.videoId];
                activities.push({
                    type: 'watch',
                    user: getUserName(p.userId),
                    detail: v?.title || 'Vidéo inconnue',
                    context: v?.course?.title || 'Cours inconnu',
                    date: p.lastWatched,
                    extra: `${Math.round(p.progress)}s`,
                    completed: p.completed
                });
            });

            activities.forEach(a => {
                if (a.type === 'video_uploaded') {
                    const c = coursesMap[a._courseId];
                    if (c) {
                        a.user = getUserName(c.teacherId);
                    }
                    delete a._courseId;
                }
            });

            activities.sort((a, b) => new Date(b.date) - new Date(a.date));

            res.json({
                activity: {
                    recentActivity: activities.slice(0, 30),
                    courseWatchTimes: [],
                    topViewers: []
                }
            });
        } catch (error) {
            console.error('Activity aggregation error:', error.message);
            res.status(500).json({ error: 'Failed to fetch activity stats' });
        }
    }
}

module.exports = new AdminController();
