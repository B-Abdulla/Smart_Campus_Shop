/* ═══════════════════════════════════════════════════════════
   PAGE: Dashboard — Immersive hero, live stats, rich grids
   ═══════════════════════════════════════════════════════════ */

Pages.Dashboard = (() => {
  async function render(container) {
    const user = Api.getUser();
    const greeting = getGreeting();
    const hour = new Date().getHours();
    const emoji = hour < 12 ? "☀️" : hour < 17 ? "🌤️" : "🌙";
    const timeOfDay =
      hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";

    const firstName = ((user && (user.name || user.full_name)) || "User").split(
      " ",
    )[0];
    const dateStr = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const roleLabel =
      user && user.role === "admin" ? "Administrator" : "Student";
    const roleIcon =
      user && user.role === "admin" ? "ri-shield-star-line" : "ri-user-3-line";
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || user?.full_name || 'U')}&background=6366f1&color=fff&bold=true&size=128`;
    const now = new Date();
    const timeStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

    container.innerHTML = `
      <!-- ═══ IMPRESSIVE WELCOME HERO ═══ -->
      <div class="dash-hero-card dash-hero--${timeOfDay}">
        <div class="dash-hero-mesh"></div>
        <div class="dash-hero-particles">
          <span></span><span></span><span></span><span></span><span></span>
          <span></span><span></span><span></span>
        </div>
        <div class="dash-hero-content">
          <div class="dash-hero-top-row">
            <span class="dash-hero-badge"><i class="ri-sparkling-2-fill"></i> Dashboard</span>
            <span class="dash-hero-clock"><i class="ri-time-line"></i> ${timeStr}</span>
          </div>
          <h1 class="dash-hero-title">${greeting}, <span class="dash-hero-name">${Utils.escapeHtml(firstName)}</span> <span class="dash-hero-wave-hand">👋</span></h1>
          <p class="dash-hero-date"><i class="ri-calendar-line"></i> ${dateStr}</p>
          <div class="dash-hero-info-row">
            <span class="dash-hero-info-chip"><i class="${roleIcon}"></i> ${roleLabel}</span>
            <span class="dash-hero-info-chip"><i class="ri-pulse-line"></i> Live</span>
          </div>
          <div class="dash-hero-actions">
            <button class="btn dash-hero-btn-primary" onclick="Router.navigate('/products')"><i class="ri-shopping-bag-3-line"></i> Browse Products</button>
            <button class="btn dash-hero-btn-secondary" onclick="Router.navigate('/shops')"><i class="ri-store-2-line"></i> View Shops</button>
          </div>
        </div>
        <div class="dash-hero-visual">
          <div class="dash-hero-center-icon">
            <img src="${avatarUrl}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;" />
          </div>
          <div class="dash-hero-orbit">
            <div class="dash-hero-planet p1"><i class="ri-store-2-line"></i></div>
            <div class="dash-hero-planet p2"><i class="ri-shopping-bag-3-line"></i></div>
            <div class="dash-hero-planet p3"><i class="ri-heart-3-line"></i></div>
          </div>
        </div>
      </div>

      <!-- ═══ LIVE STATS ═══ -->
      <div class="stats-grid" id="dashStats">${Utils.createSkeleton("stat", 4)}</div>

      <!-- ═══ MAIN GRID ═══ -->
      <div class="dashboard-grid">
        <div class="section-card dash-section-wide" id="dashTrending">
          <div class="section-card-header">
            <div><h3><i class="ri-fire-line" style="color:var(--color-warning)"></i> Trending Now</h3><p class="section-subtitle">Most viewed products across campus</p></div>
            <a href="#/products" class="btn btn-ghost btn-sm">View All <i class="ri-arrow-right-line"></i></a>
          </div>
          <div class="section-card-body">${Utils.createSkeleton("card", 4)}</div>
        </div>

        <div class="section-card" id="dashShops">
          <div class="section-card-header">
            <div><h3><i class="ri-store-2-line" style="color:var(--color-brand)"></i> Shop Status</h3><p class="section-subtitle">Real-time availability</p></div>
          </div>
          <div class="section-card-body">${Utils.createSkeleton("text", 4)}</div>
        </div>

        <div class="section-card" id="dashLowStock">
          <div class="section-card-header">
            <div><h3><i class="ri-alarm-warning-line" style="color:var(--color-danger)"></i> Low Stock Alerts</h3><p class="section-subtitle">Items that need attention</p></div>
          </div>
          <div class="section-card-body"><div class="skeleton skeleton-text long"></div></div>
        </div>

        <div class="section-card dash-section-wide" id="dashRecentActivity">
          <div class="section-card-header">
            <div><h3><i class="ri-time-line" style="color:var(--color-info)"></i> Recent Activity</h3><p class="section-subtitle">Latest changes across the system</p></div>
            ${user && user.role === "admin" ? '<a href="#/admin/audit" class="btn btn-ghost btn-sm">Full Log <i class="ri-arrow-right-line"></i></a>' : ""}
          </div>
          <div class="section-card-body"><div class="skeleton skeleton-text long"></div></div>
        </div>
      </div>`;

    try {
      const res = await Api.getDashboard();
      const d = res.data;
      State.set("dashboardData", d);

      /* Update sidebar nav badges */
      const shopBadge = Utils.$("#nav-badge-shops");
      const favBadge = Utils.$("#nav-badge-favs");
      if (shopBadge) {
        shopBadge.textContent = d.shops?.open_shops || 0;
        shopBadge.classList.toggle("hidden", !d.shops?.open_shops);
      }
      if (favBadge) {
        const fc = State.get("favorites")?.size || 0;
        favBadge.textContent = fc;
        favBadge.classList.toggle("hidden", !fc);
      }

      renderStats(d);
      renderTrending(d.topProducts || []);
      renderShopOverview();
      renderLowStock(d.lowStockItems || []);
      renderActivity(d.recentActivity || []);
    } catch (e) {
      Components.toast("Failed to load dashboard", "error");
    }
  }

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }

  function renderStats(d) {
    const el = Utils.$("#dashStats");
    if (!el) return;
    const shopData = d.shops || {};
    const prodData = d.products || {};
    el.innerHTML = [
      Components.statCard({
        label: "Total Shops",
        value: shopData.total_shops || 0,
        icon: "ri-store-2-line",
        color: "primary",
        sub: `${shopData.open_shops || 0} open now`,
      }),
      Components.statCard({
        label: "Total Products",
        value: prodData.total_products || 0,
        icon: "ri-shopping-bag-3-line",
        color: "success",
        sub: `${prodData.in_stock || 0} in stock`,
      }),
      Components.statCard({
        label: "Low Stock",
        value: prodData.low_stock || 0,
        icon: "ri-error-warning-line",
        color: "warning",
        sub: "Need restocking",
      }),
      Components.statCard({
        label: "Out of Stock",
        value: prodData.out_of_stock || 0,
        icon: "ri-close-circle-line",
        color: "danger",
        sub: "Unavailable",
      }),
    ].join("");
  }

  function renderTrending(items) {
    const el = Utils.$("#dashTrending .section-card-body");
    if (!el) return;
    if (!items.length) {
      el.innerHTML = Components.emptyState(
        "ri-fire-line",
        "No trending items",
        "Product stats will appear once viewed",
      );
      return;
    }
    el.innerHTML = `<div class="dash-trending-grid">${items
      .map(
        (p, i) => `
      <div class="dash-trending-item" onclick="Pages.Products.showDetail(${p.id})">
        <div class="dash-trending-rank">#${i + 1}</div>
        <div class="dash-trending-img" style="background-image:url('${p.image_url || ""}');background-size:cover;background-position:center"></div>
        <div class="dash-trending-info">
          <span class="dash-trending-name">${Utils.escapeHtml(p.name)}</span>
          <span class="dash-trending-shop">${Utils.escapeHtml(p.shop_name || "")}</span>
          <div class="dash-trending-bottom">
            <span class="dash-trending-price">${Utils.formatPrice(p.price)}</span>
            <span class="dash-trending-views"><i class="ri-eye-line"></i> ${p.view_count || 0}</span>
          </div>
        </div>
      </div>
    `,
      )
      .join("")}</div>`;
  }

  async function renderShopOverview() {
    const el = Utils.$("#dashShops .section-card-body");
    if (!el) return;
    try {
      let shops = State.get("shops");
      if (!shops || !shops.length) {
        const res = await Api.getShops();
        shops = res.data;
        State.set("shops", shops);
      }
      if (!shops.length) {
        el.innerHTML = Components.emptyState(
          "ri-store-2-line",
          "No shops",
          "No shops available",
        );
        return;
      }
      el.innerHTML = `<div class="dash-shop-list">${shops
        .map(
          (s) => `
        <div class="dash-shop-row" onclick="Router.navigate('/shops/${s.id}')">
          <div class="dash-shop-avatar" style="background-image:url('${Utils.imageUrl(s.image_url, s.name, 300)}');background-size:cover"></div>
          <div class="dash-shop-info">
            <span class="dash-shop-name">${Utils.escapeHtml(s.name)}</span>
            <span class="dash-shop-meta">${s.total_products || 0} products · ${s.in_stock_count || 0} in stock</span>
          </div>
          <span class="shop-status-dot-mini ${s.is_open ? "open" : "closed"}" title="${s.is_open ? "Open" : "Closed"}"></span>
        </div>
      `,
        )
        .join("")}</div>`;
    } catch {}
  }

  function renderLowStock(items) {
    const el = Utils.$("#dashLowStock .section-card-body");
    if (!el) return;
    if (!items.length) {
      el.innerHTML = Components.emptyState(
        "ri-check-double-line",
        "All stocked up!",
        "No low-stock items right now",
      );
      return;
    }
    el.innerHTML = `<div class="low-stock-list">${items
      .map(
        (p) => `
      <div class="low-stock-item" onclick="Pages.Products.showDetail(${p.id})">
        <div class="low-stock-info">
          <span class="low-stock-name">${Utils.escapeHtml(p.name)}</span>
          <span class="low-stock-meta">${Utils.escapeHtml(p.shop_name || "")}</span>
        </div>
        <span class="low-stock-count ${p.stock === 0 ? "danger" : "warning"}">${p.stock} left</span>
        ${Utils.statusBadge(p.stock <= 0 ? "out_of_stock" : "low_stock")}
      </div>
    `,
      )
      .join("")}</div>`;
  }

  function renderActivity(items) {
    const el = Utils.$("#dashRecentActivity .section-card-body");
    if (!el) return;
    if (!items.length) {
      el.innerHTML = Components.emptyState(
        "ri-history-line",
        "No activity yet",
        "Recent events will appear here",
      );
      return;
    }
    el.innerHTML = `<div class="audit-timeline">${items
      .slice(0, 10)
      .map((a, i) => {
        const [icon, cls] = Utils.auditIcon(a.action);
        const actionLabel = a.action.replace(/_/g, " ");
        const actionColor = a.action.includes("created")
          ? "success"
          : a.action.includes("deleted")
            ? "danger"
            : a.action.includes("price")
              ? "warning"
              : a.action.includes("opened")
                ? "success"
                : a.action.includes("closed")
                  ? "danger"
                  : "info";
        const userName = a.user_name || "System";
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(userName)}&background=6366f1&color=fff&size=80&bold=true`;
        return `<div class="timeline-item" style="animation-delay:${i * 60}ms">
        <div class="timeline-avatar-wrap">
          <img src="${avatarUrl}" class="timeline-avatar" alt="${Utils.escapeHtml(userName)}" />
          <div class="timeline-icon-mini ${cls}"><i class="${icon}"></i></div>
        </div>
        <div class="timeline-content">
          <div class="timeline-header">
            <span class="timeline-username">${Utils.escapeHtml(userName)}</span>
            <span class="timeline-action-badge badge-${actionColor}">${Utils.escapeHtml(actionLabel)}</span>
          </div>
          <p class="timeline-text">on <strong>${Utils.escapeHtml(a.entity_type)}</strong></p>
          <time class="timeline-time"><i class="ri-time-line"></i> ${Utils.timeAgo(a.created_at)}</time>
        </div>
      </div>`;
      })
      .join("")}</div>`;
  }

  return { render };
})();
