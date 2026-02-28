import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Courses from './pages/Courses';
import Categories from './pages/Categories';
import CategoryCourses from './pages/CategoryCourses';
import Login from './pages/Login';
import Register from './pages/Register';
import CourseDetail from './pages/CourseDetail';
import Playlists from './pages/Playlists';
import PlaylistDetail from './pages/PlaylistDetail';
import PlaylistPlayer from './pages/PlaylistPlayer';
import QuizTaker from './pages/QuizTaker';
import TeacherDashboard from './pages/TeacherDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Profile from './pages/Profile';
import MyLearning from './pages/MyLearning';
import TeacherLiveStream from './pages/TeacherLiveStream';
import LiveStreamViewer from './pages/LiveStreamViewer';

function ProtectedRoute({ children, roles }) {
    const { user, loading, isAuthenticated } = useAuth();

    if (loading) {
        return (
            <div className="loader">
                <div className="spinner"></div>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (roles && !roles.includes(user.role)) {
        return <Navigate to="/" replace />;
    }

    return children;
}

export default function App() {
    const { loading } = useAuth();

    if (loading) {
        return (
            <div className="loader" style={{ minHeight: '100vh' }}>
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <>
            <Navbar />
            <main style={{ paddingTop: '80px', minHeight: 'calc(100vh - 80px)' }}>
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/courses" element={<Courses />} />
                    <Route path="/categories" element={<Categories />} />
                    <Route path="/categories/:slug" element={<CategoryCourses />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/courses/:id" element={<CourseDetail />} />

                    <Route path="/quizzes/:id" element={
                        <ProtectedRoute>
                            <QuizTaker />
                        </ProtectedRoute>
                    } />

                    <Route path="/playlists" element={
                        <ProtectedRoute>
                            <Playlists />
                        </ProtectedRoute>
                    } />

                    <Route path="/playlists/:id" element={
                        <ProtectedRoute>
                            <PlaylistDetail />
                        </ProtectedRoute>
                    } />

                    <Route path="/playlists/:id/play" element={
                        <ProtectedRoute>
                            <PlaylistPlayer />
                        </ProtectedRoute>
                    } />

                    <Route path="/profile" element={
                        <ProtectedRoute>
                            <Profile />
                        </ProtectedRoute>
                    } />

                    <Route path="/my-learning" element={
                        <ProtectedRoute>
                            <MyLearning />
                        </ProtectedRoute>
                    } />

                    <Route path="/teacher" element={
                        <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                            <TeacherDashboard />
                        </ProtectedRoute>
                    } />

                    <Route path="/live/broadcast" element={
                        <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                            <TeacherLiveStream />
                        </ProtectedRoute>
                    } />

                    <Route path="/live/broadcast/:id" element={
                        <ProtectedRoute roles={['TEACHER', 'ADMIN']}>
                            <TeacherLiveStream />
                        </ProtectedRoute>
                    } />

                    <Route path="/live/:id" element={
                        <ProtectedRoute>
                            <LiveStreamViewer />
                        </ProtectedRoute>
                    } />

                    <Route path="/admin" element={
                        <ProtectedRoute roles={['ADMIN']}>
                            <AdminDashboard />
                        </ProtectedRoute>
                    } />

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </main>
        </>
    );
}
