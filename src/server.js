const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const path = require("path");

const config = require("./config");
const pool = require("./database/connection");
const { errorHandler, notFound } = require("./middleware/errorHandler");
const { initializeSocket } = require("./realtime/socketEngine");

// Routes
const authRoutes = require("./routes/auth");
const shopRoutes = require("./routes/shops");
const productRoutes = require("./routes/products");
const favoriteRoutes = require("./routes/favorites");
const notificationRoutes = require("./routes/notifications");
const adminRoutes = require("./routes/admin");
const chatbotRoutes = require("./routes/chatbot");
const profileRoutes = require("./routes/profile");
const compareRoutes = require("./routes/compare");
const categoryRoutes = require("./routes/categories");
const exportRoutes = require("./routes/export");

const app = express();
const server = http.createServer(app);

// ── Socket.io with CORS ──
const io = new Server(server, {
  cors: {
    origin: config.cors.origins.length > 0 ? config.cors.origins : true,
    methods: ["GET", "POST", "PATCH", "DELETE"],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Initialize Socket.io
initializeSocket(io);
app.set("io", io);

// ── Security middleware ──
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://accounts.google.com",
          "https://cdn.jsdelivr.net",
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://fonts.googleapis.com",
          "https://cdn.jsdelivr.net",
        ],
        fontSrc: [
          "'self'",
          "https://fonts.gstatic.com",
          "https://cdn.jsdelivr.net",
        ],
        imgSrc: [
          "'self'",
          "data:",
          "https://images.unsplash.com",
          "https://ui-avatars.com",
          "blob:",
        ],
        connectSrc: ["'self'", "wss:", "ws:"],
        frameSrc: ["https://accounts.google.com"],
        scriptSrcAttr: ["'unsafe-inline'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
  }),
);

// ── CORS ──
app.use(
  cors({
    origin: config.cors.origins.length > 0 ? config.cors.origins : true,
    credentials: true,
  }),
);

// ── Compression ──
app.use(compression());

// ── Logging ──
if (config.env !== "test") {
  app.use(morgan(config.isProduction ? "combined" : "dev"));
}

// ── Global rate limiter ──
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later" },
});
app.use("/api/", apiLimiter);

// ── Strict rate limiter for auth endpoints ──
const authLimiter = rateLimit({
  windowMs: config.rateLimit.authWindowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many authentication attempts, please try again later",
  },
  keyGenerator: (req) => req.ip,
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/signup", authLimiter);
app.use("/api/auth/refresh", authLimiter);
app.use("/api/auth/google", authLimiter);

// ── Body parsing ──
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// ── Static files with caching ──
const staticOptions = config.isProduction ? { maxAge: "1d", etag: true } : {};
app.use(express.static(path.join(__dirname, "..", "public"), staticOptions));
app.use(
  "/uploads",
  express.static(path.join(__dirname, "..", "uploads"), staticOptions),
);

// ── API routes ──
app.use("/api/auth", authRoutes);
app.use("/api/shops", shopRoutes);
app.use("/api/products", productRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/chat", chatbotRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/compare", compareRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/export", exportRoutes);

// ── Health check ──
app.get("/api/health", async (req, res) => {
  let dbStatus = "ok";
  try {
    const conn = await pool.getConnection();
    conn.release();
  } catch {
    dbStatus = "error";
  }
  res.json({
    status: dbStatus === "ok" ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    environment: config.env,
    database: dbStatus,
  });
});

// ── SPA fallback (must be before notFound for non-API GET requests) ──
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

// ── Error handling ──
app.use(notFound);
app.use(errorHandler);

// ── Start server ──
server.listen(config.port, () => {
  console.log("");
  console.log("╔══════════════════════════════════════════════════════════╗");
  console.log("║       Smart Campus Shop Monitoring System               ║");
  console.log("╠══════════════════════════════════════════════════════════╣");
  console.log(
    `║  🌐 Server:    http://localhost:${config.port}                   ║`,
  );
  console.log(`║  📡 Socket.io: Connected                                ║`);
  console.log(`║  🔧 Mode:      ${config.env.padEnd(40)}║`);
  console.log("╚══════════════════════════════════════════════════════════╝");
  console.log("");
});

// ── Graceful shutdown ──
function gracefulShutdown(signal) {
  console.log(`\n⚠️  ${signal} received. Shutting down gracefully...`);

  server.close(async () => {
    console.log("   ✓ HTTP server closed");
    io.close(() => {
      console.log("   ✓ Socket.io closed");
    });
    try {
      await pool.end();
      console.log("   ✓ Database pool closed");
    } catch (err) {
      console.error("   ✗ Error closing DB pool:", err.message);
    }
    console.log("   Goodbye! 👋\n");
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error("   ✗ Forced shutdown after timeout");
    process.exit(1);
  }, 10000);
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// ── Unhandled rejections ──
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection:", reason);
});

module.exports = { app, server, io };
