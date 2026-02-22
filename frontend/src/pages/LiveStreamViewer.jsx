import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import HlsPlayer from '../components/HlsPlayer';
import { livestreamAPI } from '../services/api';
import { FiUsers, FiCircle, FiArrowLeft } from 'react-icons/fi';
import './LiveStream.css';

export default function LiveStreamViewer() {
    const { id } = useParams();
    const [stream, setStream] = useState(null);
    const [loading, setLoading] = useState(true);
    const [viewerCount, setViewerCount] = useState(0);
    const [streamStatus, setStreamStatus] = useState('loading'); // loading, live, ended, waiting
    const [error, setError] = useState('');

    const videoRef = useRef(null);
    const hlsRef = useRef(null);
    const socketRef = useRef(null);
    const retryTimerRef = useRef(null);
    const streamKeyRef = useRef(null);

    useEffect(() => {
        loadStream();
        return () => cleanup();
    }, [id]);

    const loadStream = async () => {
        try {
            const res = await livestreamAPI.getById(id);
            const streamData = res.data.stream;
            setStream(streamData);
            streamKeyRef.current = streamData.streamKey;

            if (streamData.status === 'ENDED') {
                setStreamStatus('ended');
            } else if (streamData.status === 'LIVE') {
                setStreamStatus('live');
                connectSocket(streamData.streamKey);
            } else {
                // SCHEDULED - wait for stream to start
                setStreamStatus('waiting');
                connectSocket(streamData.streamKey);
            }
        } catch (err) {
            console.error('Error loading stream:', err);
            setError('Stream introuvable');
        } finally {
            setLoading(false);
        }
    };

    const connectSocket = (streamKey) => {
        const token = localStorage.getItem('token');
        const socket = io(`http://${window.location.hostname}:3005`, {
            auth: { token }
        });

        socket.on('connect', () => {
            console.log('Viewer socket connected');
            socket.emit('stream:join', { streamKey });
        });

        socket.on('stream:viewers', (data) => {
            setViewerCount(data.viewerCount);
        });

        socket.on('stream:live', () => {
            console.log('Received stream:live event');
            setStreamStatus('live');
            setStreamStatus('live');
        });

        socket.on('stream:ended', () => {
            setStreamStatus('ended');
        });

        socket.on('connect_error', (err) => {
            console.error('Socket connection error:', err.message);
        });

        socketRef.current = socket;
    };

    const cleanup = () => {
        if (socketRef.current) {
            if (streamKeyRef.current) {
                socketRef.current.emit('stream:leave', { streamKey: streamKeyRef.current });
            }
            socketRef.current.disconnect();
            socketRef.current = null;
        }
    };

    if (loading) {
        return (
            <div className="loader">
                <div className="spinner"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="livestream-page container">
                <div className="empty-state">
                    <p>{error}</p>
                    <Link to="/" className="btn btn-primary">Retour à l'accueil</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="livestream-page">
            <div className="livestream-viewer">
                {/* Video Player */}
                <div className="viewer-player">
                    {streamStatus === 'live' && stream?.streamKey && (
                        <div className="viewer-player-container plyr-live">
                            <HlsPlayer
                                src={`http://${window.location.hostname}:3005/hls/live-${stream.streamKey}/stream.m3u8`}
                            />
                        </div>
                    )}

                    {streamStatus === 'waiting' && (
                        <div className="viewer-waiting">
                            <div className="waiting-pulse"></div>
                            <h3>En attente du stream...</h3>
                            <p>L'enseignant n'a pas encore commencé la diffusion.</p>
                        </div>
                    )}

                    {streamStatus === 'ended' && (
                        <div className="viewer-ended">
                            <h3>Stream terminé</h3>
                            <p>Cette diffusion est terminée.</p>
                            <Link to="/" className="btn btn-primary" style={{ marginTop: '1rem' }}>
                                Retour à l'accueil
                            </Link>
                        </div>
                    )}

                    {/* Live Indicator */}
                    {streamStatus === 'live' && (
                        <div className="live-indicator">
                            <FiCircle className="live-dot" />
                            <span>LIVE</span>
                        </div>
                    )}

                    {/* Viewer Count */}
                    {streamStatus !== 'ended' && (
                        <div className="viewer-badge">
                            <FiUsers />
                            <span>{viewerCount}</span>
                        </div>
                    )}
                </div>

                {/* Stream Info */}
                <div className="viewer-info-panel">
                    <Link to="/" className="back-link">
                        <FiArrowLeft /> Retour
                    </Link>
                    <h1>{stream?.title}</h1>
                    <div className="stream-meta">
                        <span className="stream-teacher">
                            {stream?.teacher?.firstName} {stream?.teacher?.lastName}
                        </span>
                        {stream?.course && (
                            <Link to={`/courses/${stream.course.id}`} className="badge badge-primary">
                                {stream.course.title}
                            </Link>
                        )}
                    </div>
                    {stream?.description && (
                        <p className="stream-description">{stream.description}</p>
                    )}
                </div>
            </div>
        </div>
    );
}
