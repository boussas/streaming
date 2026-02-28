import { useEffect, useRef } from 'react';
import Hls from 'hls.js';
import Plyr from 'plyr';
import 'plyr/dist/plyr.css';
import './HlsPlayer.css';

export default function HlsPlayer({ src, onProgress, onEnded }) {
    const videoRef = useRef(null);
    const hlsRef = useRef(null);
    const plyrRef = useRef(null);
    const segmentFailureCountRef = useRef(0);
    const maxSegmentFailures = 3;

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        // Default options for Plyr
        const defaultOptions = {
            controls: [
                'play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'captions', 'settings', 'pip', 'airplay', 'fullscreen'
            ],
            settings: ['captions', 'quality', 'speed', 'loop'],
            speed: { selected: 1, options: [0.5, 0.75, 1, 1.25, 1.5, 2] },
            autoplay: true,
            muted: true
        };

        if (Hls.isSupported()) {
            const hls = new Hls({
                enableWorker: true,
                lowLatencyMode: true,
                liveSyncDurationCount: 2, // Start 2 segments back from live edge
                liveMaxLatencyDurationCount: 3, // Max allowed lag before jumping
                maxLiveSyncPlaybackRate: 1.5, // Speed up slightly to catch up
                maxMaxBufferLength: 60,  // Max buffer time
                maxBufferLength: 15,     // Target buffer time
                backBufferLength: 5,     // Keep 5 seconds of buffer
                maxLoadingDelay: 4,      // Kick off a level switch if buffer is high
                startLevel: undefined,   // Auto quality selection
                testBandwidth: true
            });

            hls.loadSource(src);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                // Initialize Plyr only when HLS is ready to ensure it picks up the source
                if (!plyrRef.current) {
                    plyrRef.current = new Plyr(video, defaultOptions);

                    // Events for progress tracking
                    plyrRef.current.on('timeupdate', (event) => {
                        const instance = event.detail.plyr;
                        if (onProgress) {
                            onProgress({
                                currentTime: Math.floor(instance.currentTime),
                                duration: Math.floor(instance.duration),
                                percent: (instance.currentTime / instance.duration) * 100
                            });
                        }
                    });

                    plyrRef.current.on('ended', () => {
                        if (onEnded) onEnded();
                    });
                }
                segmentFailureCountRef.current = 0;
            });

            hls.on(Hls.Events.ERROR, (event, data) => {
                if (data.fatal) {
                    switch (data.type) {
                        case Hls.ErrorTypes.NETWORK_ERROR:
                            console.error('HLS Network error, attempting to recover:', data);
                            segmentFailureCountRef.current++;
                            if (segmentFailureCountRef.current <= maxSegmentFailures) {
                                // Retry loading after delay
                                setTimeout(() => hls.startLoad(), 3000);
                            } else {
                                hls.destroy();
                            }
                            break;
                        case Hls.ErrorTypes.MEDIA_ERROR:
                            console.error('HLS Media error, attempting to recover:', data);
                            hls.recoverMediaError();
                            break;
                        default:
                            console.error('HLS Fatal error:', data);
                            hls.destroy();
                            break;
                    }
                }
            });

            // Handle when segment loads
            hls.on(Hls.Events.SEGMENT_LOADED, () => {
                segmentFailureCountRef.current = 0; // Reset counter on successful load
            });

            hlsRef.current = hls;

        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            // Safari native HLS
            video.src = src;
            video.play().catch(err => {});
            
            if (!plyrRef.current) {
                plyrRef.current = new Plyr(video, defaultOptions);

                plyrRef.current.on('timeupdate', (event) => {
                    const instance = event.detail.plyr;
                    if (onProgress) {
                        onProgress({
                            currentTime: Math.floor(instance.currentTime),
                            duration: Math.floor(instance.duration),
                            percent: (instance.currentTime / instance.duration) * 100
                        });
                    }
                });

                plyrRef.current.on('ended', () => {
                    if (onEnded) onEnded();
                });
            }
        }

        return () => {
            if (hlsRef.current) {
                hlsRef.current.destroy();
            }
            if (plyrRef.current) {
                plyrRef.current.destroy();
                plyrRef.current = null;
            }
        };
    }, [src, onProgress, onEnded]);

    return (
        <div className="hls-player-container">
            <video
                ref={videoRef}
                className="hls-player"
                playsInline
                crossOrigin="anonymous"
            />
        </div>
    );
}
