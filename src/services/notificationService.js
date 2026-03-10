const pool = require("../database/connection");

class NotificationService {
  static async getAll(userId, filters = {}) {
    let query = `SELECT * FROM notifications WHERE (user_id = ? OR is_global = 1)`;
    const params = [userId];

    if (filters.unread) {
      query += " AND is_read = 0";
    }
    if (filters.type) {
      query += " AND type = ?";
      params.push(filters.type);
    }

    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
    const limit = Math.min(parseInt(filters.limit) || 50, 200);
    const offset = Math.max(parseInt(filters.offset) || 0, 0);
    params.push(limit, offset);

    const [notifications] = await pool.query(query, params);

    const [countResult] = await pool.query(
      "SELECT COUNT(*) as unread FROM notifications WHERE (user_id = ? OR is_global = 1) AND is_read = 0",
      [userId],
    );

    return { notifications, unread: countResult[0].unread };
  }

  static async markRead(id, userId) {
    await pool.query(
      "UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id = ? OR is_global = 1)",
      [id, userId],
    );
  }

  static async markAllRead(userId) {
    await pool.query(
      "UPDATE notifications SET is_read = 1 WHERE (user_id = ? OR is_global = 1) AND is_read = 0",
      [userId],
    );
  }
}

module.exports = NotificationService;
