import { useState, useEffect } from 'react';
import { statsAPI, adminAPI, classesAPI, categoriesAPI } from '../services/api';
import { FiUsers, FiBook, FiVideo, FiClock, FiTrendingUp, FiPlus, FiEdit2, FiTrash2, FiX, FiSearch, FiLayers, FiUserPlus, FiUserMinus, FiEye, FiArchive, FiCheckCircle, FiStar, FiTag, FiMessageSquare, FiShield, FiActivity, FiPlay, FiList, FiUpload, FiHelpCircle, FiFileText } from 'react-icons/fi';
import './Dashboard.css';

export default function AdminDashboard() {
    const [activeTab, setActiveTab] = useState('stats');
    const [stats, setStats] = useState(null);
    const [users, setUsers] = useState([]);
    const [classes, setClasses] = useState([]);
    const [courses, setCourses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [selectedClass, setSelectedClass] = useState(null);
    const [unassignedStudents, setUnassignedStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [roleFilter, setRoleFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [courseStatusFilter, setCourseStatusFilter] = useState('');
    const [courseCategoryFilter, setCourseCategoryFilter] = useState('');
    const [courseSearch, setCourseSearch] = useState('');
    const [moderationComments, setModerationComments] = useState([]);
    const [moderationRatings, setModerationRatings] = useState([]);
    const [moderationSubTab, setModerationSubTab] = useState('comments');
    const [commentSearch, setCommentSearch] = useState('');
    const [ratingScoreFilter, setRatingScoreFilter] = useState('');
    const [activityData, setActivityData] = useState(null);

    // Modal states
    const [showUserModal, setShowUserModal] = useState(false);
    const [showClassModal, setShowClassModal] = useState(false);
    const [showAddStudentModal, setShowAddStudentModal] = useState(false);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [editingClass, setEditingClass] = useState(null);
    const [editingCategory, setEditingCategory] = useState(null);
    const [userForm, setUserForm] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        role: 'STUDENT'
    });
    const [classForm, setClassForm] = useState({ name: '', description: '' });
    const [categoryForm, setCategoryForm] = useState({ name: '' });

    useEffect(() => {
        if (activeTab === 'stats') {
            loadStats();
        } else if (activeTab === 'users') {
            loadUsers();
        } else if (activeTab === 'classes') {
            loadClasses();
        } else if (activeTab === 'courses') {
            loadCourses();
            loadCategories();
        } else if (activeTab === 'categories') {
            loadCategories();
        } else if (activeTab === 'moderation') {
            if (moderationSubTab === 'comments') loadModerationComments();
            else loadModerationRatings();
        } else if (activeTab === 'activity') {
            loadActivityData();
        }
    }, [activeTab, roleFilter, searchQuery, courseStatusFilter, courseCategoryFilter, courseSearch, moderationSubTab, commentSearch, ratingScoreFilter]);

    const loadStats = async () => {
        try {
            const response = await statsAPI.getGlobalStats();
            setStats(response.data.stats);
        } catch (error) {
            console.error('Error loading stats:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadUsers = async () => {
        try {
            setLoading(true);
            const response = await adminAPI.getUsers({
                role: roleFilter || undefined,
                search: searchQuery || undefined
            });
            setUsers(response.data.users);
        } catch (error) {
            console.error('Error loading users:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadClasses = async () => {
        try {
            setLoading(true);
            const response = await classesAPI.getAll();
            setClasses(response.data.classes);
        } catch (error) {
            console.error('Error loading classes:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadCourses = async () => {
        try {
            setLoading(true);
            const response = await adminAPI.getCourses({
                status: courseStatusFilter || undefined,
                categoryId: courseCategoryFilter || undefined,
                search: courseSearch || undefined
            });
            setCourses(response.data.courses);
        } catch (error) {
            console.error('Error loading courses:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadCategories = async () => {
        try {
            const response = await categoriesAPI.getAll();
            setCategories(response.data.categories || response.data);
        } catch (error) {
            console.error('Error loading categories:', error);
        }
    };

    const loadClassDetails = async (classId) => {
        try {
            const response = await classesAPI.getById(classId);
            setSelectedClass(response.data.class);
        } catch (error) {
            console.error('Error loading class details:', error);
        }
    };

    const loadUnassignedStudents = async () => {
        try {
            const response = await classesAPI.getUnassignedStudents();
            setUnassignedStudents(response.data.students);
        } catch (error) {
            console.error('Error loading unassigned students:', error);
        }
    };

    // User functions
    const openCreateUserModal = () => {
        setEditingUser(null);
        setUserForm({ email: '', password: '', firstName: '', lastName: '', role: 'STUDENT' });
        setShowUserModal(true);
    };

    const openEditUserModal = (user) => {
        setEditingUser(user);
        setUserForm({
            email: user.email,
            password: '',
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role
        });
        setShowUserModal(true);
    };

    const handleUserSubmit = async (e) => {
        e.preventDefault();
        try {
            const data = { ...userForm };
            if (!data.password) delete data.password;

            if (editingUser) {
                await adminAPI.updateUser(editingUser.id, data);
            } else {
                await adminAPI.createUser(data);
            }
            setShowUserModal(false);
            loadUsers();
        } catch (error) {
            alert(error.response?.data?.error || 'Une erreur est survenue');
        }
    };

    const handleDeleteUser = async (userId) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) return;
        try {
            await adminAPI.deleteUser(userId);
            loadUsers();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de la suppression');
        }
    };

    // Class functions
    const openCreateClassModal = () => {
        setEditingClass(null);
        setClassForm({ name: '', description: '' });
        setShowClassModal(true);
    };

    const openEditClassModal = (classItem) => {
        setEditingClass(classItem);
        setClassForm({ name: classItem.name, description: classItem.description || '' });
        setShowClassModal(true);
    };

    const handleClassSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingClass) {
                await classesAPI.update(editingClass.id, classForm);
            } else {
                await classesAPI.create(classForm);
            }
            setShowClassModal(false);
            loadClasses();
            if (selectedClass) loadClassDetails(selectedClass.id);
        } catch (error) {
            alert(error.response?.data?.error || 'Une erreur est survenue');
        }
    };

    const handleDeleteClass = async (classId) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cette classe ?')) return;
        try {
            await classesAPI.delete(classId);
            setSelectedClass(null);
            loadClasses();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de la suppression');
        }
    };

    const openAddStudentModal = async () => {
        await loadUnassignedStudents();
        setShowAddStudentModal(true);
    };

    const handleAddStudent = async (studentId) => {
        try {
            await classesAPI.addStudent(selectedClass.id, studentId);
            loadClassDetails(selectedClass.id);
            loadUnassignedStudents();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de l\'ajout');
        }
    };

    const handleRemoveStudent = async (studentId) => {
        if (!confirm('Retirer cet étudiant de la classe ?')) return;
        try {
            await classesAPI.removeStudent(selectedClass.id, studentId);
            loadClassDetails(selectedClass.id);
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors du retrait');
        }
    };

    // Course functions
    const handleCourseStatusChange = async (courseId, newStatus) => {
        try {
            await adminAPI.updateCourseStatus(courseId, newStatus);
            loadCourses();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de la mise à jour');
        }
    };

    const handleDeleteCourse = async (courseId) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer ce cours ? Cette action est irréversible.')) return;
        try {
            await adminAPI.deleteCourse(courseId);
            loadCourses();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de la suppression');
        }
    };

    const getStatusLabel = (status) => {
        switch (status) {
            case 'PUBLISHED': return 'Publié';
            case 'DRAFT': return 'Brouillon';
            case 'ARCHIVED': return 'Archivé';
            default: return status;
        }
    };

    // Category functions
    const openCreateCategoryModal = () => {
        setEditingCategory(null);
        setCategoryForm({ name: '' });
        setShowCategoryModal(true);
    };

    const openEditCategoryModal = (cat) => {
        setEditingCategory(cat);
        setCategoryForm({ name: cat.name });
        setShowCategoryModal(true);
    };

    const handleCategorySubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingCategory) {
                await categoriesAPI.update(editingCategory.id, categoryForm);
            } else {
                await categoriesAPI.create(categoryForm);
            }
            setShowCategoryModal(false);
            loadCategories();
        } catch (error) {
            alert(error.response?.data?.error || 'Une erreur est survenue');
        }
    };

    const handleDeleteCategory = async (catId) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cette catégorie ?')) return;
        try {
            await categoriesAPI.delete(catId);
            loadCategories();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de la suppression');
        }
    };

    // Moderation functions
    const loadModerationComments = async () => {
        try {
            setLoading(true);
            const response = await adminAPI.getComments({
                search: commentSearch || undefined
            });
            setModerationComments(response.data.comments);
        } catch (error) {
            console.error('Error loading comments:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadModerationRatings = async () => {
        try {
            setLoading(true);
            const response = await adminAPI.getRatings({
                score: ratingScoreFilter || undefined
            });
            setModerationRatings(response.data.ratings);
        } catch (error) {
            console.error('Error loading ratings:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteComment = async (commentId) => {
        if (!confirm('Supprimer ce commentaire ?')) return;
        try {
            await adminAPI.deleteComment(commentId);
            loadModerationComments();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de la suppression');
        }
    };

    const handleDeleteRating = async (ratingId) => {
        if (!confirm('Supprimer cette note ?')) return;
        try {
            await adminAPI.deleteRating(ratingId);
            loadModerationRatings();
        } catch (error) {
            alert(error.response?.data?.error || 'Erreur lors de la suppression');
        }
    };

    const loadActivityData = async () => {
        try {
            setLoading(true);
            const response = await adminAPI.getActivity();
            setActivityData(response.data.activity);
        } catch (error) {
            console.error('Error loading activity:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading && activeTab === 'stats') {
        return <div className="loader"><div className="spinner"></div></div>;
    }

    return (
        <div className="dashboard">
            <div className="dashboard-header">
                <div>
                    <h1>Dashboard Administrateur</h1>
                    <p>Gestion de la plateforme</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="admin-tabs">
                <button
                    className={`tab-btn ${activeTab === 'stats' ? 'active' : ''}`}
                    onClick={() => setActiveTab('stats')}
                >
                    Statistiques
                </button>
                <button
                    className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
                    onClick={() => setActiveTab('users')}
                >
                    Utilisateurs
                </button>
                <button
                    className={`tab-btn ${activeTab === 'classes' ? 'active' : ''}`}
                    onClick={() => setActiveTab('classes')}
                >
                    Classes
                </button>
                <button
                    className={`tab-btn ${activeTab === 'courses' ? 'active' : ''}`}
                    onClick={() => setActiveTab('courses')}
                >
                    Catalogue de cours
                </button>
                <button
                    className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
                    onClick={() => setActiveTab('categories')}
                >
                    Catégories
                </button>
                <button
                    className={`tab-btn ${activeTab === 'moderation' ? 'active' : ''}`}
                    onClick={() => setActiveTab('moderation')}
                >
                    Modération
                </button>
                <button
                    className={`tab-btn ${activeTab === 'activity' ? 'active' : ''}`}
                    onClick={() => setActiveTab('activity')}
                >
                    Activité
                </button>
            </div>

            {/* STATS TAB */}
            {activeTab === 'stats' && (
                <>
                    <div className="stats-grid">
                        <div className="stat-card gradient-1">
                            <div className="stat-icon"><FiUsers /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalUsers || 0}</span>
                                <span className="stat-label">Utilisateurs</span>
                            </div>
                        </div>
                        <div className="stat-card gradient-2">
                            <div className="stat-icon"><FiBook /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalCourses || 0}</span>
                                <span className="stat-label">Cours</span>
                            </div>
                        </div>
                        <div className="stat-card gradient-3">
                            <div className="stat-icon"><FiVideo /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalVideos || 0}</span>
                                <span className="stat-label">Vidéos</span>
                            </div>
                        </div>
                        <div className="stat-card gradient-4">
                            <div className="stat-icon"><FiClock /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalWatchTimeHours || 0}h {stats?.totalWatchTimeMinutes || 0}m</span>
                                <span className="stat-label">Temps de visionnage</span>
                            </div>
                        </div>
                        <div className="stat-card gradient-1">
                            <div className="stat-icon"><FiList /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalPlaylists || 0}</span>
                                <span className="stat-label">Playlists</span>
                            </div>
                        </div>
                        <div className="stat-card gradient-2">
                            <div className="stat-icon"><FiEye /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalWatchedVideos || 0}</span>
                                <span className="stat-label">Vidéos visionnées</span>
                            </div>
                        </div>
                        <div className="stat-card gradient-3">
                            <div className="stat-icon"><FiHelpCircle /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalQuizzes || 0}</span>
                                <span className="stat-label">Quiz</span>
                            </div>
                        </div>
                        <div className="stat-card gradient-4">
                            <div className="stat-icon"><FiFileText /></div>
                            <div className="stat-info">
                                <span className="stat-value">{stats?.totalDocuments || 0}</span>
                                <span className="stat-label">Documents</span>
                            </div>
                        </div>
                    </div>

                    <div className="dashboard-grid">
                        <div className="dashboard-section">
                            <h2>Utilisateurs</h2>
                            <div className="role-stats">
                                <div className="role-item">
                                    <span className="role-name">Étudiants</span>
                                    <span className="role-count">{stats?.usersByRole?.student || 0}</span>
                                </div>
                                <div className="role-item">
                                    <span className="role-name">Enseignants</span>
                                    <span className="role-count">{stats?.usersByRole?.teacher || 0}</span>
                                </div>
                                <div className="role-item">
                                    <span className="role-name">Administrateurs</span>
                                    <span className="role-count">{stats?.usersByRole?.admin || 0}</span>
                                </div>
                            </div>
                        </div>

                        <div className="dashboard-section">
                            <h2>Cours</h2>
                            <div className="role-stats">
                                <div className="role-item">
                                    <span className="role-name">Publiés</span>
                                    <span className="role-count">{stats?.coursesByStatus?.published || 0}</span>
                                </div>
                                <div className="role-item">
                                    <span className="role-name">Brouillons</span>
                                    <span className="role-count">{stats?.coursesByStatus?.draft || 0}</span>
                                </div>
                                <div className="role-item">
                                    <span className="role-name">Archivés</span>
                                    <span className="role-count">{stats?.coursesByStatus?.archived || 0}</span>
                                </div>
                            </div>
                        </div>
                    </div>


                </>
            )}

            {/* USERS TAB */}
            {activeTab === 'users' && (
                <div className="dashboard-section">
                    <div className="section-header">
                        <h2>Gestion des utilisateurs</h2>
                        <button className="btn btn-primary" onClick={openCreateUserModal}>
                            <FiPlus /> Créer un utilisateur
                        </button>
                    </div>

                    <div className="users-filters">
                        <div className="search-box">
                            <FiSearch />
                            <input
                                type="text"
                                placeholder="Rechercher par nom ou email..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="input"
                            />
                        </div>
                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                            className="input role-filter"
                        >
                            <option value="">Tous les rôles</option>
                            <option value="STUDENT">Étudiants</option>
                            <option value="TEACHER">Enseignants</option>
                            <option value="ADMIN">Administrateurs</option>
                        </select>
                    </div>

                    {loading ? (
                        <div className="loader"><div className="spinner"></div></div>
                    ) : (
                        <div className="users-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Nom</th>
                                        <th>Email</th>
                                        <th>Rôle</th>
                                        <th>Date d'inscription</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map(user => (
                                        <tr key={user.id}>
                                            <td>{user.firstName} {user.lastName}</td>
                                            <td>{user.email}</td>
                                            <td>
                                                <span className={`role-badge ${user.role.toLowerCase()}`}>
                                                    {user.role === 'STUDENT' ? 'Étudiant' :
                                                        user.role === 'TEACHER' ? 'Enseignant' : 'Admin'}
                                                </span>
                                            </td>
                                            <td>{new Date(user.createdAt).toLocaleDateString('fr-FR')}</td>
                                            <td>
                                                <div className="action-buttons">
                                                    <button
                                                        className="btn-icon"
                                                        onClick={() => openEditUserModal(user)}
                                                        title="Modifier"
                                                    >
                                                        <FiEdit2 />
                                                    </button>
                                                    {user.role !== 'ADMIN' && (
                                                        <button
                                                            className="btn-icon danger"
                                                            onClick={() => handleDeleteUser(user.id)}
                                                            title="Supprimer"
                                                        >
                                                            <FiTrash2 />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* CLASSES TAB */}
            {activeTab === 'classes' && (
                <div className="classes-layout">
                    <div className="dashboard-section classes-list-section">
                        <div className="section-header">
                            <h2>Classes</h2>
                            <button className="btn btn-primary" onClick={openCreateClassModal}>
                                <FiPlus /> Nouvelle classe
                            </button>
                        </div>

                        {loading ? (
                            <div className="loader"><div className="spinner"></div></div>
                        ) : (
                            <div className="classes-list">
                                {classes.map(classItem => (
                                    <div
                                        key={classItem.id}
                                        className={`class-item ${selectedClass?.id === classItem.id ? 'active' : ''}`}
                                        onClick={() => loadClassDetails(classItem.id)}
                                    >
                                        <div className="class-info">
                                            <FiLayers />
                                            <span className="class-name">{classItem.name}</span>
                                        </div>
                                        <span className="class-count">{classItem._count?.students || 0} étudiants</span>
                                    </div>
                                ))}
                                {classes.length === 0 && (
                                    <p className="empty-message">Aucune classe créée</p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="dashboard-section class-details-section">
                        {selectedClass ? (
                            <>
                                <div className="section-header">
                                    <div>
                                        <h2>{selectedClass.name}</h2>
                                        {selectedClass.description && (
                                            <p className="class-description">{selectedClass.description}</p>
                                        )}
                                    </div>
                                    <div className="action-buttons">
                                        <button className="btn btn-secondary" onClick={() => openEditClassModal(selectedClass)}>
                                            <FiEdit2 /> Modifier
                                        </button>
                                        <button className="btn btn-secondary" onClick={openAddStudentModal}>
                                            <FiUserPlus /> Ajouter étudiant
                                        </button>
                                        <button className="btn-icon danger" onClick={() => handleDeleteClass(selectedClass.id)}>
                                            <FiTrash2 />
                                        </button>
                                    </div>
                                </div>

                                <h3>Étudiants ({selectedClass.students?.length || 0})</h3>
                                <div className="students-list">
                                    {selectedClass.students?.map(student => (
                                        <div key={student.id} className="student-item">
                                            <div className="student-info">
                                                <span className="student-name">{student.firstName} {student.lastName}</span>
                                                <span className="student-email">{student.email}</span>
                                            </div>
                                            <button
                                                className="btn-icon danger"
                                                onClick={() => handleRemoveStudent(student.id)}
                                                title="Retirer de la classe"
                                            >
                                                <FiUserMinus />
                                            </button>
                                        </div>
                                    ))}
                                    {selectedClass.students?.length === 0 && (
                                        <p className="empty-message">Aucun étudiant dans cette classe</p>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="empty-state">
                                <FiLayers size={48} />
                                <p>Sélectionnez une classe pour voir ses détails</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* COURSES TAB */}
            {activeTab === 'courses' && (
                <div className="dashboard-section">
                    <div className="section-header">
                        <h2>Catalogue de cours</h2>
                    </div>

                    <div className="users-filters">
                        <div className="search-box">
                            <FiSearch />
                            <input
                                type="text"
                                placeholder="Rechercher un cours..."
                                value={courseSearch}
                                onChange={(e) => setCourseSearch(e.target.value)}
                                className="input"
                            />
                        </div>
                        <select
                            value={courseStatusFilter}
                            onChange={(e) => setCourseStatusFilter(e.target.value)}
                            className="input role-filter"
                        >
                            <option value="">Tous les statuts</option>
                            <option value="PUBLISHED">Publiés</option>
                            <option value="DRAFT">Brouillons</option>
                            <option value="ARCHIVED">Archivés</option>
                        </select>
                        <select
                            value={courseCategoryFilter}
                            onChange={(e) => setCourseCategoryFilter(e.target.value)}
                            className="input role-filter"
                        >
                            <option value="">Toutes les catégories</option>
                            {categories.map(cat => (
                                <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                        </select>
                    </div>

                    {loading ? (
                        <div className="loader"><div className="spinner"></div></div>
                    ) : (
                        <div className="users-table courses-table-admin">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Cours</th>
                                        <th>Enseignant</th>
                                        <th>Catégorie</th>
                                        <th>Statut</th>
                                        <th>Vidéos</th>
                                        <th>Inscrits</th>
                                        <th>Note</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {courses.map(course => (
                                        <tr key={course.id}>
                                            <td>
                                                <div className="course-title-cell">
                                                    {course.thumbnail && (
                                                        <img
                                                            src={course.thumbnail}
                                                            alt=""
                                                            className="course-thumb-small"
                                                        />
                                                    )}
                                                    <span>{course.title}</span>
                                                </div>
                                            </td>
                                            <td>{course.teacher?.firstName} {course.teacher?.lastName}</td>
                                            <td>{course.category?.name || '—'}</td>
                                            <td>
                                                <span className={`status-badge status-${course.status.toLowerCase()}`}>
                                                    {getStatusLabel(course.status)}
                                                </span>
                                            </td>
                                            <td>{course._count?.videos || 0}</td>
                                            <td>{course._count?.enrollments || 0}</td>
                                            <td>
                                                <div className="rating-cell">
                                                    <FiStar className="star-icon" />
                                                    <span>{course.averageRating || '—'}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <div className="action-buttons">
                                                    {course.status !== 'PUBLISHED' && (
                                                        <button
                                                            className="btn-icon success"
                                                            onClick={() => handleCourseStatusChange(course.id, 'PUBLISHED')}
                                                            title="Publier"
                                                        >
                                                            <FiCheckCircle />
                                                        </button>
                                                    )}
                                                    {course.status === 'PUBLISHED' && (
                                                        <button
                                                            className="btn-icon"
                                                            onClick={() => handleCourseStatusChange(course.id, 'ARCHIVED')}
                                                            title="Archiver"
                                                        >
                                                            <FiArchive />
                                                        </button>
                                                    )}
                                                    {course.status === 'ARCHIVED' && (
                                                        <button
                                                            className="btn-icon"
                                                            onClick={() => handleCourseStatusChange(course.id, 'DRAFT')}
                                                            title="Remettre en brouillon"
                                                        >
                                                            <FiEdit2 />
                                                        </button>
                                                    )}
                                                    <a
                                                        href={`/courses/${course.id}`}
                                                        className="btn-icon"
                                                        title="Voir le cours"
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <FiEye />
                                                    </a>
                                                    <button
                                                        className="btn-icon danger"
                                                        onClick={() => handleDeleteCourse(course.id)}
                                                        title="Supprimer"
                                                    >
                                                        <FiTrash2 />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {courses.length === 0 && (
                                        <tr>
                                            <td colSpan={8} className="empty-message">Aucun cours trouvé</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* CATEGORIES TAB */}
            {activeTab === 'categories' && (
                <div className="dashboard-section">
                    <div className="section-header">
                        <h2>Gestion des catégories</h2>
                        <button className="btn btn-primary" onClick={openCreateCategoryModal}>
                            <FiPlus /> Nouvelle catégorie
                        </button>
                    </div>

                    {loading ? (
                        <div className="loader"><div className="spinner"></div></div>
                    ) : (
                        <div className="users-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Nom</th>
                                        <th>Nombre de cours</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {categories.map(cat => (
                                        <tr key={cat.id}>
                                            <td>
                                                <div className="category-name-cell">
                                                    <span>{cat.name}</span>
                                                </div>
                                            </td>
                                            <td>{cat._count?.courses || 0}</td>
                                            <td>
                                                <div className="action-buttons">
                                                    <button
                                                        className="btn-icon"
                                                        onClick={() => openEditCategoryModal(cat)}
                                                        title="Modifier"
                                                    >
                                                        <FiEdit2 />
                                                    </button>
                                                    <button
                                                        className="btn-icon danger"
                                                        onClick={() => handleDeleteCategory(cat.id)}
                                                        title="Supprimer"
                                                    >
                                                        <FiTrash2 />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {categories.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="empty-message">Aucune catégorie</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* ACTIVITY TAB */}
            {activeTab === 'activity' && (
                <div className="dashboard-section">
                    <div className="section-header">
                        <h2><FiActivity /> Supervision d'activité</h2>
                    </div>

                    {loading || !activityData ? (
                        <div className="loader"><div className="spinner"></div></div>
                    ) : (
                        <>

                            {/* Top Viewers */}
                            <div className="activity-section">
                                <h3><FiTrendingUp /> Top spectateurs</h3>
                                <div className="users-table">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Utilisateur</th>
                                                <th>Rôle</th>
                                                <th>Temps de visionnage</th>
                                                <th>Vidéos</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(activityData.topViewers || []).map((viewer, i) => (
                                                <tr key={viewer.userId}>
                                                    <td>
                                                        <div className="viewer-info">
                                                            <span className="viewer-rank">#{i + 1}</span>
                                                            <div>
                                                                <strong>{viewer.firstName} {viewer.lastName}</strong>
                                                                <span className="moderation-email">{viewer.email}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={`badge badge-${viewer.role.toLowerCase()}`}>
                                                            {viewer.role}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span className="watch-time-badge">
                                                            <FiClock /> {viewer.hours}h {viewer.minutes}m
                                                        </span>
                                                    </td>
                                                    <td>{viewer.videosWatched}</td>
                                                </tr>
                                            ))}
                                            {(!activityData.topViewers || activityData.topViewers.length === 0) && (
                                                <tr><td colSpan={4} className="empty-message">Aucune activité</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Per-Course Watch Time */}
                            <div className="activity-section">
                                <h3><FiBook /> Temps de visionnage par cours</h3>
                                <div className="users-table">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Cours</th>
                                                <th>Temps total</th>
                                                <th>Nombre de vues</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(activityData.courseWatchTimes || []).map(course => (
                                                <tr key={course.courseId}>
                                                    <td><strong>{course.title}</strong></td>
                                                    <td>
                                                        <span className="watch-time-badge">
                                                            <FiClock /> {course.hours}h {course.minutes}m
                                                        </span>
                                                    </td>
                                                    <td>{course.viewCount}</td>
                                                </tr>
                                            ))}
                                            {(!activityData.courseWatchTimes || activityData.courseWatchTimes.length === 0) && (
                                                <tr><td colSpan={3} className="empty-message">Aucune activité</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Recent Activity */}
                            <div className="activity-section">
                                <h3><FiActivity /> Activité récente</h3>
                                <div className="activity-feed">
                                    {activityData.recentActivity.map((act, i) => (
                                        <div key={i} className={`activity-feed-item activity-type-${act.type}`}>
                                            <div className={`activity-feed-icon icon-${act.type}`}>
                                                {act.type === 'watch' && <FiPlay />}
                                                {act.type === 'course_created' && <FiBook />}
                                                {act.type === 'video_uploaded' && <FiUpload />}
                                                {act.type === 'playlist_created' && <FiList />}
                                                {act.type === 'comment' && <FiMessageSquare />}
                                                {act.type === 'rating' && <FiStar />}
                                            </div>
                                            <div className="activity-feed-content">
                                                {act.type === 'watch' && (
                                                    <p>
                                                        <strong>{act.user}</strong> a regardé{' '}
                                                        <span className="activity-highlight">{act.detail}</span>
                                                        {' '}dans <span className="activity-highlight">{act.context}</span>
                                                    </p>
                                                )}
                                                {act.type === 'course_created' && (
                                                    <p>
                                                        <strong>{act.user}</strong> a créé le cours{' '}
                                                        <span className="activity-highlight">{act.detail}</span>
                                                    </p>
                                                )}
                                                {act.type === 'video_uploaded' && (
                                                    <p>
                                                        <strong>{act.user}</strong> a ajouté la vidéo{' '}
                                                        <span className="activity-highlight">{act.detail}</span>
                                                        {' '}dans <span className="activity-highlight">{act.context}</span>
                                                    </p>
                                                )}
                                                {act.type === 'playlist_created' && (
                                                    <p>
                                                        <strong>{act.user}</strong> a créé la playlist{' '}
                                                        <span className="activity-highlight">{act.detail}</span>
                                                        {' '}({act.context})
                                                    </p>
                                                )}
                                                {act.type === 'comment' && (
                                                    <p>
                                                        <strong>{act.user}</strong> a commenté sur{' '}
                                                        <span className="activity-highlight">{act.context}</span>
                                                        <br />
                                                        <span className="comment-preview">"{act.detail}"</span>
                                                    </p>
                                                )}
                                                {act.type === 'rating' && (
                                                    <p>
                                                        <strong>{act.user}</strong> a noté{' '}
                                                        <span className="activity-highlight">{act.context}</span>
                                                        <br />
                                                        <span className="comment-preview">{act.detail}</span>
                                                    </p>
                                                )}
                                                <div className="activity-feed-meta">
                                                    {act.type === 'watch' && (
                                                        <>
                                                            <span><FiClock /> {act.extra}</span>
                                                            {act.completed && <span className="badge-completed"><FiCheckCircle /> Terminé</span>}
                                                        </>
                                                    )}
                                                    <span className="moderation-date">
                                                        {new Date(act.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {activityData.recentActivity.length === 0 && (
                                        <p className="empty-message">Aucune activité récente</p>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* MODERATION TAB */}
            {activeTab === 'moderation' && (
                <div className="dashboard-section">
                    <div className="section-header">
                        <h2><FiShield /> Modération</h2>
                    </div>

                    <div className="moderation-sub-tabs">
                        <button
                            className={`tab-btn ${moderationSubTab === 'comments' ? 'active' : ''}`}
                            onClick={() => setModerationSubTab('comments')}
                        >
                            <FiMessageSquare /> Commentaires
                        </button>
                        <button
                            className={`tab-btn ${moderationSubTab === 'ratings' ? 'active' : ''}`}
                            onClick={() => setModerationSubTab('ratings')}
                        >
                            <FiStar /> Notes
                        </button>
                    </div>

                    {moderationSubTab === 'comments' && (
                        <>
                            <div className="users-filters">
                                <div className="search-box">
                                    <FiSearch />
                                    <input
                                        type="text"
                                        placeholder="Rechercher dans les commentaires..."
                                        value={commentSearch}
                                        onChange={(e) => setCommentSearch(e.target.value)}
                                        className="input"
                                    />
                                </div>
                            </div>

                            {loading ? (
                                <div className="loader"><div className="spinner"></div></div>
                            ) : (
                                <div className="moderation-list">
                                    {moderationComments.map(comment => (
                                        <div key={comment.id} className="moderation-item">
                                            <div className="moderation-item-header">
                                                <div className="moderation-user">
                                                    <strong>{comment.user.firstName} {comment.user.lastName}</strong>
                                                    <span className="moderation-email">{comment.user.email}</span>
                                                </div>
                                                <div className="moderation-meta">
                                                    <span className="moderation-course">
                                                        <FiBook /> {comment.course.title}
                                                    </span>
                                                    <span className="moderation-date">
                                                        {new Date(comment.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                            </div>
                                            <p className="moderation-content">{comment.content}</p>
                                            <div className="moderation-actions">
                                                <button
                                                    className="btn btn-sm btn-danger"
                                                    onClick={() => handleDeleteComment(comment.id)}
                                                >
                                                    <FiTrash2 /> Supprimer
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    {moderationComments.length === 0 && (
                                        <p className="empty-message">Aucun commentaire trouvé</p>
                                    )}
                                </div>
                            )}
                        </>
                    )}

                    {moderationSubTab === 'ratings' && (
                        <>
                            <div className="users-filters">
                                <select
                                    value={ratingScoreFilter}
                                    onChange={(e) => setRatingScoreFilter(e.target.value)}
                                    className="input role-filter"
                                >
                                    <option value="">Toutes les notes</option>
                                    <option value="1">1 étoile</option>
                                    <option value="2">2 étoiles</option>
                                    <option value="3">3 étoiles</option>
                                    <option value="4">4 étoiles</option>
                                    <option value="5">5 étoiles</option>
                                </select>
                            </div>

                            {loading ? (
                                <div className="loader"><div className="spinner"></div></div>
                            ) : (
                                <div className="users-table">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Utilisateur</th>
                                                <th>Cours</th>
                                                <th>Note</th>
                                                <th>Date</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {moderationRatings.map(rating => (
                                                <tr key={rating.id}>
                                                    <td>{rating.user.firstName} {rating.user.lastName}</td>
                                                    <td>{rating.course.title}</td>
                                                    <td>
                                                        <div className="rating-stars">
                                                            {[1, 2, 3, 4, 5].map(s => (
                                                                <FiStar key={s} className={s <= rating.score ? 'star-filled' : 'star-empty'} />
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td>{new Date(rating.createdAt).toLocaleDateString('fr-FR')}</td>
                                                    <td>
                                                        <button
                                                            className="btn-icon danger"
                                                            onClick={() => handleDeleteRating(rating.id)}
                                                            title="Supprimer"
                                                        >
                                                            <FiTrash2 />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                            {moderationRatings.length === 0 && (
                                                <tr>
                                                    <td colSpan={5} className="empty-message">Aucune note trouvée</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {/* Category Modal */}
            {showCategoryModal && (
                <div className="modal-overlay" onClick={() => setShowCategoryModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingCategory ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</h2>
                            <button className="btn-icon" onClick={() => setShowCategoryModal(false)}>
                                <FiX />
                            </button>
                        </div>
                        <form onSubmit={handleCategorySubmit}>
                            <div className="input-group">
                                <label>Nom de la catégorie</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={categoryForm.name}
                                    onChange={(e) => setCategoryForm({ name: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowCategoryModal(false)}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    {editingCategory ? 'Mettre à jour' : 'Créer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* User Modal */}
            {showUserModal && (
                <div className="modal-overlay" onClick={() => setShowUserModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingUser ? 'Modifier l\'utilisateur' : 'Créer un utilisateur'}</h2>
                            <button className="btn-icon" onClick={() => setShowUserModal(false)}>
                                <FiX />
                            </button>
                        </div>
                        <form onSubmit={handleUserSubmit}>
                            <div className="form-row">
                                <div className="input-group">
                                    <label>Prénom</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={userForm.firstName}
                                        onChange={(e) => setUserForm({ ...userForm, firstName: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="input-group">
                                    <label>Nom</label>
                                    <input
                                        type="text"
                                        className="input"
                                        value={userForm.lastName}
                                        onChange={(e) => setUserForm({ ...userForm, lastName: e.target.value })}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="input-group">
                                <label>Email</label>
                                <input
                                    type="email"
                                    className="input"
                                    value={userForm.email}
                                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="input-group">
                                <label>Mot de passe {editingUser && '(laisser vide pour ne pas changer)'}</label>
                                <input
                                    type="password"
                                    className="input"
                                    value={userForm.password}
                                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                                    required={!editingUser}
                                    minLength={6}
                                />
                            </div>
                            <div className="input-group">
                                <label>Rôle</label>
                                <select
                                    className="input"
                                    value={userForm.role}
                                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                                >
                                    <option value="STUDENT">Étudiant</option>
                                    <option value="TEACHER">Enseignant</option>
                                </select>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowUserModal(false)}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    {editingUser ? 'Mettre à jour' : 'Créer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Class Modal */}
            {showClassModal && (
                <div className="modal-overlay" onClick={() => setShowClassModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>{editingClass ? 'Modifier la classe' : 'Nouvelle classe'}</h2>
                            <button className="btn-icon" onClick={() => setShowClassModal(false)}>
                                <FiX />
                            </button>
                        </div>
                        <form onSubmit={handleClassSubmit}>
                            <div className="input-group">
                                <label>Nom de la classe</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={classForm.name}
                                    onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="input-group">
                                <label>Description (optionnel)</label>
                                <textarea
                                    className="input"
                                    value={classForm.description}
                                    onChange={(e) => setClassForm({ ...classForm, description: e.target.value })}
                                    rows={3}
                                />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowClassModal(false)}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    {editingClass ? 'Mettre à jour' : 'Créer'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Add Student Modal */}
            {showAddStudentModal && (
                <div className="modal-overlay" onClick={() => setShowAddStudentModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Ajouter un étudiant à {selectedClass?.name}</h2>
                            <button className="btn-icon" onClick={() => setShowAddStudentModal(false)}>
                                <FiX />
                            </button>
                        </div>
                        <div className="students-select-list">
                            {unassignedStudents.length > 0 ? (
                                unassignedStudents.map(student => (
                                    <div key={student.id} className="student-select-item">
                                        <div className="student-info">
                                            <span className="student-name">{student.firstName} {student.lastName}</span>
                                            <span className="student-email">{student.email}</span>
                                        </div>
                                        <button
                                            className="btn btn-primary btn-sm"
                                            onClick={() => handleAddStudent(student.id)}
                                        >
                                            Ajouter
                                        </button>
                                    </div>
                                ))
                            ) : (
                                <p className="empty-message">Tous les étudiants sont déjà assignés à une classe</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
