import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FiHome, FiGrid, FiUser, FiLogOut, FiPlay, FiSettings, FiSun, FiMoon, FiBook, FiFolder, FiMenu, FiX, FiRadio } from 'react-icons/fi';
import './Navbar.css';

export default function Navbar() {
    const { user, logout, isTeacher, isAdmin } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [theme, setTheme] = useState(() => {
        return localStorage.getItem('theme') || 'dark';
    });

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        setIsMenuOpen(false);
    }, [location]);

    const toggleTheme = () => {
        setTheme(prev => prev === 'dark' ? 'light' : 'dark');
    };

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    return (
        <nav className="navbar">
            <div className="navbar-container">
                <Link to="/" className="navbar-brand">
                    <FiPlay className="brand-icon" />
                    <span>EduStream</span>
                </Link>

                <div className="navbar-links desktop-links">
                    <Link to="/" className="nav-link">
                        <FiHome />
                        <span>Accueil</span>
                    </Link>

                    <Link to="/courses" className="nav-link">
                        <FiBook />
                        <span>Cours</span>
                    </Link>

                    <Link to="/categories" className="nav-link">
                        <FiFolder />
                        <span>Catégories</span>
                    </Link>

                    {user && user._count?.enrollments > 0 && (
                        <Link to="/my-learning" className="nav-link">
                            <FiBook />
                            <span>Mon Apprentissage</span>
                        </Link>
                    )}

                    {user && (
                        <Link to="/playlists" className="nav-link">
                            <FiGrid />
                            <span>Playlists</span>
                        </Link>
                    )}

                    {isTeacher && !isAdmin && (
                        <Link to="/teacher" className="nav-link">
                            <FiSettings />
                            <span>Mes Cours</span>
                        </Link>
                    )}

                    {(isTeacher || isAdmin) && (
                        <Link to="/live/broadcast" className="nav-link nav-link-live">
                            <FiRadio />
                            <span>Live</span>
                        </Link>
                    )}

                    {isAdmin && (
                        <Link to="/admin" className="nav-link">
                            <FiSettings />
                            <span>Admin</span>
                        </Link>
                    )}
                </div>

                <div className="navbar-auth">
                    <button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle theme">
                        {theme === 'dark' ? <FiSun /> : <FiMoon />}
                    </button>

                    {user ? (
                        <div className="user-menu">
                            <Link to="/profile" className="user-info">
                                <div className="user-avatar">
                                    {user.firstName?.[0]}{user.lastName?.[0]}
                                </div>
                                <span className="user-name">{user.firstName}</span>
                            </Link>
                            <button className="btn-ghost" onClick={handleLogout}>
                                <FiLogOut />
                            </button>
                        </div>
                    ) : (
                        <div className="auth-buttons">
                            <Link to="/login" className="btn btn-ghost">Connexion</Link>
                            <Link to="/register" className="btn btn-primary">Inscription</Link>
                        </div>
                    )}

                    <button className="mobile-menu-btn" onClick={() => setIsMenuOpen(!isMenuOpen)}>
                        {isMenuOpen ? <FiX /> : <FiMenu />}
                    </button>
                </div>
            </div>

            {/* Mobile Menu */}
            <div className={`mobile-menu ${isMenuOpen ? 'open' : ''}`}>
                <div className="mobile-menu-content">
                    <Link to="/" className="mobile-link">
                        <FiHome /> Accueil
                    </Link>
                    <Link to="/courses" className="mobile-link">
                        <FiBook /> Cours
                    </Link>
                    <Link to="/categories" className="mobile-link">
                        <FiFolder /> Catégories
                    </Link>
                    {user && user._count?.enrollments > 0 && (
                        <Link to="/my-learning" className="mobile-link">
                            <FiBook /> Mon Apprentissage
                        </Link>
                    )}
                    {user && (
                        <Link to="/playlists" className="mobile-link">
                            <FiGrid /> Playlists
                        </Link>
                    )}
                    {isTeacher && !isAdmin && (
                        <Link to="/teacher" className="mobile-link">
                            <FiSettings /> Mes Cours
                        </Link>
                    )}
                    {(isTeacher || isAdmin) && (
                        <Link to="/live/broadcast" className="mobile-link">
                            <FiRadio /> Live
                        </Link>
                    )}
                    {isAdmin && (
                        <Link to="/admin" className="mobile-link">
                            <FiSettings /> Admin
                        </Link>
                    )}
                </div>
            </div>
        </nav >
    );
}
