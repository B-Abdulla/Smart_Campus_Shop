/* ═══════════════════════════════════════════════════════════
   PAGE: Admin — Audit Log (Timeline View)
   ═══════════════════════════════════════════════════════════ */

Pages.AdminAudit = (() => {
  let currentFilters = { page: 1, limit: 30 };

  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title"><i class="ri-history-line" style="color:var(--color-brand)"></i> Audit Log</h1>
          <p class="page-subtitle">Track every change made across the system</p>
        </div>
      </div>

      <!-- Audit Filters -->
      <div class="audit-filters">
        <select class="form-select" id="auditActionFilter" onchange="Pages.AdminAudit.filter()">
          <option value="">All Actions</option>
          <option value="product_created">Create</option>
          <option value="product_updated">Update</option>
          <option value="product_deleted">Delete</option>
          <option value="stock_changed">Stock Update</option>
          <option value="price_changed">Price Change</option>
          <option value="shop_opened">Shop Opened</option>
          <option value="shop_closed">Shop Closed</option>
          <option value="shop_updated">Shop Updated</option>
          <option value="bulk_update">Bulk Update</option>
        </select>
        <select class="form-select" id="auditEntityFilter" onchange="Pages.AdminAudit.filter()">
          <option value="">All Entities</option>
          <option value="product">Product</option>
          <option value="shop">Shop</option>
        </select>
        <button class="btn btn-ghost btn-sm" onclick="Pages.AdminAudit.clearFilters()"><i class="ri-filter-off-line"></i> Clear</button>
        <span class="admin-count" id="auditCount"></span>
      </div>

      <!-- Timeline -->
      <div class="audit-timeline" id="auditTimeline">
        ${Utils.createSkeleton("list", 6)}
      </div>`;

    await loadAudit();
  }

  async function loadAudit() {
    const wrap = Utils.$("#auditTimeline");
    if (!wrap) return;
    try {
      const res = await Api.getAudit(currentFilters);
      const logs = res.data || [];
      const countEl = Utils.$("#auditCount");
      if (countEl) countEl.textContent = `${logs.length} entries`;

      if (!logs.length) {
        wrap.innerHTML = Components.emptyState(
          "ri-file-search-line",
          "No audit entries",
          "No changes recorded with these filters",
        );
        return;
      }

      // Group by date
      const groups = {};
      logs.forEach((l) => {
        const d = new Date(l.created_at).toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        });
        if (!groups[d]) groups[d] = [];
        groups[d].push(l);
      });

      let html = "";
      for (const [date, items] of Object.entries(groups)) {
        html += `<div class="audit-date-group"><div class="audit-date-label">${date}</div>`;
        html += items
          .map((l) => {
            const iconMap = {
              product_created: "ri-add-circle-line",
              product_updated: "ri-edit-line",
              product_deleted: "ri-delete-bin-line",
              stock_changed: "ri-stack-line",
              price_changed: "ri-money-dollar-circle-line",
              shop_opened: "ri-toggle-line",
              shop_closed: "ri-toggle-line",
              shop_updated: "ri-store-2-line",
              bulk_update: "ri-stack-line",
              user_login: "ri-login-box-line",
              user_signup: "ri-user-add-line",
            };
            const colorMap = {
              product_created: "success",
              product_updated: "info",
              product_deleted: "danger",
              stock_changed: "warning",
              price_changed: "info",
              shop_opened: "success",
              shop_closed: "warning",
              shop_updated: "info",
              bulk_update: "warning",
              user_login: "info",
              user_signup: "success",
            };
            const icon = iconMap[l.action] || "ri-history-line";
            const color = colorMap[l.action] || "info";
            const time = new Date(l.created_at).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            });

            let details = "";
            if (l.changes_summary) {
              try {
                const changes =
                  typeof l.changes_summary === "string"
                    ? JSON.parse(l.changes_summary)
                    : l.changes_summary;
                if (typeof changes === "object") {
                  const entries = Object.entries(changes).slice(0, 4);
                  details = entries
                    .map(([k, v]) => {
                      if (
                        typeof v === "object" &&
                        v !== null &&
                        v.from !== undefined
                      ) {
                        return `<span class="audit-change-item"><strong>${Utils.escapeHtml(k)}:</strong> ${Utils.escapeHtml(String(v.from))} → ${Utils.escapeHtml(String(v.to))}</span>`;
                      }
                      return `<span class="audit-change-item"><strong>${Utils.escapeHtml(k)}:</strong> ${Utils.escapeHtml(String(v))}</span>`;
                    })
                    .join("");
                }
              } catch {}
            }

            return `
          <div class="audit-entry">
            <div class="audit-entry-icon audit-icon-${color}"><i class="${icon}"></i></div>
            <div class="audit-entry-content">
              <div class="audit-entry-header">
                <span class="audit-entry-action badge badge-${color}">${l.action}</span>
                <span class="audit-entry-entity">${l.entity_type} #${l.entity_id}</span>
                <span class="audit-entry-time">${time}</span>
              </div>
              <div class="audit-entry-user"><i class="ri-user-line"></i> ${Utils.escapeHtml(l.user_name || l.full_name || "System")}</div>
              ${details ? `<div class="audit-entry-details">${details}</div>` : ""}
            </div>
          </div>`;
          })
          .join("");
        html += "</div>";
      }

      wrap.innerHTML = html;
    } catch (e) {
      wrap.innerHTML = Components.emptyState(
        "ri-error-warning-line",
        "Error",
        "Could not load audit log",
      );
    }
  }

  function filter() {
    const action = Utils.$("#auditActionFilter")?.value;
    const entity = Utils.$("#auditEntityFilter")?.value;
    currentFilters = { page: 1, limit: 30 };
    if (action) currentFilters.action = action;
    if (entity) currentFilters.entity_type = entity;
    loadAudit();
  }

  function clearFilters() {
    currentFilters = { page: 1, limit: 30 };
    const af = Utils.$("#auditActionFilter");
    const ef = Utils.$("#auditEntityFilter");
    if (af) af.value = "";
    if (ef) ef.value = "";
    loadAudit();
  }

  return { render, filter, clearFilters };
})();
