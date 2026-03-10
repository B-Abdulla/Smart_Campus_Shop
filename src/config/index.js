require("dotenv").config();

const env = process.env.NODE_ENV || "development";
const isProduction = env === "production";

// ── Validate required secrets ──
function requireEnv(name) {
  const val = process.env[name];
  if (!val) {
    console.error(`❌ FATAL: Missing required environment variable: ${name}`);
    console.error(`   Copy .env.example to .env and set all required values.`);
    process.exit(1);
  }
  return val;
}

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  env,
  isProduction,
  db: {
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "smart_campus_shop",
    waitForConnections: true,
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT, 10) || 20,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
  },
  jwt: {
    secret: requireEnv("JWT_SECRET"),
    refreshSecret: requireEnv("JWT_REFRESH_SECRET"),
    expiresIn: process.env.JWT_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
    refreshExpiresMs:
      parseInt(process.env.JWT_REFRESH_EXPIRES_MS, 10) ||
      7 * 24 * 60 * 60 * 1000,
  },
  cors: {
    origins: process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(",").map((s) => s.trim())
      : isProduction
        ? []
        : ["http://localhost:3000"],
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 500,
    authWindowMs:
      parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || 20,
  },
  upload: {
    dir: process.env.UPLOAD_DIR || "uploads",
    maxSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 5242880,
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
  },
};

module.exports = config;
