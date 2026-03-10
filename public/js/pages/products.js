/* ═══════════════════════════════════════════════════════════
   PAGE: Products — browse, detail panel, favorites toggle
   ═══════════════════════════════════════════════════════════ */

Pages.Products = (() => {
  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div><h1 class="page-title">Products</h1><p class="page-subtitle">Browse all campus products</p></div>
      </div>
      <div class="filter-bar" id="productFilters"></div>
      <div class="product-grid" id="productGrid">${Utils.createSkeleton("card", 12)}</div>
      <div id="productPagination"></div>`;

    await buildFilters();
    await loadProducts();
  }

  /* ─── Filters ───────────────────────────────────────── */
  async function buildFilters() {
    const bar = Utils.$("#productFilters");
    if (!bar) return;
    let shops = State.get("shops");
    if (!shops.length) {
      try {
        const r = await Api.getShops();
        shops = r.data;
        State.set("shops", shops);
      } catch {}
    }
    const f = State.get("filters");
    bar.innerHTML = `
      <select class="form-select" onchange="Pages.Products.setFilter('shop_id', this.value)">
        <option value="">All Shops</option>
        ${shops.map((s) => `<option value="${s.id}" ${f.shop_id == s.id ? "selected" : ""}>${Utils.escapeHtml(s.name)}</option>`).join("")}
      </select>
      <select class="form-select" onchange="Pages.Products.setFilter('availability_status', this.value)">
        <option value="">All Status</option>
        <option value="in_stock" ${f.availability_status === "in_stock" ? "selected" : ""}>In Stock</option>
        <option value="low_stock" ${f.availability_status === "low_stock" ? "selected" : ""}>Low Stock</option>
        <option value="out_of_stock" ${f.availability_status === "out_of_stock" ? "selected" : ""}>Out of Stock</option>
      </select>
      <select class="form-select" onchange="Pages.Products.setFilter('sort', this.value)">
        <option value="name_asc" ${f.sort === "name_asc" ? "selected" : ""}>Name A-Z</option>
        <option value="name_desc" ${f.sort === "name_desc" ? "selected" : ""}>Name Z-A</option>
        <option value="price_asc" ${f.sort === "price_asc" ? "selected" : ""}>Price Low</option>
        <option value="price_desc" ${f.sort === "price_desc" ? "selected" : ""}>Price High</option>
        <option value="newest" ${f.sort === "newest" ? "selected" : ""}>Newest</option>
      </select>
      <button class="btn btn-ghost btn-sm" onclick="Pages.Products.resetFilters()"><i class="ri-filter-off-line"></i> Reset</button>`;
  }

  async function loadProducts() {
    const grid = Utils.$("#productGrid");
    if (!grid) return;
    grid.innerHTML = Utils.createSkeleton("card", 12);
    try {
      const f = State.get("filters");
      const params = {};
      if (f.shop_id) params.shop_id = f.shop_id;
      if (f.category_id) params.category_id = f.category_id;
      if (f.availability_status)
        params.availability_status = f.availability_status;
      if (f.sort) params.sort = f.sort;
      params.page = f.page;
      params.limit = f.limit;

      const res = await Api.getProducts(params);
      const products = res.data || [];
      State.set("products", products);

      /* check favorites */
      if (Api.isLoggedIn && products.length) {
        try {
          const favRes = await Api.checkFavorites(products.map((p) => p.id));
          const favMap = favRes.data || {};
          const favSet = new Set(State.get("favorites"));
          Object.keys(favMap).forEach((id) => favSet.add(parseInt(id)));
          State.set("favorites", favSet);
        } catch {}
      }

      if (!products.length) {
        grid.innerHTML = Components.emptyState(
          "ri-shopping-bag-3-line",
          "No products found",
          "Try adjusting your filters",
        );
        Utils.$("#productPagination").innerHTML = "";
        return;
      }
      grid.innerHTML = products.map((p) => Components.productCard(p)).join("");

      /* pagination */
      const pg = Utils.$("#productPagination");
      if (pg && res.pagination) {
        pg.innerHTML = Components.pagination(
          res.pagination.page,
          res.pagination.totalPages,
          "Pages.Products.goPage",
        );
      }
    } catch (e) {
      grid.innerHTML = Components.emptyState(
        "ri-error-warning-line",
        "Error",
        "Could not load products",
      );
    }
  }

  function setFilter(key, value) {
    State.setFilter(key, value);
    loadProducts();
  }

  function resetFilters() {
    State.resetFilters();
    buildFilters();
    loadProducts();
  }

  function goPage(page) {
    State.setFilter("page", page);
    loadProducts();
    var cc = Utils.$(".content-canvas");
    if (cc) cc.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ─── Detail Panel ──────────────────────────────────── */
  async function showDetail(id) {
    Components.openPanel(
      "Product Details",
      '<div class="skeleton skeleton-card" style="height:300px"></div>',
    );
    try {
      const res = await Api.getProduct(id);
      const p = res.data;
      State.set("currentProduct", p);
      const isFav = State.get("favorites").has(p.id);
      let priceHistoryHtml = "";
      try {
        const phRes = await Api.priceHistory(p.id);
        const ph = phRes.data || [];
        if (ph.length > 0) {
          priceHistoryHtml = `
            <div class="product-detail-section">
              <h4>Price History</h4>
              <div class="price-history-list">
                ${ph.map((h) => `<div class="price-history-item"><span>${Utils.formatPrice(h.old_price)} → ${Utils.formatPrice(h.new_price)}</span><time>${Utils.formatDate(h.changed_at || h.created_at)}</time></div>`).join("")}
              </div>
            </div>`;
        }
      } catch {}

      Utils.$("#slide-panel-content").innerHTML = `
        <div class="product-detail">
          <div class="product-detail-image">
            <img src="${p.image_url || ""}" alt="${Utils.escapeHtml(p.name)}" onerror="this.src='https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80'">
          </div>
          <div class="product-detail-header">
            <span class="product-card-category">${Utils.escapeHtml(p.category_name || "")}</span>
            <h2>${Utils.escapeHtml(p.name)}</h2>
            <div class="product-detail-price-row">
              <span class="product-detail-price">${Utils.formatPrice(p.price)}</span>
              ${p.previous_price && parseFloat(p.previous_price) > parseFloat(p.price) ? `<span class="product-card-old-price">${Utils.formatPrice(p.previous_price)}</span>` : ""}
            </div>
          </div>
          ${p.description ? `<p class="product-detail-desc">${Utils.escapeHtml(p.description)}</p>` : ""}
          ${Utils.stockIndicator(p.availability_status, p.stock)}
          <div class="product-detail-meta">
            <div class="meta-card"><i class="ri-store-2-line"></i><span>${Utils.escapeHtml(p.shop_name || "")}</span></div>
            <div class="meta-card"><i class="ri-eye-line"></i><span>${p.view_count || 0} views</span></div>
            ${p.freshness ? `<div class="meta-card"><i class="ri-leaf-line"></i><span>${p.freshness}</span></div>` : ""}
            <div class="meta-card"><i class="ri-time-line"></i><span>Updated ${Utils.timeAgo(p.updated_at)}</span></div>
          </div>
          ${Api.isLoggedIn ? `<button class="btn ${isFav ? "btn-secondary" : "btn-primary"} btn-block" onclick="Pages.Products.toggleFav(${p.id})" id="detailFavBtn"><i class="${isFav ? "ri-heart-fill" : "ri-heart-line"}"></i> ${isFav ? "Remove from Favorites" : "Add to Favorites"}</button>` : ""}
          ${priceHistoryHtml}
        </div>`;
    } catch (e) {
      Utils.$("#slide-panel-content").innerHTML = Components.emptyState(
        "ri-error-warning-line",
        "Not found",
        "Product could not be loaded",
      );
    }
  }

  /* ─── Favorite Toggle ───────────────────────────────── */
  async function toggleFav(productId, btnEl) {
    if (!Api.isLoggedIn) {
      Components.toast("Please log in to favorite items", "warning");
      return;
    }
    try {
      const res = await Api.toggleFavorite(productId);
      State.toggleFavorite(productId);
      const isFav = State.get("favorites").has(productId);

      /* Update card button if provided */
      if (btnEl) {
        btnEl.classList.toggle("active", isFav);
        btnEl.innerHTML = `<i class="${isFav ? "ri-heart-fill" : "ri-heart-line"}"></i>`;
      }

      /* Update detail panel button */
      const detailBtn = Utils.$("#detailFavBtn");
      if (detailBtn) {
        detailBtn.className = `btn ${isFav ? "btn-secondary" : "btn-primary"} btn-block`;
        detailBtn.innerHTML = `<i class="${isFav ? "ri-heart-fill" : "ri-heart-line"}"></i> ${isFav ? "Remove from Favorites" : "Add to Favorites"}`;
      }

      Components.toast(
        isFav ? "Added to favorites" : "Removed from favorites",
        "success",
      );
    } catch (e) {
      Components.toast("Failed to update favorite", "error");
    }
  }

  return {
    render,
    showDetail,
    toggleFav,
    setFilter,
    resetFilters,
    goPage,
    loadProducts,
  };
})();
