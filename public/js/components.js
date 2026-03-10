/* ═══════════════════════════════════════════════════════════
   COMPONENTS — Reusable UI pieces
   ═══════════════════════════════════════════════════════════ */

const Components = (() => {
  /* ─── Toast notifications ────────────────────────────── */
  function toast(message, type = "info", duration = 4000) {
    const container = Utils.$("#toast-container");
    if (!container) return;
    const icons = {
      success: "ri-check-line",
      error: "ri-close-circle-line",
      warning: "ri-error-warning-line",
      info: "ri-information-line",
    };
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.innerHTML = `<i class="${icons[type] || icons.info}"></i><span>${Utils.escapeHtml(message)}</span>`;
    container.appendChild(el);

    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      el.addEventListener("transitionend", () => el.remove());
    }, duration);
  }

  /* ─── Stat card ──────────────────────────────────────── */
  function statCard({ label, value, icon, color = "primary", sub }) {
    const colors = {
      primary: "var(--color-brand)",
      success: "var(--color-success)",
      warning: "var(--color-warning)",
      danger: "var(--color-danger)",
    };
    const c = colors[color] || colors.primary;
    return `
      <div class="stat-card" style="--stat-color:${c}">
        <div class="stat-icon"><i class="${icon}"></i></div>
        <div class="stat-body">
          <span class="stat-label">${Utils.escapeHtml(label)}</span>
          <span class="stat-value">${value}</span>
          ${sub ? `<span class="stat-sub">${sub}</span>` : ""}
        </div>
      </div>`;
  }

  /* ─── Shop card ──────────────────────────────────────── */
  function shopCard(shop) {
    const user = Api.getUser();
    const isAdmin = user && user.role === "admin";
    const img = Utils.imageUrl(shop.image_url, shop.name, 600);
    const totalProducts = shop.total_products || 0;
    const inStock = shop.in_stock_count || 0;
    const lowStock = shop.low_stock_count || 0;
    return `
      <div class="shop-card" onclick="Router.navigate('/shops/${shop.id}')">
        <div class="shop-card-hero">
          <img src="${img}" alt="${Utils.escapeHtml(shop.name || "Shop")}" loading="lazy" />
          <span class="shop-status-badge ${shop.is_open ? "open" : "closed"}">
            <span class="shop-status-dot"></span>
            ${shop.is_open ? "Open" : "Closed"}
          </span>
          <div class="shop-card-overlay">
            <span class="shop-card-overlay-text">View Store →</span>
          </div>
        </div>
        <div class="shop-card-body">
          <h3 class="shop-card-name">${Utils.escapeHtml(shop.name)}</h3>
          <p class="shop-card-desc">${Utils.escapeHtml(shop.description || "")}</p>
          <div class="shop-card-stats">
            <span class="shop-card-stat"><i class="ri-shopping-bag-3-line"></i> ${totalProducts} items</span>
            <span class="shop-card-stat success"><i class="ri-checkbox-circle-line"></i> ${inStock} in stock</span>
            ${lowStock > 0 ? `<span class="shop-card-stat warning"><i class="ri-error-warning-line"></i> ${lowStock} low</span>` : ""}
          </div>
          <div class="shop-card-footer">
            <span class="shop-card-meta"><i class="ri-map-pin-line"></i> ${Utils.escapeHtml(shop.location || "Campus")}</span>
            ${isAdmin ? `<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();Pages.Shops.toggleShopStatus(${shop.id})" title="Toggle status"><i class="ri-toggle-line"></i></button>` : ""}
          </div>
        </div>
      </div>`;
  }

  /* ─── Product card ───────────────────────────────────── */
  function productCard(product) {
    const isFav = State.get("favorites").has(product.id);
    const priceChange =
      product.previous_price &&
      parseFloat(product.previous_price) !== parseFloat(product.price);
    const priceDown =
      priceChange &&
      parseFloat(product.price) < parseFloat(product.previous_price);
    return `
      <div class="product-card" onclick="Pages.Products.showDetail(${product.id})">
        <div class="product-card-image">
          <img src="${product.image_url || ""}" alt="${Utils.escapeHtml(product.name)}" loading="lazy" onerror="this.style.display='none'" />
          <div class="product-card-badges">
            ${product.is_featured ? '<span class="product-badge featured">★ Featured</span>' : ""}
            ${product.is_trending ? '<span class="product-badge trending">🔥 Trending</span>' : ""}
          </div>
          ${Api.isLoggedIn ? `<button class="product-fav-btn ${isFav ? "active" : ""}" onclick="event.stopPropagation();Pages.Products.toggleFav(${product.id}, this)" title="Favorite"><i class="${isFav ? "ri-heart-fill" : "ri-heart-line"}"></i></button>` : ""}
        </div>
        <div class="product-card-body">
          <span class="product-card-category">${Utils.escapeHtml(product.category_name || "")}</span>
          <h4 class="product-card-name">${Utils.escapeHtml(product.name)}</h4>
          <div class="product-card-price-row">
            <span class="product-card-price ${priceDown ? "price-drop" : ""}">${Utils.formatPrice(product.price)}</span>
            ${priceChange ? `<span class="product-card-old-price">${Utils.formatPrice(product.previous_price)}</span>` : ""}
          </div>
          <div class="product-card-bottom">
            ${Utils.statusBadge(product.availability_status)}
            <span class="product-card-shop"><i class="ri-store-2-line"></i> ${Utils.escapeHtml(product.shop_name || "")}</span>
          </div>
        </div>
      </div>`;
  }

  /* ─── Notification item ──────────────────────────────── */
  function notificationItem(n) {
    return `
      <div class="notification-item ${n.is_read ? "" : "unread"}" onclick="Components.readNotification(${n.id})">
        <div class="notification-icon"><i class="${Utils.notificationIcon(n.type)}"></i></div>
        <div class="notification-body">
          <p class="notification-text">${Utils.escapeHtml(n.message)}</p>
          <time class="notification-time">${Utils.timeAgo(n.created_at)}</time>
        </div>
      </div>`;
  }

  async function readNotification(id) {
    try {
      await Api.markRead(id);
      State.update("notifications", (ns) =>
        ns.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      );
      State.set("unreadCount", Math.max(0, State.get("unreadCount") - 1));
    } catch {}
  }

  /* ─── Slide Panel ────────────────────────────────────── */
  function openPanel(title, html) {
    const panel = Utils.$("#slide-panel");
    const overlay = Utils.$("#slide-panel-overlay");
    Utils.$("#slide-panel-title").textContent = title;
    Utils.$("#slide-panel-content").innerHTML = html;
    panel.classList.remove("hidden");
    overlay.classList.remove("hidden");
    requestAnimationFrame(() => {
      panel.classList.add("open");
      overlay.classList.add("visible");
    });
  }

  function closePanel() {
    const panel = Utils.$("#slide-panel");
    const overlay = Utils.$("#slide-panel-overlay");
    panel.classList.remove("open");
    overlay.classList.remove("visible");
    setTimeout(() => {
      panel.classList.add("hidden");
      overlay.classList.add("hidden");
    }, 300);
  }

  /* ─── Empty state ────────────────────────────────────── */
  function emptyState(icon, title, desc) {
    return `
      <div class="empty-state">
        <i class="${icon}"></i>
        <h3>${Utils.escapeHtml(title)}</h3>
        <p>${Utils.escapeHtml(desc)}</p>
      </div>`;
  }

  /* ─── Pagination ─────────────────────────────────────── */
  function pagination(current, total, fnName) {
    if (total <= 1) return "";
    let html = '<div class="pagination">';
    html += `<button class="pagination-btn" ${current <= 1 ? "disabled" : ""} onclick="${fnName}(${current - 1})"><i class="ri-arrow-left-s-line"></i></button>`;
    for (let i = 1; i <= total; i++) {
      if (total > 7 && i > 2 && i < total - 1 && Math.abs(i - current) > 1) {
        if (i === 3 || i === total - 2)
          html += '<span class="pagination-ellipsis">…</span>';
        continue;
      }
      html += `<button class="pagination-btn ${i === current ? "active" : ""}" onclick="${fnName}(${i})">${i}</button>`;
    }
    html += `<button class="pagination-btn" ${current >= total ? "disabled" : ""} onclick="${fnName}(${current + 1})"><i class="ri-arrow-right-s-line"></i></button>`;
    html += "</div>";
    return html;
  }

  /* ─── Search result ──────────────────────────────────── */
  function searchResult(p) {
    return `
      <div class="search-result-item" onclick="Pages.Products.showDetail(${p.id})">
        <img class="search-result-img" src="${p.image_url || ""}" onerror="this.style.display='none'" alt="">
        <div class="search-result-info">
          <span class="search-result-name">${Utils.escapeHtml(p.name)}</span>
          <span class="search-result-meta">${Utils.escapeHtml(p.shop_name || "")} · ${Utils.formatPrice(p.price)}</span>
        </div>
      </div>`;
  }

  return {
    toast,
    statCard,
    shopCard,
    productCard,
    notificationItem,
    readNotification,
    openPanel,
    closePanel,
    emptyState,
    pagination,
    searchResult,
  };
})();
