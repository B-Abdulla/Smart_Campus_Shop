const pool = require("../database/connection");

class AuditService {
  static async getAll(filters = {}) {
    let query = `
      SELECT al.*, u.full_name as user_name, u.email as user_email
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (filters.action) {
      query += " AND al.action = ?";
      params.push(filters.action);
    }
    if (filters.entity_type) {
      query += " AND al.entity_type = ?";
      params.push(filters.entity_type);
    }
    if (filters.user_id) {
      query += " AND al.user_id = ?";
      params.push(filters.user_id);
    }

    query += " ORDER BY al.created_at DESC LIMIT ? OFFSET ?";
    const limit = Math.min(parseInt(filters.limit) || 50, 200);
    const offset = Math.max(parseInt(filters.offset) || 0, 0);
    params.push(limit, offset);

    const [logs] = await pool.query(query, params);
    return logs;
  }
}

module.exports = AuditService;
