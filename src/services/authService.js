const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const { OAuth2Client } = require("google-auth-library");
const pool = require("../database/connection");
const config = require("../config");

const googleClient = new OAuth2Client(config.google.clientId);

class AuthService {
  /* ── Google OAuth ── */
  static async googleAuth(credential) {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: config.google.clientId,
    });
    const payload = ticket.getPayload();
    const { email, name, picture, sub: googleId } = payload;

    // Check if user exists
    const [rows] = await pool.query(
      "SELECT id, email, full_name, role, shop_id, avatar_url FROM users WHERE email = ?",
      [email],
    );

    let user;
    if (rows.length > 0) {
      user = rows[0];
      // Update avatar if missing
      if (!user.avatar_url && picture) {
        await pool.query("UPDATE users SET avatar_url = ? WHERE id = ?", [
          picture,
          user.id,
        ]);
        user.avatar_url = picture;
      }
    } else {
      // Create new user — no password needed for Google users
      const randomHash = await bcrypt.hash(uuidv4(), 12);
      const [result] = await pool.query(
        "INSERT INTO users (email, password_hash, full_name, role, avatar_url) VALUES (?, ?, ?, 'student', ?)",
        [email, randomHash, name || email, picture || null],
      );
      user = {
        id: result.insertId,
        email,
        full_name: name || email,
        role: "student",
        shop_id: null,
        avatar_url: picture || null,
      };
    }

    const accessToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        shop_id: user.shop_id || null,
        name: user.full_name,
        type: "access",
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn },
    );
    const refreshToken = jwt.sign(
      { id: user.id, tokenId: uuidv4(), type: "refresh" },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn },
    );

    const expiresAt = new Date(Date.now() + config.jwt.refreshExpiresMs);
    await pool.query(
      "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
      [user.id, refreshToken, expiresAt],
    );

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?)",
      [user.id, "user_login", "user", user.id],
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        name: user.full_name,
        role: user.role,
        shop_id: user.shop_id || null,
        avatar: user.avatar_url,
      },
      accessToken,
      refreshToken,
    };
  }

  static async signup(fullName, email, password) {
    // Check if email already exists
    const [existing] = await pool.query(
      "SELECT id FROM users WHERE email = ?",
      [email],
    );
    if (existing.length > 0) {
      throw Object.assign(
        new Error("An account with this email already exists"),
        {
          statusCode: 409,
        },
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      "INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, 'student')",
      [email, passwordHash, fullName],
    );

    const userId = result.insertId;

    const accessToken = jwt.sign(
      {
        id: userId,
        email,
        role: "student",
        shop_id: null,
        name: fullName,
        type: "access",
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn },
    );

    const refreshToken = jwt.sign(
      { id: userId, tokenId: uuidv4(), type: "refresh" },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn },
    );

    const expiresAt = new Date(Date.now() + config.jwt.refreshExpiresMs);
    await pool.query(
      "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
      [userId, refreshToken, expiresAt],
    );

    // Audit log
    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?)",
      [userId, "user_login", "user", userId],
    );

    return {
      user: {
        id: userId,
        email,
        full_name: fullName,
        name: fullName,
        role: "student",
        shop_id: null,
        avatar: null,
      },
      accessToken,
      refreshToken,
    };
  }

  static async login(email, password) {
    const [rows] = await pool.query(
      "SELECT id, email, password_hash, full_name, role, shop_id, avatar_url FROM users WHERE email = ?",
      [email],
    );

    if (rows.length === 0) {
      throw Object.assign(new Error("Invalid email or password"), {
        statusCode: 401,
      });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw Object.assign(new Error("Invalid email or password"), {
        statusCode: 401,
      });
    }

    const accessToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        shop_id: user.shop_id || null,
        name: user.full_name,
        type: "access",
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn },
    );

    const refreshToken = jwt.sign(
      { id: user.id, tokenId: uuidv4(), type: "refresh" },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpiresIn },
    );

    // Store refresh token
    const expiresAt = new Date(Date.now() + config.jwt.refreshExpiresMs);
    await pool.query(
      "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
      [user.id, refreshToken, expiresAt],
    );

    // Audit log
    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id) VALUES (?, ?, ?, ?)",
      [user.id, "user_login", "user", user.id],
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        name: user.full_name,
        role: user.role,
        shop_id: user.shop_id || null,
        avatar: user.avatar_url,
      },
      accessToken,
      refreshToken,
    };
  }

  static async refresh(refreshToken) {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret);

      const [rows] = await pool.query(
        "SELECT rt.*, u.email, u.full_name, u.role, u.shop_id, u.avatar_url FROM refresh_tokens rt JOIN users u ON rt.user_id = u.id WHERE rt.token = ? AND rt.expires_at > NOW()",
        [refreshToken],
      );

      if (rows.length === 0) {
        throw Object.assign(new Error("Invalid refresh token"), {
          statusCode: 401,
        });
      }

      const user = rows[0];

      // Delete old refresh token
      await pool.query("DELETE FROM refresh_tokens WHERE token = ?", [
        refreshToken,
      ]);

      // Generate new tokens
      const newAccessToken = jwt.sign(
        {
          id: user.user_id,
          email: user.email,
          role: user.role,
          shop_id: user.shop_id || null,
          name: user.full_name,
          type: "access",
        },
        config.jwt.secret,
        { expiresIn: config.jwt.expiresIn },
      );

      const newRefreshToken = jwt.sign(
        { id: user.user_id, tokenId: uuidv4(), type: "refresh" },
        config.jwt.refreshSecret,
        { expiresIn: config.jwt.refreshExpiresIn },
      );

      const expiresAt = new Date(Date.now() + config.jwt.refreshExpiresMs);
      await pool.query(
        "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
        [user.user_id, newRefreshToken, expiresAt],
      );

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (err) {
      if (err.statusCode) throw err;
      throw Object.assign(new Error("Invalid refresh token"), {
        statusCode: 401,
      });
    }
  }

  static async logout(userId, refreshToken) {
    if (refreshToken) {
      await pool.query(
        "DELETE FROM refresh_tokens WHERE token = ? AND user_id = ?",
        [refreshToken, userId],
      );
    } else {
      await pool.query("DELETE FROM refresh_tokens WHERE user_id = ?", [
        userId,
      ]);
    }
  }

  static async getProfile(userId) {
    const [rows] = await pool.query(
      "SELECT id, email, full_name, role, shop_id, avatar_url, created_at FROM users WHERE id = ?",
      [userId],
    );
    if (rows.length === 0) {
      throw Object.assign(new Error("User not found"), { statusCode: 404 });
    }
    return rows[0];
  }
}

module.exports = AuthService;
