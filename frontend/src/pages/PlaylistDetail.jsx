import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { playlistsAPI, videosAPI } from '../services/api';
import { FiPlay, FiUser, FiVideo, FiTrash2, FiLock, FiGlobe, FiArrowLeft } from 'react-icons/fi';
import './PlaylistDetail.css';

export default function PlaylistDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [playlist, setPlaylist] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadPlaylist();
    }, [id]);

    const loadPlaylist = async () => {
        try {
            const res = await playlistsAPI.getById(id);
            const playlistData = res.data.playlist;

            if (playlistData.videos && playlistData.videos.length > 0) {
                const populatedVideos = await Promise.all(
                    playlistData.videos.map(async (item) => {
                        try {
                            const videoRes = await videosAPI.getById(item.videoId);
                            return { ...item, video: videoRes.data.video };
                        } catch (err) {
                            console.error(`Failed to load video ${item.videoId}`, err);
                            return null;
                        }
                    })
                );
                playlistData.videos = populatedVideos.filter(v => v !== null && v.video);
            }

            setPlaylist(playlistData);
        } catch (error) {
            console.error('Error loading playlist:', error);
            navigate('/playlists');
        } finally {
            setLoading(false);
        }
    };

    const removeVideo = async (videoId) => {
        if (!window.confirm('Retirer cette vidéo de la playlist ?')) return;
        try {
            await playlistsAPI.removeVideo(id, videoId);
            loadPlaylist();
        } catch (error) {
            console.error('Error removing video:', error);
        }
    };

    if (loading) {
        return <div className="loader"><div className="spinner"></div></div>;
    }

    if (!playlist) return null;

    return (
        <div className="playlist-detail container">
            <Link to="/playlists" className="back-link">
                <FiArrowLeft /> Retour aux playlists
            </Link>

            <div className="playlist-header">
                <div className="playlist-title-row">
                    <h1>{playlist.name}</h1>
                </div>
                <p className="playlist-creator">
                    Par {playlist.user?.firstName} {playlist.user?.lastName}
                </p>
                <p className="playlist-stats">
                    {playlist.videos?.length || 0} vidéos
                </p>

                {playlist.videos?.length > 0 && (
                    <Link to={`/playlists/${id}/play`} className="btn btn-primary play-playlist-btn">
                        <FiPlay /> Jouer la playlist
                    </Link>
                )}
            </div>


            {playlist.videos?.length === 0 ? (
                <div className="empty-playlist">
                    <p>Cette playlist est vide</p>
                    <Link to="/" className="btn btn-primary">
                        Découvrir des cours
                    </Link>
                </div>
            ) : (
                <div className="playlist-courses">
                    {playlist.videos?.map((item, index) => (
                        <div key={item.id} className="playlist-course-item">
                            <span className="course-order">{index + 1}</span>

                            <div className="course-thumbnail">
                                {item.video.course?.thumbnail ? (
                                    <img src={item.video.course.thumbnail} alt={item.video.course.title} />
                                ) : (
                                    <div className="thumbnail-placeholder">
                                        <span>{item.video.course?.title ? item.video.course.title[0] : ''}</span>
                                    </div>
                                )}
                            </div>

                            <div className="course-details">
                                <Link to={`/courses/${item.video.course.id}`} className="course-title">
                                    {item.video.title}
                                </Link>
                                <div className="course-meta">
                                    <span><FiVideo /> {item.video.course.title}</span>
                                    <span><FiUser /> {item.video.course.teacher?.firstName} {item.video.course.teacher?.lastName}</span>
                                </div>
                            </div>

                            <div className="course-actions">
                                <Link to={`/courses/${item.video.course.id}`} className="btn btn-primary btn-sm">
                                    <FiPlay /> Regarder
                                </Link>
                                <button
                                    className="btn-icon danger"
                                    onClick={() => removeVideo(item.video.id)}
                                    title="Retirer de la playlist"
                                >
                                    <FiTrash2 />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
