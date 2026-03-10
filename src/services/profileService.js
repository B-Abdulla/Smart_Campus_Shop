const bcrypt = require("bcryptjs");
const pool = require("../database/connection");

class ProfileService {
  static async getProfile(userId) {
    const [rows] = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.role, u.avatar_url, u.created_at,
              (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) as favorites_count,
              (SELECT COUNT(*) FROM audit_logs a WHERE a.user_id = u.id) as activity_count
       FROM users u WHERE u.id = ?`,
      [userId],
    );
    if (rows.length === 0) {
      throw Object.assign(new Error("User not found"), { statusCode: 404 });
    }
    return rows[0];
  }

  static async updateProfile(userId, data) {
    const allowed = ["full_name", "avatar_url"];
    const fields = [];
    const values = [];

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(data[key]);
      }
    }

    if (fields.length === 0) {
      return this.getProfile(userId);
    }

    values.push(userId);
    await pool.query(
      `UPDATE users SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );

    await pool.query(
      "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values) VALUES (?, 'user_login', 'user', ?, ?)",
      [userId, userId, JSON.stringify({ action: "profile_updated", ...data })],
    );

    return this.getProfile(userId);
  }

  static async changePassword(userId, currentPassword, newPassword) {
    const [rows] = await pool.query(
      "SELECT password_hash FROM users WHERE id = ?",
      [userId],
    );

    if (rows.length === 0) {
      throw Object.assign(new Error("User not found"), { statusCode: 404 });
    }

    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) {
      throw Object.assign(new Error("Current password is incorrect"), {
        statusCode: 400,
      });
    }

    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [
      hash,
      userId,
    ]);

    return { message: "Password updated successfully" };
  }

  static async getActivity(userId, limit = 20) {
    const [rows] = await pool.query(
      `SELECT a.*, u.full_name as user_name
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       WHERE a.user_id = ?
       ORDER BY a.created_at DESC
       LIMIT ?`,
      [userId, limit],
    );
    return rows;
  }
}

module.exports = ProfileService;
