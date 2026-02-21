import axios from 'axios';

const api = axios.create({
    baseURL: '/api',
    headers: {
        'Content-Type': 'application/json'
    }
});

// Request interceptor - add auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor - handle token refresh
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            try {
                const refreshToken = localStorage.getItem('refreshToken');
                if (refreshToken) {
                    const response = await axios.post('/api/auth/refresh', { refreshToken });
                    const { token, refreshToken: newRefreshToken } = response.data;

                    localStorage.setItem('token', token);
                    localStorage.setItem('refreshToken', newRefreshToken);

                    originalRequest.headers.Authorization = `Bearer ${token}`;
                    return api(originalRequest);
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

export default api;

// API helper functions
export const authAPI = {
    login: (email, password) => api.post('/auth/login', { email, password }),
    register: (data) => api.post('/auth/register', data),
    me: () => api.get('/auth/me')
};

export const coursesAPI = {
    getAll: (params) => api.get('/courses', { params }),
    getRecommendations: () => api.get('/courses/recommendations'),
    getById: (id) => api.get(`/courses/${id}`),
    create: (data) => api.post('/courses', data),
    update: (id, data) => api.patch(`/courses/${id}`, data),
    delete: (id) => api.delete(`/courses/${id}`),
    enroll: (id) => api.post(`/courses/${id}/enroll`),
    unenroll: (id) => api.delete(`/courses/${id}/enroll`),
    getMyEnrollments: () => api.get('/courses/user/enrollments'),
    getMyCourses: () => api.get('/courses/user/teaching'),
    uploadThumbnail: (id, formData) => api.patch(`/courses/${id}/thumbnail`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    })
};

export const videosAPI = {
    getById: (id) => api.get(`/videos/${id}`),
    upload: (courseId, formData) => api.post(`/videos/course/${courseId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    }),
    update: (id, data) => api.patch(`/videos/${id}`, data),
    delete: (id) => api.delete(`/videos/${id}`),
    updateProgress: (id, progress, completed) => api.post(`/videos/${id}/progress`, { progress, completed }),
    getProgress: (id) => api.get(`/videos/${id}/progress`)
};


export const playlistsAPI = {
    getAll: () => api.get('/playlists'),
    getById: (id) => api.get(`/playlists/${id}`),
    create: (data) => api.post('/playlists', data),
    update: (id, data) => api.patch(`/playlists/${id}`, data),
    delete: (id) => api.delete(`/playlists/${id}`),
    addVideo: (id, videoId) => api.post(`/playlists/${id}/videos`, { videoId }),
    removeVideo: (id, videoId) => api.delete(`/playlists/${id}/videos/${videoId}`)
};

export const commentsAPI = {
    getByCourse: (courseId, params) => api.get(`/comments/course/${courseId}`, { params }),
    create: (courseId, content) => api.post(`/comments/course/${courseId}`, { content }),
    delete: (id) => api.delete(`/comments/${id}`)
};

export const ratingsAPI = {
    getByCourse: (courseId) => api.get(`/ratings/course/${courseId}`),
    getMyRating: (courseId) => api.get(`/ratings/course/${courseId}/me`),
    rate: (courseId, score) => api.post(`/ratings/course/${courseId}`, { score })
};

export const statsAPI = {
    getTeacherStats: () => api.get('/stats/teacher'),
    getCourseStats: (courseId) => api.get(`/stats/course/${courseId}`),
    getGlobalStats: () => api.get('/stats/global'),
    getWatchStats: () => api.get('/stats/watch')
};

export const categoriesAPI = {
    getAll: () => api.get('/categories'),
    getById: (id) => api.get(`/categories/${id}`),
    create: (data) => api.post('/categories', data),
    update: (id, data) => api.patch(`/categories/${id}`, data),
    delete: (id) => api.delete(`/categories/${id}`)
};

export const documentsAPI = {
    getByCourse: (courseId) => api.get(`/documents/course/${courseId}`),
    upload: (courseId, formData) => api.post(`/documents/course/${courseId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    }),
    update: (id, data) => api.patch(`/documents/${id}`, data),
    delete: (id) => api.delete(`/documents/${id}`)
};

export const quizzesAPI = {
    getByCourse: (courseId) => api.get(`/quizzes/course/${courseId}`),
    getById: (id) => api.get(`/quizzes/${id}`),
    create: (courseId, data) => api.post(`/quizzes/course/${courseId}`, data),
    update: (id, data) => api.patch(`/quizzes/${id}`, data),
    delete: (id) => api.delete(`/quizzes/${id}`),
    addQuestion: (quizId, data) => api.post(`/quizzes/${quizId}/questions`, data),
    deleteQuestion: (questionId) => api.delete(`/quizzes/questions/${questionId}`),
    submit: (quizId, answers) => api.post(`/quizzes/${quizId}/submit`, { answers }),
    reset: (id) => api.post(`/quizzes/${id}/reset`),
    getMyResults: () => api.get('/quizzes/my-results')
};

export const adminAPI = {
    getUsers: (params) => api.get('/admin/users', { params }),
    createUser: (data) => api.post('/admin/users', data),
    updateUser: (id, data) => api.patch(`/admin/users/${id}`, data),
    deleteUser: (id) => api.delete(`/admin/users/${id}`),
    getCourses: (params) => api.get('/admin/courses', { params }),
    updateCourseStatus: (id, status) => api.patch(`/admin/courses/${id}/status`, { status }),
    deleteCourse: (id) => api.delete(`/admin/courses/${id}`),
    getComments: (params) => api.get('/admin/comments', { params }),
    deleteComment: (id) => api.delete(`/admin/comments/${id}`),
    getRatings: (params) => api.get('/admin/ratings', { params }),
    deleteRating: (id) => api.delete(`/admin/ratings/${id}`),
    getActivity: () => api.get('/admin/activity')
};

export const classesAPI = {
    getAll: () => api.get('/classes'),
    getById: (id) => api.get(`/classes/${id}`),
    create: (data) => api.post('/classes', data),
    update: (id, data) => api.patch(`/classes/${id}`, data),
    delete: (id) => api.delete(`/classes/${id}`),
    addStudent: (classId, studentId) => api.post(`/classes/${classId}/students`, { studentId }),
    removeStudent: (classId, studentId) => api.delete(`/classes/${classId}/students/${studentId}`),
    getUnassignedStudents: () => api.get('/classes/unassigned-students')
};

export const livestreamAPI = {
    create: (data) => api.post('/livestreams', data),
    getAll: (params) => api.get('/livestreams', { params }),
    getMy: () => api.get('/livestreams/my'),
    getById: (id) => api.get(`/livestreams/${id}`),
    update: (id, data) => api.patch(`/livestreams/${id}`, data),
    delete: (id) => api.delete(`/livestreams/${id}`)
};
