import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { livestreamAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FiMonitor, FiMic, FiMicOff, FiCamera, FiCameraOff, FiUsers, FiStopCircle, FiCircle, FiCopy, FiCheck, FiLink } from 'react-icons/fi';
import './LiveStream.css';

export default function TeacherLiveStream() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [stream, setStream] = useState(null);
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
        } else {
            setLoading(false);
        }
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

    // Create a new stream
    const handleCreate = async (e) => {
        e.preventDefault();
        if (!formTitle.trim()) return;

        try {
            const res = await livestreamAPI.create({
                title: formTitle,
                description: formDescription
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
        const socket = io(`http://${window.location.hostname}:8080`, {
            auth: { token },
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: Infinity,
            transports: ['websocket', 'polling'],
            upgrade: true,
            pingInterval: 30000,
            pingTimeout: 60000,
            sendBufferSize: 10 * 1024 * 1024  // 10MB buffer for streaming data
        });

        socket.on('connect', () => {
            // Connected
        });

        socket.on('stream:started', (data) => {
            // Stream started
        });

        socket.on('stream:viewers', (data) => {
            setViewerCount(data.viewerCount);
        });

        socket.on('stream:error', (data) => {
            setError(data.message);
            setIsLive(false);
        });

        socket.on('disconnect', (reason) => {
            if (reason === 'io server disconnect') {
                // Server disconnected, try to reconnect
                setTimeout(() => socket.connect(), 3000);
            }
        });

        socket.on('connect_error', (err) => {
            setError('ত্রুটি: ' + err.message);
        });

        socketRef.current = socket;
        return socket;
    }, []);

    // Start broadcasting
    const startStream = async () => {
        if (!stream) return;
        setError('');

        try {
            // 1. Capture screen/window + system audio (like Zoom - let user choose)
            // Supports: entire screen, individual monitors, application windows
            const screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    cursor: 'always'
                    // Don't constrain displaySurface - let browser show Zoom-like dialog
                    // Users can choose: monitor, window, browser tab, etc.
                },
                audio: true // System audio if supported
            });
            screenStreamRef.current = screenStream;

            // Get actual video track dimensions from what user selected
            const videoTrack = screenStream.getVideoTracks()[0];
            const settings = videoTrack.getSettings();
            const screenWidth = settings.width || 1920;
            const screenHeight = settings.height || 1080;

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

            // 3. Set up canvas for compositing (use actual selected source resolution)
            const canvas = canvasRef.current;
            canvas.width = screenWidth;
            canvas.height = screenHeight;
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

                // Note: setInterval is used instead of requestAnimationFrame so the stream 
                // doesn't freeze or drop to 0 fps when the browser tab is hidden/backgrounded.
                // However, modern browsers throttle background setInterval to 1fps or pause them.
                // To keep the screen share at 30fps when the tab is hidden, we use a Web Audio API timer trick.
            };

            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            gainNode.gain.value = 0; // Silent
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.start();

            // 30 fps target backed up by Audio Context
            animFrameRef.current = {
                type: 'audioTimer',
                audioCtx,
                oscillator,
                interval: setInterval(drawFrame, 1000 / 30)
            };

            drawFrame(); // Draw first frame immediately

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

            // 6. Calculate bitrate based on resolution
            // Higher resolutions need higher bitrates
            let videoBitsPerSecond = 2500000; // Default 2.5 Mbps for 1280x720
            if (screenWidth >= 2560) {
                // 4K
                videoBitsPerSecond = 8000000; // 8 Mbps
            } else if (screenWidth >= 1920) {
                // Full HD
                videoBitsPerSecond = 5000000; // 5 Mbps
            } else if (screenWidth >= 1280) {
                // HD
                videoBitsPerSecond = 3500000; // 3.5 Mbps
            }

            // 7. Set up MediaRecorder
            const mediaRecorder = new MediaRecorder(compositeStream, {
                mimeType: 'video/webm;codecs=vp8,opus',
                videoBitsPerSecond: videoBitsPerSecond
            });

            let chunkFailureCount = 0;
            const maxChunkFailures = 5;

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    if (socket.connected) {
                        event.data.arrayBuffer().then(buffer => {
                            socket.emit('stream:data', {
                                streamKey: stream.streamKey,
                                chunk: buffer
                            }, (ack) => {
                                if (ack && ack.success) {
                                    chunkFailureCount = 0; // Reset on success
                                } else {
                                    chunkFailureCount++;
                                    if (chunkFailureCount > maxChunkFailures) {
                                        stopStream();
                                    }
                                }
                            });
                        }).catch(err => {
                            console.error('Chunk error: ' + err.message);
                        });
                    } else {
                        chunkFailureCount++;
                        if (chunkFailureCount > maxChunkFailures) {
                            stopStream();
                        }
                    }
                }
            };

            mediaRecorder.onerror = (event) => {
                setError('Erreur d\'enregistrement: ' + event.error);
                stopStream();
            };

            mediaRecorder.start(1000); // Send chunks every 1 second (aligns with HLS segment duration)
            mediaRecorderRef.current = mediaRecorder;

            // Tell server to start the stream
            socket.emit('stream:start', { streamKey: stream.streamKey }, (ack) => {
                if (!ack || !ack.success) {
                    setError('Impossible de démarrer le stream. Veuillez réessayer.');
                    mediaRecorder.stop();
                }
            });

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

        // Stop canvas draw loop and audio timer
        if (animFrameRef.current) {
            if (animFrameRef.current.type === 'audioTimer') {
                clearInterval(animFrameRef.current.interval);
                animFrameRef.current.oscillator.stop();
                animFrameRef.current.audioCtx.close();
            } else {
                clearInterval(animFrameRef.current);
            }
            animFrameRef.current = null;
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
