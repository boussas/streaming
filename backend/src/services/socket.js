const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");
const livestreamService = require("./livestream.service");

const prisma = new PrismaClient();

function setupSocket(server) {
  const { Server } = require("socket.io");

  const io = new Server(server, {
    cors: {
      origin: function (origin, callback) {
        // Allow all origins for local network testing
        callback(null, true);
      },
      methods: ["GET", "POST"],
      credentials: true,
    },
    maxHttpBufferSize: 1e7, // 10 MB max per message (for video chunks)
  });

  // Track viewers per stream
  const streamViewers = new Map(); // streamKey -> Set of socket IDs

  // Track viewers per course video
  const videoViewers = new Map(); // videoId -> Set of socket IDs

  // Authenticate socket connections via JWT
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      next();
    } catch (err) {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id} (user: ${socket.userId})`);

    // ==========================================
    // TEACHER EVENTS (Broadcasting)
    // ==========================================

    // Teacher starts streaming
    socket.on("stream:start", async (data) => {
      const { streamKey } = data;
      console.log(
        `[Socket] stream:start received from user ${socket.userId}, streamKey: ${streamKey}`,
      );

      // Verify this user owns the stream
      try {
        const stream = await prisma.liveStream.findUnique({
          where: { streamKey },
        });

        if (!stream || stream.teacherId !== socket.userId) {
          console.log(`[Socket] Unauthorized stream:start attempt`);
          socket.emit("stream:error", { message: "Unauthorized" });
          return;
        }

        // Start the FFmpeg pipeline
        console.log(
          `[Socket] Starting FFmpeg pipeline for stream: ${streamKey}`,
        );
        livestreamService.startPipeline(streamKey);

        // Update stream status to LIVE
        await prisma.liveStream.update({
          where: { streamKey },
          data: {
            status: "LIVE",
            startedAt: new Date(),
          },
        });
        console.log(`[Socket] Stream status updated to LIVE in DB`);

        // Join a room for this stream
        socket.join(`stream:${streamKey}`);
        socket.streamKey = streamKey;

        socket.emit("stream:started", {
          streamKey,
          playlistUrl: livestreamService.getPlaylistUrl(streamKey),
        });

        // Notify viewers in the room
        io.to(`stream:${streamKey}`).emit("stream:live", { streamKey });

        console.log(
          `[Socket] Stream started: ${streamKey} by user ${socket.userId}`,
        );
      } catch (err) {
        console.error("[Socket] Error starting stream:", err);
        socket.emit("stream:error", { message: "Failed to start stream" });
      }
    });

    // Teacher sends video chunk data
    let chunkCount = 0;
    socket.on("stream:data", (data) => {
      const { streamKey, chunk } = data;

      if (socket.streamKey !== streamKey) {
        return; // Ignore data from non-owners
      }

      chunkCount++;
      if (chunkCount <= 3 || chunkCount % 20 === 0) {
        console.log(
          `[Socket] stream:data #${chunkCount} for ${streamKey}, chunk type: ${typeof chunk}, size: ${chunk?.byteLength || chunk?.length || "unknown"} bytes`,
        );
      }

      livestreamService.feedData(streamKey, chunk);
    });

    // Teacher stops streaming
    socket.on("stream:stop", async (data) => {
      const { streamKey } = data;

      if (socket.streamKey !== streamKey) {
        return;
      }

      try {
        // Stop the FFmpeg pipeline
        livestreamService.stopPipeline(streamKey);

        // Update stream status
        await prisma.liveStream.update({
          where: { streamKey },
          data: {
            status: "ENDED",
            endedAt: new Date(),
          },
        });

        // Notify viewers
        io.to(`stream:${streamKey}`).emit("stream:ended", { streamKey });

        // Clear viewer tracking
        streamViewers.delete(streamKey);
        socket.streamKey = null;

        console.log(`Stream stopped: ${streamKey}`);
      } catch (err) {
        console.error("Error stopping stream:", err);
      }
    });

    // ==========================================
    // STUDENT EVENTS (Viewing)
    // ==========================================

    // Student joins a stream
    socket.on("stream:join", async (data) => {
      const { streamKey } = data;

      socket.join(`stream:${streamKey}`);
      socket.viewingStream = streamKey;

      // Track viewer
      if (!streamViewers.has(streamKey)) {
        streamViewers.set(streamKey, new Set());
      }
      streamViewers.get(streamKey).add(socket.id);

      const viewerCount = streamViewers.get(streamKey).size;

      // Update viewer count in DB
      try {
        await prisma.liveStream.update({
          where: { streamKey },
          data: { viewerCount },
        });
      } catch (err) {
        // Stream might not exist, ignore
      }

      // Broadcast updated viewer count
      io.to(`stream:${streamKey}`).emit("stream:viewers", { viewerCount });

      console.log(`Viewer joined stream ${streamKey}, total: ${viewerCount}`);
    });

    // Student leaves a stream
    socket.on("stream:leave", async (data) => {
      const { streamKey } = data;
      handleViewerLeave(socket, streamKey);
    });

    // ==========================================
    // VOD VIDEO EVENTS (Viewing Course Videos)
    // ==========================================

    // Student starts watching a specific video
    socket.on("video:join", (data) => {
      const { videoId } = data;
      if (!videoId) return;

      socket.join(`video:${videoId}`);
      socket.viewingVideo = videoId;

      if (!videoViewers.has(videoId)) {
        videoViewers.set(videoId, new Set());
      }
      videoViewers.get(videoId).add(socket.id);

      const viewerCount = videoViewers.get(videoId).size;

      // Broadcast updated viewer count
      io.to(`video:${videoId}`).emit("video:viewers", { viewerCount });
    });

    // Student stops watching a specific video
    socket.on("video:leave", (data) => {
      const { videoId } = data;
      if (!videoId) return;
      handleVideoViewerLeave(socket, videoId);
    });

    // Handle disconnect
    socket.on("disconnect", async () => {
      console.log(`Socket disconnected: ${socket.id}`);

      // If teacher was streaming, stop the stream
      if (socket.streamKey) {
        try {
          livestreamService.stopPipeline(socket.streamKey);
          await prisma.liveStream.update({
            where: { streamKey: socket.streamKey },
            data: {
              status: "ENDED",
              endedAt: new Date(),
            },
          });
          io.to(`stream:${socket.streamKey}`).emit("stream:ended", {
            streamKey: socket.streamKey,
          });
          streamViewers.delete(socket.streamKey);
        } catch (err) {
          console.error("Error handling teacher disconnect:", err);
        }
      }

      // If viewer was watching a stream, update count
      if (socket.viewingStream) {
        handleViewerLeave(socket, socket.viewingStream);
      }

      // If viewer was watching a VOD video, update count
      if (socket.viewingVideo) {
        handleVideoViewerLeave(socket, socket.viewingVideo);
      }
    });

    async function handleViewerLeave(socket, streamKey) {
      const viewers = streamViewers.get(streamKey);
      if (viewers) {
        viewers.delete(socket.id);
        const viewerCount = viewers.size;

        try {
          await prisma.liveStream.update({
            where: { streamKey },
            data: { viewerCount },
          });
        } catch (err) {
          // Ignore errors
        }

        io.to(`stream:${streamKey}`).emit("stream:viewers", { viewerCount });

        if (viewerCount === 0) {
          streamViewers.delete(streamKey);
        }
      }

      socket.leave(`stream:${streamKey}`);
      socket.viewingStream = null;
    }

    function handleVideoViewerLeave(socket, videoId) {
      const viewers = videoViewers.get(videoId);
      if (viewers) {
        viewers.delete(socket.id);
        const viewerCount = viewers.size;
        io.to(`video:${videoId}`).emit("video:viewers", { viewerCount });

        if (viewerCount === 0) {
          videoViewers.delete(videoId);
        }
      }
      socket.leave(`video:${videoId}`);
      socket.viewingVideo = null;
    }
  });

  return io;
}

module.exports = { setupSocket };
