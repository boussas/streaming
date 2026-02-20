import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { playlistsAPI } from '../services/api';
import HlsPlayer from '../components/HlsPlayer';
import { FiArrowLeft, FiPlay, FiClock, FiUser } from 'react-icons/fi';
import './PlaylistPlayer.css';

export default function PlaylistPlayer() {
    const { id } = useParams();
    const [playlist, setPlaylist] = useState(null);
    const [allVideos, setAllVideos] = useState([]);
    const [currentVideoIndex, setCurrentVideoIndex] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadPlaylist();
    }, [id]);

    const loadPlaylist = async () => {
        try {
            const res = await playlistsAPI.getById(id);
            setPlaylist(res.data.playlist);

            // Extract videos from playlist items
            const videos = res.data.playlist.videos?.map(item => ({
                ...item.video,
                courseId: item.video.course.id,
                courseTitle: item.video.course.title,
                teacherName: `${item.video.course.teacher.firstName} ${item.video.course.teacher.lastName}`
            })) || [];

            setAllVideos(videos);
        } catch (error) {
            console.error('Error loading playlist:', error);
        } finally {
            setLoading(false);
        }
    };

    const currentVideo = allVideos[currentVideoIndex];

    const playNext = () => {
        if (currentVideoIndex < allVideos.length - 1) {
            setCurrentVideoIndex(currentVideoIndex + 1);
        }
    };

    const playPrevious = () => {
        if (currentVideoIndex > 0) {
            setCurrentVideoIndex(currentVideoIndex - 1);
        }
    };

    const selectVideo = (index) => {
        setCurrentVideoIndex(index);
    };

    const formatDuration = (seconds) => {
        if (!seconds) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    if (loading) {
        return <div className="loader"><div className="spinner"></div></div>;
    }

    if (!playlist) return null;

    return (
        <div className="playlist-player">
            <div className="player-main">
                {/* Video Player */}
                <div className="player-video-section">
                    {currentVideo?.hlsPath ? (
                        <div className="video-wrapper">
                            <HlsPlayer
                                key={currentVideo.id}
                                src={currentVideo.hlsPath}
                                onEnded={playNext}
                            />
                        </div>
                    ) : (
                        <div className="video-placeholder">
                            <FiPlay size={48} />
                            <p>Aucune vidéo disponible</p>
                        </div>
                    )}
                </div>

                {/* Video Info */}
                <div className="player-info">
                    <Link to={`/playlists/${id}`} className="back-link">
                        <FiArrowLeft /> {playlist.name}
                    </Link>

                    {currentVideo && (
                        <>
                            <h1>{currentVideo.title}</h1>
                            <div className="video-meta">
                                <span className="meta-item">
                                    <span className="label">Cours :</span>
                                    <Link to={`/courses/${currentVideo.courseId}`} className="value-link">
                                        {currentVideo.courseTitle}
                                    </Link>
                                </span>
                                <span className="meta-item">
                                    <FiUser /> {currentVideo.teacherName}
                                </span>
                            </div>
                            {currentVideo.description && (
                                <p className="video-description">{currentVideo.description}</p>
                            )}
                        </>
                    )}

                    {/* Navigation Controls */}
                    <div className="player-controls">
                        <button
                            className="btn btn-secondary"
                            onClick={playPrevious}
                            disabled={currentVideoIndex === 0}
                        >
                            ← Précédent
                        </button>
                        <span className="video-counter">
                            {currentVideoIndex + 1} / {allVideos.length}
                        </span>
                        <button
                            className="btn btn-primary"
                            onClick={playNext}
                            disabled={currentVideoIndex === allVideos.length - 1}
                        >
                            Suivant →
                        </button>
                    </div>
                </div>
            </div>

            {/* Sidebar - Playlist Content */}
            <aside className="player-sidebar">
                <h3>Contenu de la playlist</h3>
                <div className="playlist-content-flat">
                    {allVideos.length === 0 ? (
                        <div className="empty-state">Playlist vide</div>
                    ) : (
                        allVideos.map((video, index) => (
                            <button
                                key={`${video.id}-${index}`}
                                className={`playlist-video-item ${index === currentVideoIndex ? 'active' : ''}`}
                                onClick={() => selectVideo(index)}
                            >
                                <span className="video-index">{index + 1}</span>
                                <div className="video-details">
                                    <span className="video-title">{video.title}</span>
                                    <span className="video-course-name">{video.courseTitle}</span>
                                </div>
                                <span className="video-duration">
                                    {formatDuration(video.duration)}
                                </span>
                            </button>
                        ))
                    )}
                </div>
            </aside>
        </div>
    );
}

