const pool = require("../database/connection");

class ExportService {
  static escapeCsv(val) {
    if (val === null || val === undefined) return "";
    const str = String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  static toCsv(rows, columns) {
    const header = columns.map((c) => c.label).join(",");
    const body = rows
      .map((row) => columns.map((c) => this.escapeCsv(row[c.key])).join(","))
      .join("\n");
    return header + "\n" + body;
  }

  static async exportProducts(filters = {}) {
    let query = `
      SELECT p.id, p.name, p.price, p.previous_price, p.stock,
             p.low_stock_threshold, p.availability_status, p.freshness,
             p.is_featured, p.is_trending, p.view_count,
             s.name as shop_name, c.name as category_name,
             p.created_at, p.updated_at
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (filters.shop_id) {
      query += " AND p.shop_id = ?";
      params.push(filters.shop_id);
    }

    query += " ORDER BY s.name ASC, p.name ASC";
    const [rows] = await pool.query(query, params);

    const columns = [
      { key: "id", label: "ID" },
      { key: "name", label: "Product Name" },
      { key: "shop_name", label: "Shop" },
      { key: "category_name", label: "Category" },
      { key: "price", label: "Price (₹)" },
      { key: "previous_price", label: "Previous Price (₹)" },
      { key: "stock", label: "Stock" },
      { key: "low_stock_threshold", label: "Low Stock Threshold" },
      { key: "availability_status", label: "Status" },
      { key: "freshness", label: "Freshness" },
      { key: "is_featured", label: "Featured" },
      { key: "is_trending", label: "Trending" },
      { key: "view_count", label: "Views" },
      { key: "created_at", label: "Created" },
      { key: "updated_at", label: "Updated" },
    ];

    return this.toCsv(rows, columns);
  }

  static async exportAuditLogs(filters = {}) {
    let query = `
      SELECT a.id, a.action, a.entity_type, a.entity_id,
             u.full_name as user_name, u.email as user_email,
             a.old_values, a.new_values, a.created_at
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (filters.action) {
      query += " AND a.action = ?";
      params.push(filters.action);
    }
    if (filters.days) {
      query += " AND a.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)";
      params.push(parseInt(filters.days));
    }

    query += " ORDER BY a.created_at DESC LIMIT 1000";
    const [rows] = await pool.query(query, params);

    const columns = [
      { key: "id", label: "ID" },
      { key: "action", label: "Action" },
      { key: "entity_type", label: "Entity Type" },
      { key: "entity_id", label: "Entity ID" },
      { key: "user_name", label: "User" },
      { key: "user_email", label: "Email" },
      { key: "old_values", label: "Old Values" },
      { key: "new_values", label: "New Values" },
      { key: "created_at", label: "Timestamp" },
    ];

    return this.toCsv(rows, columns);
  }

  static async exportShops() {
    const [rows] = await pool.query(`
      SELECT s.id, s.name, s.is_open, s.opening_time, s.closing_time,
             s.auto_status, s.description,
             (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as total_products,
             (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'in_stock') as in_stock,
             (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'out_of_stock') as out_of_stock,
             s.created_at
      FROM shops s ORDER BY s.name ASC
    `);

    const columns = [
      { key: "id", label: "ID" },
      { key: "name", label: "Shop Name" },
      { key: "is_open", label: "Status (1=Open)" },
      { key: "opening_time", label: "Opening Time" },
      { key: "closing_time", label: "Closing Time" },
      { key: "auto_status", label: "Auto-Status" },
      { key: "total_products", label: "Total Products" },
      { key: "in_stock", label: "In Stock" },
      { key: "out_of_stock", label: "Out of Stock" },
      { key: "description", label: "Description" },
      { key: "created_at", label: "Created" },
    ];

    return this.toCsv(rows, columns);
  }
}

module.exports = ExportService;
