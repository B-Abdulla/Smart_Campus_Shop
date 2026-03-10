const jwt = require("jsonwebtoken");
const config = require("../config");

function initializeSocket(io) {
  // Track live visitor counts per shop
  const shopVisitors = {};

  // Authentication middleware for sockets
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwt.secret);
        if (!decoded.type || decoded.type === "access") {
          socket.user = decoded;
        }
      } catch {
        // Allow unauthenticated connections for public data
      }
    }
    next();
  });

  io.on("connection", (socket) => {
    console.log(
      `🔌 Socket connected: ${socket.id}${socket.user ? ` (user:${socket.user.id})` : " (anonymous)"}`,
    );

    // Join user-specific room
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      if (socket.user.role === "admin") {
        socket.join("admins");
      }
    }

    // Join shop room for targeted updates + track visitors
    socket.on("shop:join", (shopId) => {
      const id = parseInt(shopId);
      if (isNaN(id) || id < 1) return;
      socket.join(`shop:${id}`);
      if (!shopVisitors[id]) shopVisitors[id] = new Set();
      shopVisitors[id].add(socket.id);
      // Broadcast updated visitor count to shop room
      io.to(`shop:${id}`).emit("shop:visitors", {
        shopId: id,
        count: shopVisitors[id].size,
      });
    });

    socket.on("shop:leave", (shopId) => {
      const id = parseInt(shopId);
      if (isNaN(id) || id < 1) return;
      socket.leave(`shop:${id}`);
      if (shopVisitors[id]) {
        shopVisitors[id].delete(socket.id);
        io.to(`shop:${id}`).emit("shop:visitors", {
          shopId: id,
          count: shopVisitors[id].size,
        });
        if (shopVisitors[id].size === 0) delete shopVisitors[id];
      }
    });

    // Request live counts for all shops
    socket.on("shop:getVisitors", () => {
      const counts = {};
      for (const [id, visitors] of Object.entries(shopVisitors)) {
        counts[id] = visitors.size;
      }
      socket.emit("shop:allVisitors", counts);
    });

    // Get total online user count
    socket.on("stats:online", () => {
      socket.emit("stats:onlineCount", io.engine.clientsCount);
    });

    socket.on("disconnect", () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
      // Clean up visitor tracking
      for (const [shopId, visitors] of Object.entries(shopVisitors)) {
        if (visitors.has(socket.id)) {
          visitors.delete(socket.id);
          io.to(`shop:${shopId}`).emit("shop:visitors", {
            shopId: parseInt(shopId),
            count: visitors.size,
          });
          if (visitors.size === 0) delete shopVisitors[shopId];
        }
      }
    });
  });

  return io;
}

module.exports = { initializeSocket };
