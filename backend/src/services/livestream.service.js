const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

class LiveStreamService {
    constructor() {
        this.hlsOutputDir = path.resolve(process.env.HLS_OUTPUT_DIR || './public/hls');
        this.activePipelines = new Map(); // streamKey -> { ffmpegProcess, outputDir }
    }

    getStreamDir(streamKey) {
        return path.join(this.hlsOutputDir, `live-${streamKey}`);
    }

    getPlaylistUrl(streamKey) {
        return `/hls/live-${streamKey}/stream.m3u8`;
    }

    ensureDirectory(dir) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    /**
     * Start the FFmpeg pipeline for a live stream.
     * FFmpeg reads WebM data from stdin and outputs HLS segments.
     */
    startPipeline(streamKey) {
        if (this.activePipelines.has(streamKey)) {
            console.log(`Pipeline already running for stream: ${streamKey}`);
            return;
        }

        const outputDir = this.getStreamDir(streamKey);
        this.ensureDirectory(outputDir);

        const outputPath = path.join(outputDir, 'stream.m3u8');

        const ffmpegArgs = [
            '-f', 'webm',               // Tell FFmpeg the input is WebM (from MediaRecorder)
            '-i', 'pipe:0',             // Read from stdin
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-tune', 'zerolatency',
            '-r', '30',                 // Force 30 fps
            '-g', '30',                 // GOP size of 30 frames (1 second at 30fps) for fast seek/segmenting
            '-keyint_min', '30',        // Minimum GOP size
            '-sc_threshold', '0',       // Disable scene change detection so GOP stays fixed
            '-c:a', 'aac',
            '-ar', '44100',
            '-b:a', '128k',
            '-f', 'hls',
            '-hls_time', '1',           // 1-second segments for very low latency
            '-hls_list_size', '5',      // Keep only last 5 segments to prevent buffer bloat
            '-hls_flags', 'delete_segments+append_list+split_by_time',
            '-hls_segment_filename', path.join(outputDir, 'segment_%03d.ts'),
            outputPath
        ];

        const ffmpegProcess = spawn('ffmpeg', ffmpegArgs, {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        // Handle standard input errors (e.g., EPIPE if FFmpeg exits and we try to write)
        ffmpegProcess.stdin.on('error', (err) => {
            console.warn(`[LiveStream:${streamKey}] stdin error (FFmpeg likely exited):`, err.message);
        });

        ffmpegProcess.stdout.on('data', (data) => {
            console.log(`[FFmpeg stdout] ${data}`);
        });

        ffmpegProcess.stderr.on('data', (data) => {
            const msg = data.toString();
            // Log all FFmpeg output for debugging
            console.log(`[FFmpeg:${streamKey}] ${msg.trim()}`);
        });

        ffmpegProcess.on('close', (code) => {
            console.log(`FFmpeg process for stream ${streamKey} exited with code ${code}`);
            this.activePipelines.delete(streamKey);
        });

        ffmpegProcess.on('error', (err) => {
            console.error(`FFmpeg process error for stream ${streamKey}:`, err);
            this.activePipelines.delete(streamKey);
        });

        this.activePipelines.set(streamKey, {
            ffmpegProcess,
            outputDir
        });

        console.log(`Started FFmpeg pipeline for stream: ${streamKey}`);
    }

    /**
     * Feed WebM chunk data to the FFmpeg pipeline.
     */
    feedData(streamKey, chunk) {
        const pipeline = this.activePipelines.get(streamKey);
        if (!pipeline) {
            console.warn(`[LiveStream] No active pipeline for stream: ${streamKey}`);
            return false;
        }

        try {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            if (buffer.length === 0) {
                console.warn(`[LiveStream] Empty chunk received for stream: ${streamKey}`);
                return false;
            }
            const canWrite = pipeline.ffmpegProcess.stdin.write(buffer);
            return canWrite;
        } catch (err) {
            console.error(`[LiveStream] Error feeding data to FFmpeg for stream ${streamKey}:`, err.message);
            return false;
        }
    }

    /**
     * Stop the FFmpeg pipeline for a live stream.
     */
    stopPipeline(streamKey) {
        const pipeline = this.activePipelines.get(streamKey);
        if (!pipeline) {
            console.log(`No active pipeline for stream: ${streamKey}`);
            return;
        }

        try {
            pipeline.ffmpegProcess.stdin.end();
            // Give FFmpeg a moment to flush, then kill if still running
            setTimeout(() => {
                if (pipeline.ffmpegProcess && !pipeline.ffmpegProcess.killed) {
                    pipeline.ffmpegProcess.kill('SIGTERM');
                }
            }, 3000);
        } catch (err) {
            console.error(`Error stopping pipeline for stream ${streamKey}:`, err);
        }

        this.activePipelines.delete(streamKey);
        console.log(`Stopped FFmpeg pipeline for stream: ${streamKey}`);
    }

    /**
     * Clean up HLS files for a stream.
     */
    cleanupStream(streamKey) {
        const outputDir = this.getStreamDir(streamKey);
        if (fs.existsSync(outputDir)) {
            fs.rmSync(outputDir, { recursive: true, force: true });
            console.log(`Cleaned up HLS files for stream: ${streamKey}`);
        }
    }

    /**
     * Check if a pipeline is active.
     */
    isPipelineActive(streamKey) {
        return this.activePipelines.has(streamKey);
    }
}

module.exports = new LiveStreamService();
