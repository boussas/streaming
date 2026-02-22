import axios from 'axios';

const createAPI = (port) => {
    const instance = axios.create({
        baseURL: `http://${window.location.hostname}:${port}/api`,
        headers: {
            'Content-Type': 'application/json'
        }
    });

    instance.interceptors.request.use(
        (config) => {
            const token = localStorage.getItem('token');
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
            return config;
        },
        (error) => Promise.reject(error)
    );

    instance.interceptors.response.use(
        (response) => response,
        async (error) => {
            const originalRequest = error.config;
            if (error.response?.status === 401 && !originalRequest._retry) {
                originalRequest._retry = true;
                try {
                    const refreshToken = localStorage.getItem('refreshToken');
                    if (refreshToken) {
                        // Use IAM service direct port for token refresh
                        const response = await axios.post(`http://${window.location.hostname}:3001/api/auth/refresh`, { refreshToken });
                        const { token, refreshToken: newRefreshToken } = response.data;
                        localStorage.setItem('token', token);
                        localStorage.setItem('refreshToken', newRefreshToken);
                        originalRequest.headers.Authorization = `Bearer ${token}`;
                        return instance(originalRequest);
                    }
                } catch (refreshError) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('refreshToken');
                    window.location.href = '/login';
                }
            }
            return Promise.reject(error);
        }
    );

    return instance;
};

const iamAPI = createAPI(3001);
const catalogAPI = createAPI(3002);
const learningAPI = createAPI(3003);
const socialAPI = createAPI(3004);
const mediaAPI = createAPI(3005);
const adminAPI_instance = createAPI(3006);

export const authAPI = {
    login: (email, password) => iamAPI.post('/auth/login', { email, password }),
    register: (data) => iamAPI.post('/auth/register', data),
    me: () => iamAPI.get('/auth/me')
};

export const usersAPI = {
    update: (id, data) => iamAPI.patch(`/users/${id}`, data)
};

export const coursesAPI = {
    getAll: (params) => catalogAPI.get('/courses', { params }),
    getRecommendations: () => catalogAPI.get('/courses/recent'),
    getById: (id) => catalogAPI.get(`/courses/${id}`),
    create: (data) => catalogAPI.post('/courses', data),
    update: (id, data) => catalogAPI.patch(`/courses/${id}`, data),
    delete: (id) => catalogAPI.delete(`/courses/${id}`),
    enroll: (id) => learningAPI.post(`/enrollments/course/${id}`),
    unenroll: (id) => learningAPI.delete(`/enrollments/course/${id}`),
    checkEnrollment: (id) => learningAPI.get(`/enrollments/course/${id}/status`),
    getMyEnrollments: () => learningAPI.get('/enrollments/my'),
    getMyCourses: () => catalogAPI.get('/courses/user/teaching'),
    uploadThumbnail: (id, formData) => catalogAPI.patch(`/courses/${id}/thumbnail`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    })
};

export const videosAPI = {
    getById: (id) => catalogAPI.get(`/videos/${id}`),
    upload: (courseId, formData) => catalogAPI.post(`/videos/course/${courseId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    }),
    update: (id, data) => catalogAPI.patch(`/videos/${id}`, data),
    delete: (id) => catalogAPI.delete(`/videos/${id}`),
    updateProgress: (id, progress, completed) => learningAPI.post(`/progress/video/${id}`, { progress, completed }),
    getProgress: (id) => learningAPI.get(`/progress/video/${id}`)
};


export const playlistsAPI = {
    getAll: () => socialAPI.get('/playlists'),
    getById: (id) => socialAPI.get(`/playlists/${id}`),
    create: (data) => socialAPI.post('/playlists', data),
    update: (id, data) => socialAPI.patch(`/playlists/${id}`, data),
    delete: (id) => socialAPI.delete(`/playlists/${id}`),
    addVideo: (id, videoId) => socialAPI.post(`/playlists/${id}/videos`, { videoId }),
    removeVideo: (id, videoId) => socialAPI.delete(`/playlists/${id}/videos/${videoId}`)
};

export const commentsAPI = {
    getByVideo: (videoId, params) => socialAPI.get(`/comments/video/${videoId}`, { params }),
    create: (videoId, content) => socialAPI.post(`/comments/video/${videoId}`, { content }),
    delete: (id) => socialAPI.delete(`/comments/${id}`)
};

export const ratingsAPI = {
    getByCourse: (courseId) => socialAPI.get(`/ratings/course/${courseId}`),
    getMyRating: (courseId) => socialAPI.get(`/ratings/course/${courseId}/me`),
    rate: (courseId, score) => socialAPI.post(`/ratings/course/${courseId}`, { score })
};

export const statsAPI = {
    getTeacherStats: () => adminAPI_instance.get('/stats/teacher'),
    getCourseStats: (courseId) => adminAPI_instance.get(`/stats/course/${courseId}`),
    getBatchStats: (courseIds) => adminAPI_instance.post('/stats/batch', { courseIds }),
    getGlobalStats: () => adminAPI_instance.get('/stats/global'),
    getWatchStats: () => adminAPI_instance.get('/stats/watch')
};

export const categoriesAPI = {
    getAll: () => catalogAPI.get('/categories'),
    getById: (id) => catalogAPI.get(`/categories/${id}`),
    create: (data) => catalogAPI.post('/categories', data),
    update: (id, data) => catalogAPI.patch(`/categories/${id}`, data),
    delete: (id) => catalogAPI.delete(`/categories/${id}`)
};

export const documentsAPI = {
    getByCourse: (courseId) => catalogAPI.get(`/documents/course/${courseId}`),
    upload: (courseId, formData) => catalogAPI.post(`/documents/course/${courseId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    }),
    update: (id, data) => catalogAPI.patch(`/documents/${id}`, data),
    delete: (id) => catalogAPI.delete(`/documents/${id}`)
};

export const quizzesAPI = {
    getByCourse: (courseId) => learningAPI.get(`/quizzes/course/${courseId}`),
    getById: (id) => learningAPI.get(`/quizzes/${id}`),
    create: (courseId, data) => learningAPI.post(`/quizzes/course/${courseId}`, data),
    update: (id, data) => learningAPI.patch(`/quizzes/${id}`, data),
    delete: (id) => learningAPI.delete(`/quizzes/${id}`),
    addQuestion: (quizId, data) => learningAPI.post(`/quizzes/${quizId}/questions`, data),
    deleteQuestion: (questionId) => learningAPI.delete(`/quizzes/questions/${questionId}`),
    submit: (quizId, answers) => learningAPI.post(`/quizzes/${quizId}/submit`, { answers }),
    reset: (id) => learningAPI.post(`/quizzes/${id}/reset`),
    getMyResults: () => learningAPI.get('/quizzes/my-results')
};

export const adminAPI = {
    getUsers: (params) => adminAPI_instance.get('/admin/users', { params }),
    createUser: (data) => adminAPI_instance.post('/admin/users', data),
    updateUser: (id, data) => adminAPI_instance.patch(`/admin/users/${id}`, data),
    deleteUser: (id) => adminAPI_instance.delete(`/admin/users/${id}`),
    getCourses: (params) => adminAPI_instance.get('/admin/courses', { params }),
    updateCourseStatus: (id, status) => adminAPI_instance.patch(`/admin/courses/${id}/status`, { status }),
    deleteCourse: (id) => adminAPI_instance.delete(`/admin/courses/${id}`),
    getComments: (params) => adminAPI_instance.get('/admin/comments', { params }),
    deleteComment: (id) => adminAPI_instance.delete(`/admin/comments/${id}`),
    getRatings: (params) => adminAPI_instance.get('/admin/ratings', { params }),
    deleteRating: (id) => adminAPI_instance.delete(`/admin/ratings/${id}`),
    getActivity: () => adminAPI_instance.get('/admin/activity')
};

export const classesAPI = {
    getAll: () => iamAPI.get('/classes'),
    getById: (id) => iamAPI.get(`/classes/${id}`),
    create: (data) => iamAPI.post('/classes', data),
    update: (id, data) => iamAPI.patch(`/classes/${id}`, data),
    delete: (id) => iamAPI.delete(`/classes/${id}`),
    addStudent: (classId, studentId) => iamAPI.post(`/classes/${classId}/students`, { studentId }),
    removeStudent: (classId, studentId) => iamAPI.delete(`/classes/${classId}/students/${studentId}`),
    getUnassignedStudents: () => iamAPI.get('/classes/unassigned-students')
};

export const livestreamAPI = {
    create: (data) => mediaAPI.post('/livestreams', data),
    getAll: (params) => mediaAPI.get('/livestreams', { params }),
    getMy: () => mediaAPI.get('/livestreams/my'),
    getById: (id) => mediaAPI.get(`/livestreams/${id}`),
    update: (id, data) => mediaAPI.patch(`/livestreams/${id}`, data),
    delete: (id) => mediaAPI.delete(`/livestreams/${id}`)
};
