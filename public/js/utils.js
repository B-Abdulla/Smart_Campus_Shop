/* ═══════════════════════════════════════════════════════════
   UTILS — Tiny helpers used across every page
   ═══════════════════════════════════════════════════════════ */

const Utils = (() => {
  /* ─── DOM shortcuts ──────────────────────────────────── */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ─── Formatting ─────────────────────────────────────── */
  function formatPrice(v) {
    const n = parseFloat(v);
    if (isNaN(n)) return "₹0";
    return "₹" + n.toFixed(0);
  }

  function escapeHtml(str) {
    if (!str) return "";
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return String(str).replace(/[&<>"']/g, (c) => map[c]);
  }

  function slugify(str) {
    return String(str)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  }

  /* ─── Time helpers ───────────────────────────────────── */
  function timeAgo(date) {
    if (!date) return "";
    const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
    if (seconds < 60) return "just now";
    const intervals = [
      [31536000, "year"],
      [2592000, "month"],
      [86400, "day"],
      [3600, "hour"],
      [60, "minute"],
    ];
    for (const [secs, label] of intervals) {
      const n = Math.floor(seconds / secs);
      if (n >= 1) return `${n} ${label}${n > 1 ? "s" : ""} ago`;
    }
    return "just now";
  }

  function formatDate(date) {
    if (!date) return "";
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  /* ─── Debounce ───────────────────────────────────────── */
  function debounce(fn, ms = 300) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  /* ─── Skeleton loaders ───────────────────────────────── */
  function createSkeleton(type = "card", count = 3) {
    const templates = {
      card: '<div class="skeleton skeleton-card"></div>',
      stat: '<div class="skeleton skeleton-stat"></div>',
      shop: '<div class="skeleton skeleton-card" style="height:200px"></div>',
      text: '<div class="skeleton skeleton-text"></div>',
    };
    const tpl = templates[type] || templates.card;
    return Array(count).fill(tpl).join("");
  }

  /* ─── Status badges ──────────────────────────────────── */
  function statusBadge(status) {
    const map = {
      in_stock: ["In Stock", "success"],
      low_stock: ["Low Stock", "warning"],
      out_of_stock: ["Out of Stock", "danger"],
    };
    const [label, cls] = map[status] || [status, "neutral"];
    return `<span class="badge badge-${cls}">${label}</span>`;
  }

  function stockIndicator(status, stock) {
    const pct = status === "in_stock" ? 80 : status === "low_stock" ? 30 : 0;
    const color =
      status === "in_stock"
        ? "var(--color-success)"
        : status === "low_stock"
          ? "var(--color-warning)"
          : "var(--color-danger)";
    return `
      <div class="stock-indicator">
        <div class="stock-bar">
          <div class="stock-fill" style="width:${pct}%;background:${color}"></div>
        </div>
        <span class="stock-label">${stock} in stock · ${statusBadge(status)}</span>
      </div>`;
  }

  /* ─── Audit icon map ─────────────────────────────────── */
  function auditIcon(action) {
    const map = {
      product_created: ["ri-add-circle-line", "timeline-icon-success"],
      product_updated: ["ri-edit-line", "timeline-icon-info"],
      product_deleted: ["ri-delete-bin-line", "timeline-icon-danger"],
      price_changed: ["ri-money-dollar-circle-line", "timeline-icon-warning"],
      stock_changed: ["ri-stack-line", "timeline-icon-warning"],
      shop_opened: ["ri-store-2-line", "timeline-icon-success"],
      shop_closed: ["ri-door-closed-line", "timeline-icon-danger"],
      user_login: ["ri-user-line", "timeline-icon-info"],
    };
    return map[action] || ["ri-information-line", "timeline-icon-info"];
  }

  /* ─── Notification icon map ──────────────────────────── */
  function notificationIcon(type) {
    const map = {
      price_drop: "ri-arrow-down-line",
      price_increase: "ri-arrow-up-line",
      back_in_stock: "ri-checkbox-circle-line",
      low_stock: "ri-error-warning-line",
      out_of_stock: "ri-close-circle-line",
      new_product: "ri-add-circle-line",
      shop_opened: "ri-store-2-line",
      shop_closed: "ri-door-closed-line",
    };
    return map[type] || "ri-notification-3-line";
  }

  /* ─── Image helpers ────────────────────────────────── */
  function imageUrl(url, name = "Shop", size = 480) {
    if (url) return url;
    const safeName = encodeURIComponent(name || "Shop");
    return `https://ui-avatars.com/api/?name=${safeName}&background=6366f1&color=fff&size=${size}&bold=true`;
  }

  return {
    $,
    $$,
    formatPrice,
    escapeHtml,
    slugify,
    timeAgo,
    formatDate,
    debounce,
    createSkeleton,
    statusBadge,
    stockIndicator,
    auditIcon,
    notificationIcon,
    imageUrl,
  };
})();

/* ─── Global Pages namespace ───────────────────────────── */
const Pages = {};
