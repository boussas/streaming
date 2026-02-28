import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usersAPI } from '../services/api';
import { FiUser, FiMail, FiSave } from 'react-icons/fi';
import './Profile.css';

export default function Profile() {
    const { user } = useAuth();
    const [formData, setFormData] = useState({
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        bio: user?.bio || ''
    });
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage('');

        try {
            await usersAPI.update(user.id, formData);
            setMessage('Profil mis à jour !');
        } catch (error) {
            setMessage('Erreur lors de la mise à jour');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="profile-page container">
            <div className="profile-card">
                <div className="profile-header">
                    <div className="profile-avatar">
                        {user?.firstName?.[0]}{user?.lastName?.[0]}
                    </div>
                    <div>
                        <h1>{user?.firstName} {user?.lastName}</h1>
                        <span className="badge badge-primary">{user?.role}</span>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="profile-form">
                    <div className="form-row">
                        <div className="input-group">
                            <label>Prénom</label>
                            <div className="input-icon">
                                <FiUser />
                                <input
                                    type="text"
                                    className="input"
                                    value={formData.firstName}
                                    onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="input-group">
                            <label>Nom</label>
                            <div className="input-icon">
                                <FiUser />
                                <input
                                    type="text"
                                    className="input"
                                    value={formData.lastName}
                                    onChange={e => setFormData({ ...formData, lastName: e.target.value })}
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
                                className="input"
                                value={user?.email}
                                disabled
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Bio</label>
                        <textarea
                            className="input"
                            rows={4}
                            value={formData.bio}
                            onChange={e => setFormData({ ...formData, bio: e.target.value })}
                            placeholder="Parlez-nous de vous..."
                        />
                    </div>

                    {message && (
                        <p className={`message ${message.includes('Erreur') ? 'error' : 'success'}`}>
                            {message}
                        </p>
                    )}

                    <button type="submit" className="btn btn-primary" disabled={saving}>
                        <FiSave />
                        {saving ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                </form>
            </div>
        </div>
    );
}
