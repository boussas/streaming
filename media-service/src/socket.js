const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const prisma = require("./config/database");

let io;
const activeStreams = new Map(); // socket.id -> { streamKey, teacherId }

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
        return next(new Error("Authentication error"));
      }
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = { ...decoded, id: decoded.userId || decoded.id };
        next();
      } catch (err) {
        next(new Error("Authentication error"));
      }
    });

    io.on("connection", (socket) => {
      console.log(`User connected to Media Service WebSocket: ${socket.user.id}`);

      // Broadcast and WebRTC logic...
      socket.on("join-stream", (streamId) => {
        socket.join(streamId);
      });

      socket.on("stream:start", async ({ streamKey }) => {
        if (!streamKey) return;
        try {
          // Initialize FFmpeg transcoding process
          const streamingService = require('./services/streaming.service');
          streamingService.startStream(streamKey);

          activeStreams.set(socket.id, { streamKey, teacherId: socket.user.id });

          await prisma.liveStream.updateMany({
            where: { streamKey: streamKey, teacherId: socket.user.id },
            data: { status: 'LIVE', startedAt: new Date(), endedAt: null }
          });
          io.to(streamKey).emit("stream:started", { streamKey });
        } catch (err) {
          console.error("Error starting stream:", err);
        }
      });

      socket.on("stream:data", ({ streamKey, chunk }) => {
        if (!streamKey || !chunk) return;
        const streamingService = require('./services/streaming.service');
        streamingService.appendChunk(streamKey, chunk);
      });

      socket.on("stream:stop", async ({ streamKey }) => {
        if (!streamKey) return;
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
        } catch (err) {
          console.error("Error stopping stream:", err);
        }
      });

      // Handle abrupt disconnects (socket closed without stream:stop)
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
    if (!io || !streamId) return 0;
    const room = io.sockets.adapter.rooms.get(streamId);
    return room ? room.size : 0;
  }
};
