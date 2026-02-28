const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

class StreamingService {
  constructor() {
    this.streams = new Map();
    // Use the nginx-accessible mounted volume path
    this.hlsOutputDir = path.join(__dirname, '../../uploads/hls');

    if (!fs.existsSync(this.hlsOutputDir)) {
      fs.mkdirSync(this.hlsOutputDir, { recursive: true });
    }
  }

  startStream(streamKey) {
    if (this.streams.has(streamKey)) return;

    const streamDir = path.join(this.hlsOutputDir, `live-${streamKey}`);
    if (!fs.existsSync(streamDir)) {
      fs.mkdirSync(streamDir, { recursive: true });
    }

    const m3u8Path = path.join(streamDir, 'stream.m3u8');

    // We create a PassThrough stream to pipe socket chunks into ffmpeg
    const { PassThrough } = require('stream');
    const inputStream = new PassThrough();

    const command = ffmpeg(inputStream)
      .inputOptions([
        '-f webm', // Input format matches MediaRecorder codec
        '-c:v vp8',
        '-c:a opus'
      ])
      .outputOptions([
        '-c:v libx264',
        '-c:a aac',
        '-f hls',
        '-hls_time 2', // 2 second segments for better stability
        '-hls_list_size 5', // Keep 5 segments in the playlist for better viewer buffering
        '-hls_flags delete_segments+temp_file', // temp_file prevents Windows locking m3u8
        '-hls_delete_threshold 15', // Delay deletion to prevent file locking crashes when viewers watch
        '-b:v 2500k',
        '-preset ultrafast', // Fastest encoding for minimal latency
        '-tune zerolatency',
        '-g 60' // Force keyframe every 2 seconds (matching hls_time)
      ])
      .output(m3u8Path)
      .on('start', (commandLine) => {
        console.log(`FFmpeg started for stream ${streamKey}:`, commandLine);
      })
      .on('error', (err, stdout, stderr) => {
        console.error(`FFmpeg error for stream ${streamKey}:`, err.message);
        console.error(stderr);
        this.stopStream(streamKey);
      })
      .on('end', () => {
        console.log(`FFmpeg process ended for stream ${streamKey}`);
        this.stopStream(streamKey);
      });

    command.run();

    this.streams.set(streamKey, {
      inputStream,
      command,
      bufferCounter: 0
    });

    return true;
  }

  appendChunk(streamKey, chunk) {
    const streamInfo = this.streams.get(streamKey);
    if (!streamInfo) return false;

    // Write the WebM buffer chunk to the input stream for FFmpeg
    streamInfo.inputStream.write(Buffer.from(chunk));
    streamInfo.bufferCounter++;

    return true;
  }

  stopStream(streamKey) {
    const streamInfo = this.streams.get(streamKey);
    if (!streamInfo) return;

    // Gracefully close input stream
    streamInfo.inputStream.end();

    // Attempt to kill FFmpeg process if stuck
    try {
      if (streamInfo.command && streamInfo.command.kill) {
        streamInfo.command.kill('SIGKILL');
      }
    } catch (e) { }

    this.streams.delete(streamKey);
    console.log(`Cleaned up streaming resources for ${streamKey}`);
  }
}

module.exports = new StreamingService();
