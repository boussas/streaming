import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { playlistsAPI } from '../services/api';
import { FiPlus, FiTrash2, FiLock, FiGlobe, FiImage, FiPlay } from 'react-icons/fi';
import './Playlists.css';

export default function Playlists() {
    const [playlists, setPlaylists] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newPlaylist, setNewPlaylist] = useState({ name: '', isPublic: false });

    useEffect(() => {
        loadPlaylists();
    }, []);

    const loadPlaylists = async () => {
        try {
            const response = await playlistsAPI.getAll();
            setPlaylists(response.data.playlists);
        } catch (error) {
            console.error('Error loading playlists:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e) => {
        e.preventDefault();
        try {
            await playlistsAPI.create(newPlaylist);
            setShowCreate(false);
            setNewPlaylist({ name: '', isPublic: false });
            loadPlaylists();
        } catch (error) {
            console.error('Error creating playlist:', error);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Supprimer cette playlist ?')) return;
        try {
            await playlistsAPI.delete(id);
            loadPlaylists();
        } catch (error) {
            console.error('Error deleting playlist:', error);
        }
    };

    if (loading) {
        return <div className="loader"><div className="spinner"></div></div>;
    }

    return (
        <div className="playlists-page container">
            <div className="page-header">
                <h1>Mes Playlists</h1>
                <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                    <FiPlus /> Nouvelle playlist
                </button>
            </div>

            {playlists.length === 0 ? (
                <div className="empty-state">
                    <p>Vous n'avez pas encore de playlist</p>
                    <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                        Créer ma première playlist
                    </button>
                </div>
            ) : (
                <div className="playlists-grid">
                    {playlists.map(playlist => (
                        <div key={playlist.id} className="playlist-card">
                            <div className="playlist-header">
                                <h3>{playlist.name}</h3>
                            </div>
                            <p className="playlist-count">{playlist.videos?.length || 0} vidéos</p>
                            <div className="playlist-actions">
                                <Link to={`/playlists/${playlist.id}`} className="btn btn-secondary">
                                    Voir
                                </Link>
                                <button
                                    className="btn btn-ghost"
                                    onClick={() => handleDelete(playlist.id)}
                                >
                                    <FiTrash2 />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create Modal */}
            {showCreate && (
                <div className="modal-overlay" onClick={() => setShowCreate(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <h2>Nouvelle playlist</h2>
                        <form onSubmit={handleCreate}>
                            <div className="input-group">
                                <label>Nom</label>
                                <input
                                    type="text"
                                    className="input"
                                    value={newPlaylist.name}
                                    onChange={e => setNewPlaylist({ ...newPlaylist, name: e.target.value })}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>
                                    Annuler
                                </button>
                                <button type="submit" className="btn btn-primary">Créer</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
