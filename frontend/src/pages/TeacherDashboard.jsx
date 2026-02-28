import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { statsAPI, coursesAPI, videosAPI, documentsAPI, quizzesAPI, categoriesAPI } from '../services/api';
import { FiUsers, FiVideo, FiStar, FiBook, FiPlus, FiEdit2, FiTrash2, FiUpload, FiX, FiChevronDown, FiChevronUp, FiFileText, FiHelpCircle, FiDownload, FiImage } from 'react-icons/fi';
import './Dashboard.css';
import './TeacherDashboard.css';

export default function TeacherDashboard() {
    const { user } = useAuth();
    const [stats, setStats] = useState(null);
    const [courses, setCourses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedCourse, setExpandedCourse] = useState(null);
    const [activeTab, setActiveTab] = useState('videos'); // videos, documents, quizzes

    // Modals
    const [showCourseModal, setShowCourseModal] = useState(false);
    const [showVideoModal, setShowVideoModal] = useState(false);
    const [showDocumentModal, setShowDocumentModal] = useState(false);
    const [showQuizModal, setShowQuizModal] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);
    const [editingVideo, setEditingVideo] = useState(null);
    const [selectedCourseId, setSelectedCourseId] = useState(null);

    // Course data details
    const [courseDocuments, setCourseDocuments] = useState({});
    const [courseQuizzes, setCourseQuizzes] = useState({});

    // Forms
    const [courseForm, setCourseForm] = useState({ title: '', description: '', status: 'DRAFT', categoryId: '', tags: '' });
    const [videoForm, setVideoForm] = useState({ title: '', description: '', file: null });
    const [documentForm, setDocumentForm] = useState({ title: '', file: null });
    const [quizForm, setQuizForm] = useState({
        title: '',
        description: '',
        questions: [{ content: '', answers: [{ content: '', isCorrect: false }, { content: '', isCorrect: false }] }]
    });
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [statsRes, coursesRes, categoriesRes] = await Promise.all([
                statsAPI.getTeacherStats(),
                coursesAPI.getMyCourses(),
                categoriesAPI.getAll()
            ]);
            const teacherStats = statsRes.data.stats;
            const coursesData = coursesRes.data.courses;

            // Merge stats into courses list
            const enrichedCourses = coursesData.map(course => {
                const courseStats = teacherStats.courses?.find(s => s.id === course.id);
                return {
                    ...course,
                    enrollmentCount: courseStats?.enrollmentCount || 0,
                    averageRating: courseStats?.averageRating || 0
                };
            });

            setStats(teacherStats);
            setCourses(enrichedCourses);
            setCategories(categoriesRes.data.categories || []);
        } catch (error) {
            console.error('Error loading data:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadCourseDetails = async (courseId) => {
        try {
            const [docsRes, quizzesRes] = await Promise.all([
                documentsAPI.getByCourse(courseId),
                quizzesAPI.getByCourse(courseId)
            ]);
            setCourseDocuments(prev => ({ ...prev, [courseId]: docsRes.data.documents }));
            setCourseQuizzes(prev => ({ ...prev, [courseId]: quizzesRes.data.quizzes }));
        } catch (error) {
            console.error('Error loading course details:', error);
        }
    };

    // Course Actions
    const openCourseModal = (course = null) => {
        if (course) {
            setEditingCourse(course);
            setCourseForm({
                title: course.title,
                description: course.description || '',
                status: course.status || 'DRAFT',
                categoryId: course.categoryId || '',
                tags: course.tags?.map(t => t.name).join(', ') || ''
            });
        } else {
            setEditingCourse(null);
            setCourseForm({ title: '', description: '', status: 'DRAFT', categoryId: '', tags: '' });
        }
        setShowCourseModal(true);
    };

    const handleCourseSubmit = async (e) => {
        e.preventDefault();
        try {
            const courseData = {
                ...courseForm,
                tags: courseForm.tags.split(',').map(t => t.trim()).filter(t => t)
            };

            if (editingCourse) {
                await coursesAPI.update(editingCourse.id, courseData);
            } else {
                await coursesAPI.create(courseData);
            }
            setShowCourseModal(false);
            loadData();
        } catch (error) {
            console.error('Error saving course:', error);
        }
    };

    const handleDeleteCourse = async (courseId) => {
        if (!window.confirm('Supprimer ce cours et tout son contenu ?')) return;
        try {
            await coursesAPI.delete(courseId);
            loadData();
        } catch (error) {
            console.error('Error deleting course:', error);
        }
    };

    const handleThumbnailUpload = async (courseId, file) => {
        if (!file) return;
        const formData = new FormData();
        formData.append('thumbnail', file);
        try {
            await coursesAPI.uploadThumbnail(courseId, formData);
            loadData();
        } catch (error) {
            console.error('Error uploading thumbnail:', error);
            alert('Erreur lors de l\'upload de l\'image');
        }
    };

    // Video Actions
    const openVideoModal = (courseId, video = null) => {
        setSelectedCourseId(courseId);
        if (video) {
            setEditingVideo(video);
            setVideoForm({ title: video.title, description: video.description || '', file: null });
        } else {
            setEditingVideo(null);
            setVideoForm({ title: '', description: '', file: null });
        }
        setShowVideoModal(true);
    };

    const handleVideoSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingVideo) {
                await videosAPI.update(editingVideo.id, {
                    title: videoForm.title,
                    description: videoForm.description
                });
            } else {
                if (!videoForm.file) {
                    alert('Veuillez sélectionner une vidéo');
                    return;
                }
                setUploading(true);
                const formData = new FormData();
                formData.append('video', videoForm.file);
                formData.append('title', videoForm.title);
                formData.append('description', videoForm.description);
                await videosAPI.upload(selectedCourseId, formData);
            }
            setShowVideoModal(false);
            setUploading(false);
            loadData();
        } catch (error) {
            console.error('Error saving video:', error);
            setUploading(false);
        }
    };

    const handleDeleteVideo = async (videoId) => {
        if (!window.confirm('Supprimer cette vidéo ?')) return;
        try {
            await videosAPI.delete(videoId);
            loadData();
        } catch (error) {
            console.error('Error deleting video:', error);
        }
    };

    // Document Actions
    const openDocumentModal = (courseId) => {
        setSelectedCourseId(courseId);
        setDocumentForm({ title: '', file: null });
        setShowDocumentModal(true);
    };

    const handleDocumentSubmit = async (e) => {
        e.preventDefault();
        if (!documentForm.file) {
            alert('Veuillez sélectionner un fichier');
            return;
        }
        try {
            setUploading(true);
            const formData = new FormData();
            formData.append('document', documentForm.file);
            formData.append('title', documentForm.title || documentForm.file.name);
            await documentsAPI.upload(selectedCourseId, formData);
            setShowDocumentModal(false);
            setUploading(false);
            loadCourseDetails(selectedCourseId);
        } catch (error) {
            console.error('Error uploading document:', error);
            setUploading(false);
        }
    };

    const handleDeleteDocument = async (docId, courseId) => {
        if (!window.confirm('Supprimer ce document ?')) return;
        try {
            await documentsAPI.delete(docId);
            loadCourseDetails(courseId);
        } catch (error) {
            console.error('Error deleting document:', error);
        }
    };

    // Quiz Actions
    const openQuizModal = (courseId) => {
        setSelectedCourseId(courseId);
        setQuizForm({
            title: '',
            description: '',
            questions: [{ content: '', answers: [{ content: '', isCorrect: false }, { content: '', isCorrect: false }] }]
        });
        setShowQuizModal(true);
    };

    const addQuestion = () => {
        setQuizForm(prev => ({
            ...prev,
            questions: [...prev.questions, { content: '', answers: [{ content: '', isCorrect: false }, { content: '', isCorrect: false }] }]
        }));
    };

    const removeQuestion = (qIndex) => {
        setQuizForm(prev => ({
            ...prev,
            questions: prev.questions.filter((_, i) => i !== qIndex)
        }));
    };

    const updateQuestion = (qIndex, content) => {
        setQuizForm(prev => ({
            ...prev,
            questions: prev.questions.map((q, i) => i === qIndex ? { ...q, content } : q)
        }));
    };

    const addAnswer = (qIndex) => {
        setQuizForm(prev => ({
            ...prev,
            questions: prev.questions.map((q, i) =>
                i === qIndex ? { ...q, answers: [...q.answers, { content: '', isCorrect: false }] } : q
            )
        }));
    };

    const updateAnswer = (qIndex, aIndex, field, value) => {
        setQuizForm(prev => ({
            ...prev,
            questions: prev.questions.map((q, i) =>
                i === qIndex ? {
                    ...q,
                    answers: q.answers.map((a, j) => {
                        if (j === aIndex) {
                            return { ...a, [field]: value };
                        }
                        // If setting isCorrect true, unset others
                        if (field === 'isCorrect' && value) {
                            return { ...a, isCorrect: false };
                        }
                        return a;
                    })
                } : q
            )
        }));
    };

    const handleQuizSubmit = async (e) => {
        e.preventDefault();
        // Validate
        if (!quizForm.title.trim()) {
            alert('Veuillez entrer un titre pour le quiz');
            return;
        }
        for (const q of quizForm.questions) {
            if (!q.content.trim()) {
                alert('Toutes les questions doivent avoir un contenu');
                return;
            }
            if (!q.answers.some(a => a.isCorrect)) {
                alert('Chaque question doit avoir une bonne réponse');
                return;
            }
        }

        try {
            await quizzesAPI.create(selectedCourseId, quizForm);
            setShowQuizModal(false);
            loadCourseDetails(selectedCourseId);
        } catch (error) {
            console.error('Error creating quiz:', error);
        }
    };

    const handleDeleteQuiz = async (quizId, courseId) => {
        if (!window.confirm('Supprimer ce quiz ?')) return;
        try {
            await quizzesAPI.delete(quizId);
            loadCourseDetails(courseId);
        } catch (error) {
            console.error('Error deleting quiz:', error);
        }
    };

    const toggleCourseExpand = (courseId) => {
        if (expandedCourse === courseId) {
            setExpandedCourse(null);
        } else {
            setExpandedCourse(courseId);
            loadCourseDetails(courseId);
        }
    };

    const formatDuration = (seconds) => {
        if (!seconds) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const formatFileSize = (bytes) => {
        if (!bytes) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    if (loading) {
        return <div className="loader"><div className="spinner"></div></div>;
    }

    return (
        <div className="dashboard">
            <div className="dashboard-header">
                <div>
                    <h1>Dashboard Enseignant</h1>
                    <p>Bienvenue, {user?.firstName} !</p>
                </div>
                <button className="btn btn-primary" onClick={() => openCourseModal()}>
                    <FiPlus /> Nouveau cours
                </button>
            </div>

            {/* Stats Cards */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon"><FiBook /></div>
                    <div className="stat-info">
                        <span className="stat-value">{stats?.totalCourses || 0}</span>
                        <span className="stat-label">Cours</span>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon"><FiUsers /></div>
                    <div className="stat-info">
                        <span className="stat-value">{stats?.totalEnrollments || 0}</span>
                        <span className="stat-label">Étudiants</span>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon"><FiVideo /></div>
                    <div className="stat-info">
                        <span className="stat-value">{stats?.totalVideos || 0}</span>
                        <span className="stat-label">Vidéos</span>
                    </div>
                </div>
                <div className="stat-card">
                    <div className="stat-icon"><FiStar /></div>
                    <div className="stat-info">
                        <span className="stat-value">{stats?.averageRating || 'N/A'}</span>
                        <span className="stat-label">Note moyenne</span>
                    </div>
                </div>
            </div>

            {/* Courses List */}
            <div className="dashboard-section">
                <h2>Mes cours</h2>

                {courses.length === 0 ? (
                    <div className="empty-state">
                        <p>Aucun cours créé. Commencez par créer votre premier cours !</p>
                    </div>
                ) : (
                    <div className="courses-list">
                        {courses.map(course => (
                            <div key={course.id} className="course-item">
                                <div className="course-header" onClick={() => toggleCourseExpand(course.id)}>
                                    <div className="course-thumb-wrapper">
                                        <div className="course-thumb-mini">
                                            {course.thumbnail ? (
                                                <img src={course.thumbnail.startsWith('http') ? course.thumbnail : `http://${window.location.hostname}:8080${course.thumbnail}`} alt={course.title} />
                                            ) : (
                                                <div className="thumb-placeholder"><FiImage /></div>
                                            )}
                                        </div>
                                        <label className="thumb-upload-btn" onClick={(e) => e.stopPropagation()} title="Changer l'image">
                                            <FiImage />
                                            <input
                                                type="file"
                                                accept="image/*"
                                                hidden
                                                onChange={(e) => handleThumbnailUpload(course.id, e.target.files[0])}
                                            />
                                        </label>
                                    </div>
                                    <div className="course-info">
                                        <h3>{course.title}</h3>
                                        <div className="course-meta">
                                            <span className={`badge badge-${course.status === 'PUBLISHED' ? 'success' : 'primary'}`}>
                                                {course.status === 'PUBLISHED' ? 'Publié' : course.status === 'DRAFT' ? 'Brouillon' : 'Archivé'}
                                            </span>
                                            <span>{course._count?.videos || 0} vidéos</span>
                                            <span>{course.enrollmentCount || 0} étudiants</span>
                                        </div>
                                    </div>
                                    <div className="course-actions">
                                        <button className="btn-icon" onClick={(e) => { e.stopPropagation(); openCourseModal(course); }}>
                                            <FiEdit2 />
                                        </button>
                                        <button className="btn-icon danger" onClick={(e) => { e.stopPropagation(); handleDeleteCourse(course.id); }}>
                                            <FiTrash2 />
                                        </button>
                                        {expandedCourse === course.id ? <FiChevronUp /> : <FiChevronDown />}
                                    </div>
                                </div>

                                {expandedCourse === course.id && (
                                    <div className="course-content">
                                        {/* Tabs */}
                                        <div className="content-tabs">
                                            <button
                                                className={`tab-btn ${activeTab === 'videos' ? 'active' : ''}`}
                                                onClick={() => setActiveTab('videos')}
                                            >
                                                <FiVideo /> Vidéos ({course.videos?.length || 0})
                                            </button>
                                            <button
                                                className={`tab-btn ${activeTab === 'documents' ? 'active' : ''}`}
                                                onClick={() => setActiveTab('documents')}
                                            >
                                                <FiFileText /> Documents ({courseDocuments[course.id]?.length || 0})
                                            </button>
                                            <button
                                                className={`tab-btn ${activeTab === 'quizzes' ? 'active' : ''}`}
                                                onClick={() => setActiveTab('quizzes')}
                                            >
                                                <FiHelpCircle /> Quiz ({courseQuizzes[course.id]?.length || 0})
                                            </button>
                                        </div>

                                        {/* Videos Tab */}
                                        {activeTab === 'videos' && (
                                            <div className="tab-content">
                                                <div className="content-header">
                                                    <h4>Vidéos du cours</h4>
                                                    <button className="btn btn-secondary btn-sm" onClick={() => openVideoModal(course.id)}>
                                                        <FiUpload /> Ajouter
                                                    </button>
                                                </div>
                                                {course.videos?.length === 0 ? (
                                                    <p className="empty-text">Aucune vidéo</p>
                                                ) : (
                                                    <div className="items-list">
                                                        {course.videos?.map((video, index) => (
                                                            <div key={video.id} className="list-item">
                                                                <span className="item-order">{index + 1}</span>
                                                                <div className="item-info">
                                                                    <span className="item-title">{video.title}</span>
                                                                    <span className="item-meta">{formatDuration(video.duration)}</span>
                                                                </div>
                                                                <div className="item-actions">
                                                                    <button className="btn-icon" onClick={() => openVideoModal(course.id, video)}>
                                                                        <FiEdit2 />
                                                                    </button>
                                                                    <button className="btn-icon danger" onClick={() => handleDeleteVideo(video.id)}>
                                                                        <FiTrash2 />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Documents Tab */}
                                        {activeTab === 'documents' && (
                                            <div className="tab-content">
                                                <div className="content-header">
                                                    <h4>Documents du cours</h4>
                                                    <button className="btn btn-secondary btn-sm" onClick={() => openDocumentModal(course.id)}>
                                                        <FiUpload /> Ajouter
                                                    </button>
                                                </div>
                                                {!courseDocuments[course.id] || courseDocuments[course.id].length === 0 ? (
                                                    <p className="empty-text">Aucun document</p>
                                                ) : (
                                                    <div className="items-list">
                                                        {courseDocuments[course.id]?.map(doc => (
                                                            <div key={doc.id} className="list-item">
                                                                <FiFileText className="item-icon" />
                                                                <div className="item-info">
                                                                    <span className="item-title">{doc.title}</span>
                                                                    <span className="item-meta">{formatFileSize(doc.fileSize)}</span>
                                                                </div>
                                                                <div className="item-actions">
                                                                    <a href={doc.filePath.startsWith('http') ? doc.filePath : `http://${window.location.hostname}:8080/uploads/documents/${doc.filename}`} target="_blank" rel="noopener noreferrer" className="btn-icon">
                                                                        <FiDownload />
                                                                    </a>
                                                                    <button className="btn-icon danger" onClick={() => handleDeleteDocument(doc.id, course.id)}>
                                                                        <FiTrash2 />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Quizzes Tab */}
                                        {activeTab === 'quizzes' && (
                                            <div className="tab-content">
                                                <div className="content-header">
                                                    <h4>Quiz du cours</h4>
                                                    <button className="btn btn-secondary btn-sm" onClick={() => openQuizModal(course.id)}>
                                                        <FiPlus /> Créer un quiz
                                                    </button>
                                                </div>
                                                {!courseQuizzes[course.id] || courseQuizzes[course.id].length === 0 ? (
                                                    <p className="empty-text">Aucun quiz</p>
                                                ) : (
                                                    <div className="items-list">
                                                        {courseQuizzes[course.id]?.map(quiz => (
                                                            <div key={quiz.id} className="list-item">
                                                                <FiHelpCircle className="item-icon" />
                                                                <div className="item-info">
                                                                    <span className="item-title">{quiz.title}</span>
                                                                    <span className="item-meta">
                                                                        {quiz._count?.questions || 0} questions • {quiz._count?.submissions || 0} soumissions
                                                                    </span>
                                                                </div>
                                                                <div className="item-actions">
                                                                    <button className="btn-icon danger" onClick={() => handleDeleteQuiz(quiz.id, course.id)}>
                                                                        <FiTrash2 />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Course Modal */}
            {showCourseModal && (
                <div className="modal-overlay" onClick={() => setShowCourseModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingCourse ? 'Modifier le cours' : 'Nouveau cours'}</h2>
                            <button className="btn-icon" onClick={() => setShowCourseModal(false)}><FiX /></button>
                        </div>
                        <form onSubmit={handleCourseSubmit}>
                            <div className="input-group">
                                <label>Titre</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={courseForm.title}
                                    onChange={e => setCourseForm({ ...courseForm, title: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="input-group">
                                <label>Description</label>
                                <textarea
                                    className="input"
                                    rows={4}
                                    value={courseForm.description}
                                    onChange={e => setCourseForm({ ...courseForm, description: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="input-group">
                                <label>Catégorie</label>
                                <select
                                    className="input"
                                    value={courseForm.categoryId}
                                    onChange={e => setCourseForm({ ...courseForm, categoryId: e.target.value })}
                                >
                                    <option value="">— Sélectionner une catégorie —</option>
                                    {categories.map(cat => (
                                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="input-group">
                                <label>Statut</label>
                                <select
                                    className="input"
                                    value={courseForm.status}
                                    onChange={e => setCourseForm({ ...courseForm, status: e.target.value })}
                                >
                                    <option value="DRAFT">Brouillon</option>
                                    <option value="PUBLISHED">Publié</option>
                                    <option value="ARCHIVED">Archivé</option>
                                </select>
                            </div>
                            <div className="input-group">
                                <label>Tags (séparés par des virgules)</label>
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="ex: react, javascript, frontend"
                                    value={courseForm.tags}
                                    onChange={e => setCourseForm({ ...courseForm, tags: e.target.value })}
                                />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowCourseModal(false)}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    {editingCourse ? 'Enregistrer' : 'Créer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Video Modal */}
            {showVideoModal && (
                <div className="modal-overlay" onClick={() => !uploading && setShowVideoModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingVideo ? 'Modifier la vidéo' : 'Ajouter une vidéo'}</h2>
                            <button className="btn-icon" onClick={() => !uploading && setShowVideoModal(false)} disabled={uploading}>
                                <FiX />
                            </button>
                        </div>
                        <form onSubmit={handleVideoSubmit}>
                            <div className="input-group">
                                <label>Titre</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={videoForm.title}
                                    onChange={e => setVideoForm({ ...videoForm, title: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="input-group">
                                <label>Description</label>
                                <textarea
                                    className="input"
                                    rows={3}
                                    value={videoForm.description}
                                    onChange={e => setVideoForm({ ...videoForm, description: e.target.value })}
                                />
                            </div>
                            {!editingVideo && (
                                <div className="input-group">
                                    <label>Fichier vidéo</label>
                                    <div className="file-input">
                                        <input
                                            type="file"
                                            accept="video/*"
                                            onChange={e => setVideoForm({ ...videoForm, file: e.target.files[0] })}
                                            required
                                        />
                                        {videoForm.file && <span className="file-name">{videoForm.file.name}</span>}
                                    </div>
                                </div>
                            )}
                            {uploading && (
                                <div className="upload-progress">
                                    <div className="progress-bar"><div className="progress-fill"></div></div>
                                    <span>Upload en cours...</span>
                                </div>
                            )}
                            <div className="modal-actions">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowVideoModal(false)} disabled={uploading}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={uploading}>
                                    {uploading ? 'Upload...' : editingVideo ? 'Enregistrer' : 'Uploader'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Document Modal */}
            {showDocumentModal && (
                <div className="modal-overlay" onClick={() => !uploading && setShowDocumentModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Ajouter un document</h2>
                            <button className="btn-icon" onClick={() => !uploading && setShowDocumentModal(false)} disabled={uploading}>
                                <FiX />
                            </button>
                        </div>
                        <form onSubmit={handleDocumentSubmit}>
                            <div className="input-group">
                                <label>Titre (optionnel)</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={documentForm.title}
                                    onChange={e => setDocumentForm({ ...documentForm, title: e.target.value })}
                                    placeholder="Utiliser le nom du fichier si vide"
                                />
                            </div>
                            <div className="input-group">
                                <label>Document (PDF, DOC, PPT, XLS, TXT)</label>
                                <div className="file-input">
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                                        onChange={e => setDocumentForm({ ...documentForm, file: e.target.files[0] })}
                                        required
                                    />
                                    {documentForm.file && <span className="file-name">{documentForm.file.name}</span>}
                                </div>
                            </div>
                            {uploading && (
                                <div className="upload-progress">
                                    <div className="progress-bar"><div className="progress-fill"></div></div>
                                    <span>Upload en cours...</span>
                                </div>
                            )}
                            <div className="modal-actions">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowDocumentModal(false)} disabled={uploading}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={uploading}>
                                    {uploading ? 'Upload...' : 'Uploader'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Quiz Modal */}
            {showQuizModal && (
                <div className="modal-overlay" onClick={() => setShowQuizModal(false)}>
                    <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Créer un quiz</h2>
                            <button className="btn-icon" onClick={() => setShowQuizModal(false)}><FiX /></button>
                        </div>
                        <form onSubmit={handleQuizSubmit}>
                            <div className="input-group">
                                <label>Titre du quiz</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={quizForm.title}
                                    onChange={e => setQuizForm({ ...quizForm, title: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="input-group">
                                <label>Description (optionnel)</label>
                                <textarea
                                    className="input"
                                    rows={2}
                                    value={quizForm.description}
                                    onChange={e => setQuizForm({ ...quizForm, description: e.target.value })}
                                />
                            </div>

                            <div className="questions-builder">
                                <h4>Questions</h4>
                                {quizForm.questions.map((question, qIndex) => (
                                    <div key={qIndex} className="question-builder">
                                        <div className="question-header-builder">
                                            <span>Question {qIndex + 1}</span>
                                            {quizForm.questions.length > 1 && (
                                                <button type="button" className="btn-icon danger" onClick={() => removeQuestion(qIndex)}>
                                                    <FiX />
                                                </button>
                                            )}
                                        </div>
                                        <input
                                            type="text"
                                            className="input"
                                            placeholder="Entrez la question..."
                                            value={question.content}
                                            onChange={e => updateQuestion(qIndex, e.target.value)}
                                            required
                                        />
                                        <div className="answers-builder">
                                            {question.answers.map((answer, aIndex) => (
                                                <div key={aIndex} className="answer-builder">
                                                    <input
                                                        type="radio"
                                                        name={`correct-${qIndex}`}
                                                        checked={answer.isCorrect}
                                                        onChange={() => updateAnswer(qIndex, aIndex, 'isCorrect', true)}
                                                    />
                                                    <input
                                                        type="text"
                                                        className="input"
                                                        placeholder={`Réponse ${aIndex + 1}`}
                                                        value={answer.content}
                                                        onChange={e => updateAnswer(qIndex, aIndex, 'content', e.target.value)}
                                                        required
                                                    />
                                                </div>
                                            ))}
                                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => addAnswer(qIndex)}>
                                                + Ajouter une réponse
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                <button type="button" className="btn btn-secondary" onClick={addQuestion}>
                                    <FiPlus /> Ajouter une question
                                </button>
                            </div>

                            <div className="modal-actions">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowQuizModal(false)}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    Créer le quiz
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
