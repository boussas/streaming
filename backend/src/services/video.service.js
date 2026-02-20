const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

class VideoService {
    constructor() {
        this.hlsOutputDir = process.env.HLS_OUTPUT_DIR || './public/hls';
        this.ensureDirectory(this.hlsOutputDir);
    }

    ensureDirectory(dir) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    /**
     * Get video duration in seconds
     */
    getVideoDuration(filePath) {
        return new Promise((resolve, reject) => {
            ffmpeg.ffprobe(filePath, (err, metadata) => {
                if (err) {
                    reject(err);
                    return;
                }
                resolve(Math.floor(metadata.format.duration));
            });
        });
    }

    /**
     * Convert video to HLS format
     */
    async convertToHLS(inputPath, videoId) {
        const outputDir = path.join(this.hlsOutputDir, videoId);
        this.ensureDirectory(outputDir);

        const outputPath = path.join(outputDir, 'playlist.m3u8');

        return new Promise((resolve, reject) => {
            ffmpeg(inputPath)
                .outputOptions([
                    '-profile:v baseline',
                    '-level 3.0',
                    '-start_number 0',
                    '-hls_time 10',
                    '-hls_list_size 0',
                    '-f hls'
                ])
                .output(outputPath)
                .on('start', (cmd) => {
                    console.log(`Starting HLS conversion: ${cmd}`);
                })
                .on('progress', (progress) => {
                    console.log(`Processing: ${progress.percent?.toFixed(1)}% done`);
                })
                .on('end', () => {
                    console.log('HLS conversion completed');
                    resolve({
                        hlsPath: `/hls/${videoId}/playlist.m3u8`,
                        outputDir
                    });
                })
                .on('error', (err) => {
                    console.error('HLS conversion error:', err);
                    reject(err);
                })
                .run();
        });
    }

    /**
     * Generate video thumbnail
     */
    async generateThumbnail(inputPath, videoId) {
        const thumbnailDir = path.join(this.hlsOutputDir, videoId);
        this.ensureDirectory(thumbnailDir);

        const thumbnailPath = path.join(thumbnailDir, 'thumbnail.jpg');

        return new Promise((resolve, reject) => {
            ffmpeg(inputPath)
                .screenshots({
                    timestamps: ['10%'],
                    filename: 'thumbnail.jpg',
                    folder: thumbnailDir,
                    size: '640x360'
                })
                .on('end', () => {
                    resolve(`/hls/${videoId}/thumbnail.jpg`);
                })
                .on('error', (err) => {
                    console.error('Thumbnail generation error:', err);
                    reject(err);
                });
        });
    }

    /**
     * Process uploaded video (convert to HLS and generate thumbnail)
     */
    async processVideo(inputPath, videoId) {
        try {
            const duration = await this.getVideoDuration(inputPath);
            const { hlsPath } = await this.convertToHLS(inputPath, videoId);
            const thumbnail = await this.generateThumbnail(inputPath, videoId);

            return {
                duration,
                hlsPath,
                thumbnail
            };
        } catch (error) {
            console.error('Video processing error:', error);
            throw error;
        }
    }

    /**
     * Delete video files (HLS segments and source)
     */
    async deleteVideoFiles(videoId, sourcePath) {
        // Delete HLS directory
        const hlsDir = path.join(this.hlsOutputDir, videoId);
        if (fs.existsSync(hlsDir)) {
            fs.rmSync(hlsDir, { recursive: true, force: true });
        }

        // Delete source file
        if (sourcePath && fs.existsSync(sourcePath)) {
            fs.unlinkSync(sourcePath);
        }
    }
}

module.exports = new VideoService();
