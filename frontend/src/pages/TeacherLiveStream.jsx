import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { livestreamAPI, coursesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FiMonitor, FiMic, FiMicOff, FiCamera, FiCameraOff, FiUsers, FiStopCircle, FiCircle, FiCopy, FiCheck, FiLink } from 'react-icons/fi';
import './LiveStream.css';

export default function TeacherLiveStream() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [stream, setStream] = useState(null);
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isLive, setIsLive] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [isCameraOn, setIsCameraOn] = useState(false);
    const [viewerCount, setViewerCount] = useState(0);
    const [error, setError] = useState('');
    const [isCreating, setIsCreating] = useState(!id);
    const [linkCopied, setLinkCopied] = useState(false);

    // Form state for creating a new stream
    const [formTitle, setFormTitle] = useState('');
    const [formDescription, setFormDescription] = useState('');
    const [formCourseId, setFormCourseId] = useState('');

    const socketRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const screenStreamRef = useRef(null);
    const cameraStreamRef = useRef(null);
    const audioStreamRef = useRef(null);
    const canvasRef = useRef(null);
    const videoPreviewRef = useRef(null);
    const compositeStreamRef = useRef(null);
    const animFrameRef = useRef(null);
    const screenVideoRef = useRef(null);
    const cameraVideoRef = useRef(null);

    // Load stream data if editing an existing stream
    useEffect(() => {
        if (id) {
            loadStream();
        }
        loadCourses();
    }, [id]);

    const loadStream = async () => {
        try {
            const res = await livestreamAPI.getById(id);
            setStream(res.data.stream);
            setIsCreating(false);
        } catch (error) {
            console.error('Error loading stream:', error);
            setError('Stream not found');
        } finally {
            setLoading(false);
        }
    };

    const loadCourses = async () => {
        try {
            const res = await coursesAPI.getMyCourses();
            setCourses(res.data.courses || []);
        } catch (err) {
            console.error('Error loading courses:', err);
        }
        if (!id) setLoading(false);
    };

    // Create a new stream
    const handleCreate = async (e) => {
        e.preventDefault();
        if (!formTitle.trim()) return;

        try {
            const res = await livestreamAPI.create({
                title: formTitle,
                description: formDescription,
                courseId: formCourseId || undefined
            });
            setStream(res.data.stream);
            setIsCreating(false);
        } catch (err) {
            setError('Failed to create stream');
        }
    };

    // Connect Socket.IO
    const connectSocket = useCallback(() => {
        const token = localStorage.getItem('token');
        const socket = io(`http://${window.location.hostname}:3000`, {
            auth: { token }
        });

        socket.on('connect', () => {
            console.log('Socket connected');
        });

        socket.on('stream:started', (data) => {
            console.log('Stream started:', data);
        });

        socket.on('stream:viewers', (data) => {
            setViewerCount(data.viewerCount);
        });

        socket.on('stream:error', (data) => {
            setError(data.message);
            setIsLive(false);
        });

        socket.on('disconnect', () => {
            console.log('Socket disconnected');
        });

        socketRef.current = socket;
        return socket;
    }, []);

    // Start broadcasting
    const startStream = async () => {
        if (!stream) return;
        setError('');

        try {
            // 1. Capture screen + system audio
            const screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    cursor: 'always',
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                },
                audio: true // System audio if supported
            });
            screenStreamRef.current = screenStream;

            // 2. Capture microphone
            const audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 44100
                }
            });
            audioStreamRef.current = audioStream;

            // Create hidden video element for screen
            const screenVideo = document.createElement('video');
            screenVideo.srcObject = screenStream;
            screenVideo.muted = true;
            await screenVideo.play();
            screenVideoRef.current = screenVideo;

            // 3. Set up canvas for compositing
            const canvas = canvasRef.current;
            canvas.width = 1280;
            canvas.height = 720;
            const ctx = canvas.getContext('2d');

            // Draw loop
            const drawFrame = () => {
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                // Draw screen capture
                if (screenVideoRef.current) {
                    ctx.drawImage(screenVideoRef.current, 0, 0, canvas.width, canvas.height);
                }

                // Draw camera overlay (picture-in-picture) if enabled
                // Note: We don't use isCameraOn here because of stale closure
                if (cameraVideoRef.current) {
                    const pipWidth = 200;
                    const pipHeight = 150;
                    const pipX = canvas.width - pipWidth - 20;
                    const pipY = canvas.height - pipHeight - 20;

                    // Rounded rectangle background
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect(pipX - 4, pipY - 4, pipWidth + 8, pipHeight + 8, 12);
                    ctx.fillStyle = 'rgba(0,0,0,0.5)';
                    ctx.fill();
                    ctx.beginPath();
                    ctx.roundRect(pipX, pipY, pipWidth, pipHeight, 8);
                    ctx.clip();
                    ctx.drawImage(cameraVideoRef.current, pipX, pipY, pipWidth, pipHeight);
                    ctx.restore();
                }

                animFrameRef.current = requestAnimationFrame(drawFrame);
            };
            drawFrame();

            // 4. Create composite stream from canvas + audio
            const canvasStream = canvas.captureStream(30); // 30 fps
            const compositeStream = new MediaStream();

            // Add video track from canvas
            canvasStream.getVideoTracks().forEach(track => compositeStream.addTrack(track));

            // Add audio tracks (microphone + system audio)
            audioStream.getAudioTracks().forEach(track => compositeStream.addTrack(track));
            const systemAudioTracks = screenStream.getAudioTracks();
            systemAudioTracks.forEach(track => compositeStream.addTrack(track));

            compositeStreamRef.current = compositeStream;

            // Show preview
            if (videoPreviewRef.current) {
                videoPreviewRef.current.srcObject = compositeStream;
            }

            // 5. Connect socket and start sending
            const socket = connectSocket();

            // 6. Set up MediaRecorder
            const mediaRecorder = new MediaRecorder(compositeStream, {
                mimeType: 'video/webm;codecs=vp8,opus',
                videoBitsPerSecond: 2500000 // 2.5 Mbps for better quality
            });

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0 && socket.connected) {
                    event.data.arrayBuffer().then(buffer => {
                        socket.emit('stream:data', {
                            streamKey: stream.streamKey,
                            chunk: buffer
                        });
                    });
                }
            };

            mediaRecorder.start(1000); // Send chunks every 1 second (aligns with HLS segment duration)
            mediaRecorderRef.current = mediaRecorder;

            // Tell server to start the stream
            socket.emit('stream:start', { streamKey: stream.streamKey });

            setIsLive(true);

            // Handle screen sharing stop (user clicks "Stop sharing" in browser)
            screenStream.getVideoTracks()[0].onended = () => {
                stopStream();
            };

        } catch (err) {
            console.error('Error starting stream:', err);
            if (err.name === 'NotAllowedError') {
                setError('Partage d\'écran refusé. Veuillez autoriser le partage.');
            } else {
                setError('Erreur lors du démarrage du stream: ' + err.message);
            }
        }
    };

    // Toggle camera
    const toggleCamera = async () => {
        if (isCameraOn) {
            // Turn off camera
            if (cameraStreamRef.current) {
                cameraStreamRef.current.getTracks().forEach(t => t.stop());
                cameraStreamRef.current = null;
            }
            cameraVideoRef.current = null;
            setIsCameraOn(false);
        } else {
            // Turn on camera
            try {
                const cameraStream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 320, height: 240 }
                });
                cameraStreamRef.current = cameraStream;

                const camVideo = document.createElement('video');
                camVideo.srcObject = cameraStream;
                camVideo.muted = true;
                camVideo.playsInline = true; // Important for some browsers
                await camVideo.play();
                cameraVideoRef.current = camVideo;

                setIsCameraOn(true);
            } catch (err) {
                console.error('Error accessing camera:', err);
                setError('Impossible d\'accéder à la caméra');
            }
        }
    };

    // Toggle mute
    const toggleMute = () => {
        if (audioStreamRef.current) {
            audioStreamRef.current.getAudioTracks().forEach(track => {
                track.enabled = !track.enabled;
            });
            setIsMuted(!isMuted);
        }
    };

    // Stop streaming
    const stopStream = useCallback(() => {
        // Stop MediaRecorder
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }

        // Stop canvas draw loop
        if (animFrameRef.current) {
            cancelAnimationFrame(animFrameRef.current);
        }

        // Stop all media tracks
        [screenStreamRef, cameraStreamRef, audioStreamRef].forEach(ref => {
            if (ref.current) {
                ref.current.getTracks().forEach(t => t.stop());
                ref.current = null;
            }
        });

        // Tell server to stop
        if (socketRef.current && stream) {
            socketRef.current.emit('stream:stop', { streamKey: stream.streamKey });
            socketRef.current.disconnect();
            socketRef.current = null;
        }

        cameraVideoRef.current = null;
        screenVideoRef.current = null;
        compositeStreamRef.current = null;

        setIsLive(false);
        setIsCameraOn(false);
        setIsMuted(false);
        setViewerCount(0);
    }, [stream]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopStream();
        };
    }, [stopStream]);

    if (loading) {
        return (
            <div className="loader">
                <div className="spinner"></div>
            </div>
        );
    }

    // Show create form if no stream yet
    if (isCreating) {
        return (
            <div className="livestream-page container">
                <div className="livestream-create">
                    <h1><FiMonitor /> Nouveau Live</h1>
                    <p className="text-muted">Configurez votre session de streaming en direct.</p>

                    <form onSubmit={handleCreate} className="livestream-form">
                        <div className="input-group">
                            <label>Titre du live *</label>
                            <input
                                className="input"
                                type="text"
                                value={formTitle}
                                onChange={e => setFormTitle(e.target.value)}
                                placeholder="Ex: Cours en direct - React.js"
                                required
                            />
                        </div>

                        <div className="input-group">
                            <label>Description</label>
                            <textarea
                                className="input"
                                value={formDescription}
                                onChange={e => setFormDescription(e.target.value)}
                                placeholder="Description du live..."
                                rows={3}
                            />
                        </div>

                        <div className="input-group">
                            <label>Associer à un cours (optionnel)</label>
                            <select
                                className="input"
                                value={formCourseId}
                                onChange={e => setFormCourseId(e.target.value)}
                            >
                                <option value="">-- Aucun cours --</option>
                                {courses.map(c => (
                                    <option key={c.id} value={c.id}>{c.title}</option>
                                ))}
                            </select>
                        </div>

                        {error && <p className="livestream-error">{error}</p>}

                        <div className="modal-actions">
                            <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
                                Annuler
                            </button>
                            <button type="submit" className="btn btn-primary">
                                Créer le live
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="livestream-page">
            <div className="livestream-broadcast">
                {/* Preview Area */}
                <div className="broadcast-preview">
                    <canvas ref={canvasRef} className="broadcast-canvas" style={{ display: isLive ? 'block' : 'none' }} />
                    <video ref={videoPreviewRef} autoPlay muted playsInline className="broadcast-video-hidden" />

                    {!isLive && (
                        <div className="broadcast-placeholder">
                            <FiMonitor size={48} />
                            <h3>Prêt à diffuser</h3>
                            <p>Cliquez sur "Go Live" pour commencer le partage d'écran</p>
                        </div>
                    )}

                    {/* Live Indicator */}
                    {isLive && (
                        <div className="live-indicator">
                            <FiCircle className="live-dot" />
                            <span>LIVE</span>
                        </div>
                    )}

                    {/* Viewer Count */}
                    {isLive && (
                        <div className="viewer-badge">
                            <FiUsers />
                            <span>{viewerCount}</span>
                        </div>
                    )}
                </div>

                {/* Controls */}
                <div className="broadcast-controls">
                    <div className="broadcast-info">
                        <h2>{stream?.title}</h2>
                        {stream?.course && (
                            <span className="badge badge-primary">{stream.course.title}</span>
                        )}
                    </div>

                    <div className="broadcast-buttons">
                        {!isLive ? (
                            <button className="btn btn-live" onClick={startStream}>
                                <FiCircle />
                                Go Live
                            </button>
                        ) : (
                            <>
                                <button
                                    className={`btn-control ${isMuted ? 'active' : ''}`}
                                    onClick={toggleMute}
                                    title={isMuted ? 'Activer le micro' : 'Couper le micro'}
                                >
                                    {isMuted ? <FiMicOff /> : <FiMic />}
                                </button>

                                <button
                                    className={`btn-control ${isCameraOn ? 'active' : ''}`}
                                    onClick={toggleCamera}
                                    title={isCameraOn ? 'Désactiver la caméra' : 'Activer la caméra'}
                                >
                                    {isCameraOn ? <FiCamera /> : <FiCameraOff />}
                                </button>

                                <button className="btn btn-stop" onClick={stopStream}>
                                    <FiStopCircle />
                                    Arrêter
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Shareable Link */}
                {isLive && stream && (
                    <div className="share-link-panel">
                        <div className="share-link-label">
                            <FiLink />
                            <span>Lien de partage pour les étudiants :</span>
                        </div>
                        <div className="share-link-row">
                            <input
                                className="share-link-input"
                                value={`${window.location.origin}/live/${stream.id}`}
                                readOnly
                                onClick={e => e.target.select()}
                            />
                            <button
                                className={`btn-copy ${linkCopied ? 'copied' : ''}`}
                                onClick={() => {
                                    navigator.clipboard.writeText(`${window.location.origin}/live/${stream.id}`);
                                    setLinkCopied(true);
                                    setTimeout(() => setLinkCopied(false), 2000);
                                }}
                            >
                                {linkCopied ? <><FiCheck /> Copié</> : <><FiCopy /> Copier</>}
                            </button>
                        </div>
                    </div>
                )}

                {error && <p className="livestream-error">{error}</p>}
            </div>
        </div>
    );
}
