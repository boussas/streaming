import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FiMail, FiLock, FiUser, FiAlertCircle } from 'react-icons/fi';
import './Auth.css';

export default function Register() {
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        confirmPassword: '',
        firstName: '',
        lastName: '',
        role: 'STUDENT'
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const { register } = useAuth();
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (formData.password !== formData.confirmPassword) {
            setError('Les mots de passe ne correspondent pas');
            return;
        }

        if (formData.password.length < 6) {
            setError('Le mot de passe doit contenir au moins 6 caractères');
            return;
        }

        setLoading(true);

        try {
            await register({
                email: formData.email,
                password: formData.password,
                firstName: formData.firstName,
                lastName: formData.lastName,
                role: formData.role
            });
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Erreur lors de l\'inscription');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-header">
                    <h1>Créer un compte</h1>
                    <p>Rejoignez notre plateforme d'apprentissage</p>
                </div>

                {error && (
                    <div className="auth-error">
                        <FiAlertCircle />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="auth-form">
                    <div className="form-row">
                        <div className="input-group">
                            <label>Prénom</label>
                            <div className="input-icon">
                                <FiUser />
                                <input
                                    type="text"
                                    name="firstName"
                                    className="input"
                                    placeholder="Jean"
                                    value={formData.firstName}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="input-group">
                            <label>Nom</label>
                            <div className="input-icon">
                                <FiUser />
                                <input
                                    type="text"
                                    name="lastName"
                                    className="input"
                                    placeholder="Dupont"
                                    value={formData.lastName}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Email</label>
                        <div className="input-icon">
                            <FiMail />
                            <input
                                type="email"
                                name="email"
                                className="input"
                                placeholder="votre@email.com"
                                value={formData.email}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Mot de passe</label>
                        <div className="input-icon">
                            <FiLock />
                            <input
                                type="password"
                                name="password"
                                className="input"
                                placeholder="••••••••"
                                value={formData.password}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Confirmer le mot de passe</label>
                        <div className="input-icon">
                            <FiLock />
                            <input
                                type="password"
                                name="confirmPassword"
                                className="input"
                                placeholder="••••••••"
                                value={formData.confirmPassword}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Je suis...</label>
                        <div className="role-selector">
                            <button
                                type="button"
                                className={`role-btn ${formData.role === 'STUDENT' ? 'active' : ''}`}
                                onClick={() => setFormData({ ...formData, role: 'STUDENT' })}
                            >
                                Étudiant
                            </button>
                            <button
                                type="button"
                                className={`role-btn ${formData.role === 'TEACHER' ? 'active' : ''}`}
                                onClick={() => setFormData({ ...formData, role: 'TEACHER' })}
                            >
                                Enseignant
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary btn-full"
                        disabled={loading}
                    >
                        {loading ? 'Inscription...' : 'Créer mon compte'}
                    </button>
                </form>

                <p className="auth-footer">
                    Déjà inscrit ? <Link to="/login">Se connecter</Link>
                </p>
            </div>
        </div>
    );
}
