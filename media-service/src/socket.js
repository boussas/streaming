const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const prisma = require("./config/database");

let io;
const activeStreams = new Map(); // socket.id -> { streamKey, teacherId }

const getViewerCount = (streamKey) => {
  if (!io || !streamKey) return 0;
  const room = io.sockets.adapter.rooms.get(streamKey);
  if (!room) return 0;

  let count = 0;
  for (const socketId of room) {
    const session = activeStreams.get(socketId);
    // Count any socket that isn't the active broadcaster for THIS stream
    if (!session || session.streamKey !== streamKey) {
      count++;
    }
  }

  return count;
};

const getVideoViewerCount = (videoId) => {
  if (!io || !videoId) return 0;
  const roomName = `video_${videoId}`;
  const room = io.sockets.adapter.rooms.get(roomName);
  const count = room ? room.size : 0;
  return count;
};

module.exports = {
  init: (server) => {
    io = new Server(server, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      },
    });

    // We'll rewrite the monolithic socket.js into something decoupled
    io.use((socket, next) => {
      const token = socket.handshake.auth.token;
      if (!token) {
        socket.user = { id: `anon_${Math.random().toString(36).substring(2, 9)}`, role: 'GUEST' };
        return next();
      }
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = { ...decoded, id: decoded.userId || decoded.id };
        next();
      } catch (err) {
        socket.user = { id: `anon_${Math.random().toString(36).substring(2, 9)}`, role: 'GUEST' };
        next();
      }
    });

    const broadcastViewerCount = (streamKey) => {
      const count = getViewerCount(streamKey);
      io.to(streamKey).emit("stream:viewers", { viewerCount: count });
    };

    const broadcastVideoViewerCount = (videoId) => {
      const count = getVideoViewerCount(videoId);
      io.to(`video_${videoId}`).emit("video:viewers", { viewerCount: count });
    };

    io.on("connection", (socket) => {

      socket.onAny((eventName, ...args) => {
        // Socket event received
      });

      // Handle viewer joining a stream
      socket.on("stream:join", ({ streamKey }) => {
        if (!streamKey) return;
        socket.join(streamKey);
        broadcastViewerCount(streamKey);
      });

      // Handle viewer leaving a stream
      socket.on("stream:leave", ({ streamKey }) => {
        if (!streamKey) return;
        socket.leave(streamKey);
        broadcastViewerCount(streamKey);
      });

      // Handle viewer joining a video
      socket.on("video:join", ({ videoId }) => {
        if (!videoId) return;
        const roomName = `video_${videoId}`;
        socket.join(roomName);
        const count = getVideoViewerCount(videoId);
        broadcastVideoViewerCount(videoId);
      });

      // Handle viewer leaving a video
      socket.on("video:leave", ({ videoId }) => {
        if (!videoId) return;
        const roomName = `video_${videoId}`;
        socket.leave(roomName);
        const count = getVideoViewerCount(videoId);
        broadcastVideoViewerCount(videoId);
      });

      socket.on("stream:start", async ({ streamKey }, callback) => {
        if (!streamKey) {
          if (callback) callback({ success: false, error: 'Missing streamKey' });
          return;
        }
        try {
          // Initialize FFmpeg transcoding process
          const streamingService = require('./services/streaming.service');
          streamingService.startStream(streamKey);

          activeStreams.set(socket.id, { streamKey, teacherId: socket.user.id });
          socket.join(streamKey); // Teacher also joins the room

          await prisma.liveStream.updateMany({
            where: { streamKey: streamKey, teacherId: socket.user.id },
            data: { status: 'LIVE', startedAt: new Date(), endedAt: null }
          });
          io.to(streamKey).emit("stream:started", { streamKey });
          broadcastViewerCount(streamKey);
          
          if (callback) callback({ success: true });
        } catch (err) {
          console.error("Error starting stream:", err);
          if (callback) callback({ success: false, error: err.message });
        }
      });

      socket.on("stream:data", ({ streamKey, chunk }, callback) => {
        if (!streamKey || !chunk) {
          if (callback) callback({ success: false, error: 'Missing streamKey or chunk' });
          return;
        }
        try {
          const streamingService = require('./services/streaming.service');
          streamingService.appendChunk(streamKey, chunk);
          if (callback) callback({ success: true });
        } catch (err) {
          console.error("Error appending chunk:", err);
          if (callback) callback({ success: false, error: err.message });
        }
      });

      socket.on("stream:stop", async ({ streamKey }, callback) => {
        if (!streamKey) {
          if (callback) callback({ success: false, error: 'Missing streamKey' });
          return;
        }
        try {
          // Terminate FFmpeg gracefully
          const streamingService = require('./services/streaming.service');
          streamingService.stopStream(streamKey);

          activeStreams.delete(socket.id);

          await prisma.liveStream.updateMany({
            where: { streamKey: streamKey, teacherId: socket.user.id },
            data: { status: 'ENDED', endedAt: new Date() }
          });
          io.to(streamKey).emit("stream:ended", { streamKey });
          
          if (callback) callback({ success: true });
        } catch (err) {
          console.error("Error stopping stream:", err);
          if (callback) callback({ success: false, error: err.message });
        }
      });

      // Handle abrupt disconnects (socket closed without stream:stop)
      socket.on("disconnecting", () => {
        // Broadcast viewer count update before the socket actually leaves the rooms
        for (const room of socket.rooms) {
          if (room !== socket.id) {
            if (room.startsWith("video_")) {
              const videoId = room.replace("video_", "");
              setTimeout(() => broadcastVideoViewerCount(videoId), 0);
            } else {
              // We assume other rooms are streamKeys
              // We need to wait a tick or manually subtract 1
              setTimeout(() => broadcastViewerCount(room), 0);
            }
          }
        }
      });

      socket.on("disconnect", async () => {
        const session = activeStreams.get(socket.id);
        if (session) {
          console.log(`Teacher ${socket.user.id} disconnected abruptly. Ending stream ${session.streamKey}`);
          const { streamKey, teacherId } = session;
          activeStreams.delete(socket.id);

          try {
            const streamingService = require('./services/streaming.service');
            streamingService.stopStream(streamKey);

            await prisma.liveStream.updateMany({
              where: { streamKey: streamKey, teacherId: teacherId },
              data: { status: 'ENDED', endedAt: new Date() }
            });
            io.to(streamKey).emit("stream:ended", { streamKey });
          } catch (err) {
            console.error("Error in abrupt disconnect cleanup:", err);
          }
        }
        console.log(`User disconnected from Media Service: ${socket.user.id}`);
      });
    });

    return io;
  },
  getIO: () => {
    if (!io) {
      throw new Error("Socket.io not initialized!");
    }
    return io;
  },
  getViewerCount: (streamId) => {
    return getViewerCount(streamId);
  }
};
