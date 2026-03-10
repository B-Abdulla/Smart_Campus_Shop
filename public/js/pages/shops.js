/* ═══════════════════════════════════════════════════════════
   PAGE: Shops
   ═══════════════════════════════════════════════════════════ */

Pages.Shops = (() => {
  /* ─── Shop list ─────────────────────────────────────── */
  let allShops = [];
  let currentFilter = "all";
  let searchQuery = "";

  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div><h1 class="page-title">Shops</h1><p class="page-subtitle">Browse campus retail locations</p></div>
      </div>

      <!-- Shop Stats Banner -->
      <div class="shops-stats-banner" id="shopsStatsBanner">
        <div class="shops-stat-pill"><i class="ri-store-2-line"></i> <span id="totalShopsCount">—</span> Shops</div>
        <div class="shops-stat-pill open"><i class="ri-checkbox-circle-line"></i> <span id="openShopsCount">—</span> Open</div>
        <div class="shops-stat-pill closed"><i class="ri-close-circle-line"></i> <span id="closedShopsCount">—</span> Closed</div>
      </div>

      <!-- Search & Filters -->
      <div class="shops-toolbar">
        <div class="shops-search-wrap">
          <i class="ri-search-line"></i>
          <input type="text" id="shopSearchInput" class="shops-search-input" placeholder="Search shops by name or location..." />
        </div>
        <div class="shops-filters">
          <button class="filter-chip active" onclick="Pages.Shops.setFilter('all', this)">All</button>
          <button class="filter-chip" onclick="Pages.Shops.setFilter('open', this)"><span class="shop-status-dot"></span> Open</button>
          <button class="filter-chip" onclick="Pages.Shops.setFilter('closed', this)"><span class="shop-status-dot closed-dot"></span> Closed</button>
        </div>
      </div>

      <div class="shop-grid" id="shopGrid">${Utils.createSkeleton("shop", 4)}</div>`;

    const searchInput = Utils.$("#shopSearchInput");
    if (searchInput) {
      searchInput.addEventListener(
        "input",
        Utils.debounce((e) => {
          searchQuery = e.target.value.trim().toLowerCase();
          applyFilters();
        }, 250),
      );
    }

    try {
      const res = await Api.getShops();
      allShops = res.data;
      State.set("shops", allShops);
      updateShopStats(allShops);
      renderGrid(allShops);
    } catch (e) {
      Components.toast("Failed to load shops", "error");
    }
  }

  function updateShopStats(shops) {
    const total = Utils.$("#totalShopsCount");
    const open = Utils.$("#openShopsCount");
    const closed = Utils.$("#closedShopsCount");
    if (total) total.textContent = shops.length;
    if (open) open.textContent = shops.filter((s) => s.is_open).length;
    if (closed) closed.textContent = shops.filter((s) => !s.is_open).length;
  }

  function setFilter(filter, btn) {
    currentFilter = filter;
    Utils.$$(".shops-filters .filter-chip").forEach((c) =>
      c.classList.remove("active"),
    );
    if (btn) btn.classList.add("active");
    applyFilters();
  }

  function applyFilters() {
    let filtered = allShops;
    if (currentFilter === "open") filtered = filtered.filter((s) => s.is_open);
    if (currentFilter === "closed")
      filtered = filtered.filter((s) => !s.is_open);
    if (searchQuery)
      filtered = filtered.filter(
        (s) =>
          (s.name || "").toLowerCase().includes(searchQuery) ||
          (s.location || "").toLowerCase().includes(searchQuery) ||
          (s.description || "").toLowerCase().includes(searchQuery),
      );
    renderGrid(filtered);
  }

  function renderGrid(shops) {
    const grid = Utils.$("#shopGrid");
    if (!grid) return;
    if (!shops.length) {
      grid.innerHTML = Components.emptyState(
        "ri-store-2-line",
        "No shops found",
        currentFilter !== "all" || searchQuery
          ? "Try adjusting your filters"
          : "No shops available",
      );
      return;
    }
    grid.innerHTML = shops.map((s) => Components.shopCard(s)).join("");
  }

  /* ─── Storefront (single shop) ──────────────────────── */
  async function renderStorefront(container, shopId) {
    container.innerHTML = `<div style="padding:2rem">${Utils.createSkeleton("card", 6)}</div>`;
    Socket.joinShop(shopId);

    try {
      const [shopRes, catRes] = await Promise.all([
        Api.getShop(shopId),
        Api.getShopCategories(shopId),
      ]);
      const shop = shopRes.data;
      State.set("currentShop", shop);
      const categories = catRes.data || [];

      container.innerHTML = `
        <div class="storefront-hero" style="background-image:url('${Utils.imageUrl(shop.image_url, shop.name, 900)}')">
          <div class="storefront-hero-overlay">
            <button class="btn btn-ghost" onclick="Router.navigate('/shops')" style="color:#fff"><i class="ri-arrow-left-line"></i> Back</button>
            <h1 class="storefront-name">${Utils.escapeHtml(shop.name)}</h1>
            <p class="storefront-desc">${Utils.escapeHtml(shop.description || "")}</p>
            <div class="storefront-meta-row">
              <span class="shop-status-badge ${shop.is_open ? "open" : "closed"}">
                <span class="shop-status-dot"></span>${shop.is_open ? "Open Now" : "Closed"}
              </span>
              ${shop.opening_time || shop.closing_time ? `<span class="storefront-hours"><i class="ri-time-line"></i> ${(shop.opening_time || "").slice(0, 5)} – ${(shop.closing_time || "").slice(0, 5)}</span>` : ""}
              <span class="visitor-badge" id="sf-visitors"><span class="live-dot"></span> <span id="sf-visitor-count">0</span> viewing</span>
            </div>
            <div class="storefront-quick-stats">
              <span><i class="ri-shopping-bag-3-line"></i> ${shop.total_products || 0} Products</span>
              <span class="text-success"><i class="ri-checkbox-circle-line"></i> ${shop.in_stock_count || 0} In Stock</span>
              ${shop.low_stock_count ? `<span class="text-warning"><i class="ri-error-warning-line"></i> ${shop.low_stock_count} Low</span>` : ""}
            </div>
          </div>
        </div>
        ${
          categories.length
            ? `<div class="storefront-categories" id="sfCategories">
          <button class="filter-chip active" data-cat="" onclick="Pages.Shops.filterCat(this, ${shop.id})">All</button>
          ${categories.map((c) => `<button class="filter-chip" data-cat="${c.id}" onclick="Pages.Shops.filterCat(this, ${shop.id})">${Utils.escapeHtml(c.name)} <span class="filter-chip-count">${c.product_count || ""}</span></button>`).join("")}
        </div>`
            : ""
        }
        <div class="product-grid" id="sfProducts">${Utils.createSkeleton("card", 8)}</div>`;

      loadShopProducts(shop.id);
    } catch (e) {
      container.innerHTML = Components.emptyState(
        "ri-error-warning-line",
        "Shop not found",
        "The shop could not be loaded",
      );
    }
  }

  async function loadShopProducts(shopId, categoryId) {
    const grid = Utils.$("#sfProducts");
    if (!grid) return;
    grid.innerHTML = Utils.createSkeleton("card", 6);
    try {
      const params = { shop_id: shopId, limit: 50 };
      if (categoryId) params.category_id = categoryId;
      const res = await Api.getProducts(params);
      const products = res.data || [];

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
          "No products",
          "This category is empty",
        );
        return;
      }
      grid.innerHTML = products.map((p) => Components.productCard(p)).join("");
    } catch (e) {
      grid.innerHTML = Components.emptyState(
        "ri-error-warning-line",
        "Error",
        "Could not load products",
      );
    }
  }

  function filterCat(btn, shopId) {
    Utils.$$("#sfCategories .filter-chip").forEach((c) =>
      c.classList.remove("active"),
    );
    btn.classList.add("active");
    loadShopProducts(shopId, btn.dataset.cat || undefined);
  }

  async function toggleShopStatus(id) {
    try {
      await Api.toggleShop(id);
      Components.toast("Shop status updated", "success");
      /* Re-fetch shops to refresh cards */
      const res = await Api.getShops();
      State.set("shops", res.data);
      const grid = Utils.$("#shopGrid");
      if (grid) renderGrid(res.data);
    } catch (e) {
      Components.toast("Failed to toggle shop", "error");
    }
  }

  return { render, renderStorefront, filterCat, toggleShopStatus, setFilter };
})();
