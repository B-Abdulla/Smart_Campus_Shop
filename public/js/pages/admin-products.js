/* ═══════════════════════════════════════════════════════════
   PAGE: Admin — Product Management (Full CRUD)
   ═══════════════════════════════════════════════════════════ */

Pages.AdminProducts = (() => {
  let allProducts = [];
  let searchTerm = "";
  let statusFilter = "";
  let allShops = [];
  let currentUserShopId = null;

  function toNumber(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function getCurrentUser() {
    return State.get("user") || Api.getUser() || null;
  }

  function renderShopSections() {
    const sectionEl = Utils.$("#adminShopSections");
    if (!sectionEl) return;

    if (!allShops.length) {
      sectionEl.innerHTML = "";
      return;
    }

    // Count products by shop from currently loaded products
    const shopProductCounts = {};
    allShops.forEach((s) => {
      shopProductCounts[Number(s.id)] = { total: 0, inStock: 0, lowStock: 0 };
    });
    allProducts.forEach((p) => {
      const sid = Number(p.shop_id);
      if (shopProductCounts[sid]) {
        shopProductCounts[sid].total++;
        if (p.availability_status === "in_stock")
          shopProductCounts[sid].inStock++;
        if (p.availability_status === "low_stock")
          shopProductCounts[sid].lowStock++;
      }
    });

    sectionEl.innerHTML = `
      <div style="margin-bottom:2.5rem;">
        <h3 style="margin:0 0 1.5rem 0;font-size:1.15rem;font-weight:700;color:var(--color-text-primary);"><i class="ri-store-3-line" style="color:var(--color-brand);margin-right:8px;"></i>Shop Management Sections</h3>
        <div class="admin-shop-grid">
          ${allShops
            .map((shop) => {
              const isMine =
                currentUserShopId &&
                Number(shop.id) === Number(currentUserShopId);
              const counts = shopProductCounts[Number(shop.id)] || {
                total: 0,
                inStock: 0,
                lowStock: 0,
              };
              const cardStyle = isMine
                ? "border:3px solid var(--color-brand);box-shadow:0 8px 24px rgba(99,102,241,0.2);"
                : "opacity:0.5;pointer-events:none;";
              return `
                <div class="admin-shop-card" style="${cardStyle}">
                  <div class="admin-shop-card-img" style="background-image:url('${Utils.imageUrl(shop.image_url, shop.name, 600)}');position:relative;">
                    <span class="shop-status-badge ${shop.is_open ? "open" : "closed"}" style="position:absolute;top:12px;right:12px;">
                      <span class="shop-status-dot"></span>${shop.is_open ? "Open" : "Closed"}
                    </span>
                    ${isMine ? '<div style="position:absolute;top:12px;left:12px;background:var(--color-brand);color:white;padding:8px 14px;border-radius:8px;font-weight:700;font-size:0.9rem;box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;gap:6px;"><i class="ri-check-circle-fill"></i> Your Shop</div>' : '<div style="position:absolute;top:12px;left:12px;background:rgba(0,0,0,0.65);color:rgba(255,255,255,0.8);padding:6px 12px;border-radius:6px;font-size:0.85rem;display:flex;align-items:center;gap:4px;"><i class="ri-lock-line"></i> Locked</div>'}
                  </div>
                  <div class="admin-shop-card-body">
                    <h3 style="margin:0 0 8px 0;">${Utils.escapeHtml(shop.name)}</h3>
                    <p class="text-muted" style="margin:0 0 12px 0;font-size:0.9rem;">${Utils.escapeHtml((shop.description || "").substring(0, 90))}${shop.description && shop.description.length > 90 ? "..." : ""}</p>
                    <div class="admin-shop-stats">
                      <span><i class="ri-shopping-bag-3-line"></i> ${counts.total} products</span>
                      <span class="text-success"><i class="ri-checkbox-circle-line"></i> ${counts.inStock} in stock</span>
                      <span class="text-warning"><i class="ri-alert-line"></i> ${counts.lowStock} low</span>
                    </div>
                  </div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>`;
  }

  async function render(container) {
    const user = getCurrentUser();
    currentUserShopId = toNumber(user?.shop_id);

    try {
      const shops = State.get("shops") || [];
      if (shops.length) {
        allShops = shops;
      } else {
        const sRes = await Api.getShops();
        allShops = sRes.data || [];
        State.set("shops", allShops);
      }
    } catch {
      allShops = [];
    }

    const myShop = allShops.find(
      (s) => Number(s.id) === Number(currentUserShopId),
    );

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title"><i class="ri-settings-4-line" style="color:var(--color-brand)"></i> Manage Products${myShop ? " — " + Utils.escapeHtml(myShop.name) : ""}</h1>
          <p class="page-subtitle">${myShop ? "Manage your shop's inventory and product catalog" : "Manage product inventory"}</p>
        </div>
        <div class="page-header-actions">
          <button class="btn btn-primary" onclick="Pages.AdminProducts.openCreate()"><i class="ri-add-line"></i> Add Product</button>
        </div>
      </div>

      <div id="adminShopSections"></div>

      <!-- Admin Toolbar -->
      <div class="admin-toolbar">
        <div class="admin-search">
          <i class="ri-search-line"></i>
          <input type="text" id="adminSearch" placeholder="Search products..." oninput="Pages.AdminProducts.onSearch(this.value)">
        </div>
        <div class="admin-filters">
          <select class="form-select" onchange="Pages.AdminProducts.onStatusFilter(this.value)">
            <option value="">All Status</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
        <span class="admin-count" id="adminCount"></span>
      </div>

      <!-- Product Table -->
      <div class="admin-table-wrap">
        <table class="data-table" id="adminProductTable">
          <thead>
            <tr>
              <th>Product</th>
              <th>Shop</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Views</th>
              <th style="text-align:right">Actions</th>
            </tr>
          </thead>
          <tbody id="adminProductBody">
            <tr><td colspan="8" style="text-align:center;padding:2rem"><div class="skeleton skeleton-text long"></div></td></tr>
          </tbody>
        </table>
      </div>`;

    // Load products first, then render shop sections with counts
    await loadAdminProducts();
    // renderShopSections() is called inside loadAdminProducts() after products are loaded
  }

  async function loadAdminProducts() {
    const tbody = Utils.$("#adminProductBody");
    if (!tbody) return;
    try {
      const params = { limit: 200 };
      if (currentUserShopId) params.shop_id = currentUserShopId;
      const res = await Api.getProducts(params);
      const products = res.data || [];
      const uniqueProducts = Array.from(
        new Map(products.map((p) => [Number(p.id), p])).values(),
      );
      allProducts = currentUserShopId
        ? uniqueProducts.filter(
            (p) => Number(p.shop_id) === Number(currentUserShopId),
          )
        : uniqueProducts;
      renderTable();
      renderShopSections(); // Render sections after products are loaded and filtered
    } catch (e) {
      Components.toast("Failed to load products", "error");
    }
  }

  function renderTable() {
    const tbody = Utils.$("#adminProductBody");
    if (!tbody) return;

    let filtered = allProducts;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(s) ||
          (p.shop_name || "").toLowerCase().includes(s) ||
          (p.category_name || "").toLowerCase().includes(s),
      );
    }
    if (statusFilter) {
      filtered = filtered.filter((p) => p.availability_status === statusFilter);
    }

    const countEl = Utils.$("#adminCount");
    if (countEl)
      countEl.textContent = `${filtered.length} of ${allProducts.length} products`;

    if (!filtered.length) {
      tbody.innerHTML =
        '<tr><td colspan="8" style="text-align:center;padding:2rem;color:var(--color-text-tertiary)">No products found</td></tr>';
      return;
    }
    tbody.innerHTML = filtered
      .map((p) => {
        const priceHtml =
          p.previous_price &&
          parseFloat(p.previous_price) !== parseFloat(p.price)
            ? '<br><span class="product-card-old-price">' +
              Utils.formatPrice(p.previous_price) +
              "</span>"
            : "";
        return `
      <tr>
        <td>
          <div class="admin-product-cell">
            <img src="${p.image_url || ""}" class="admin-product-thumb" onerror="this.style.display='none'" alt="">
            <div>
              <strong>${Utils.escapeHtml(p.name)}</strong>
              ${p.is_featured ? '<span class="badge badge-info" style="margin-left:4px">Featured</span>' : ""}
              ${p.is_trending ? '<span class="badge badge-warning" style="margin-left:4px">Trending</span>' : ""}
            </div>
          </div>
        </td>
        <td>${Utils.escapeHtml(p.shop_name || "")}</td>
        <td><span class="text-muted">${Utils.escapeHtml(p.category_name || "—")}</span></td>
        <td>
          <strong>${Utils.formatPrice(p.price)}</strong>
          ${priceHtml}
        </td>
        <td>
          <div class="admin-stock-cell">
            <input type="number" class="admin-stock-input" value="${p.stock}" min="0" 
              onchange="Pages.AdminProducts.quickStock(${p.id}, this.value)" 
              onclick="event.stopPropagation()" title="Quick edit stock">
          </div>
        </td>
        <td>${Utils.statusBadge(p.availability_status)}</td>
        <td><span class="text-muted">${p.view_count || 0}</span></td>
        <td>
          <div class="admin-actions">
            <button class="btn btn-ghost btn-sm" onclick="Pages.AdminProducts.openEdit(${p.id})" title="Edit"><i class="ri-edit-line"></i></button>
            <button class="btn btn-ghost btn-sm btn-danger-text" onclick="Pages.AdminProducts.deleteProduct(${p.id})" title="Delete"><i class="ri-delete-bin-line"></i></button>
          </div>
        </td>
      </tr>
    `;
      })
      .join("");
  }

  function onSearch(val) {
    searchTerm = val.trim();
    renderTable();
  }

  function onStatusFilter(val) {
    statusFilter = val;
    renderTable();
  }

  /* Quick stock edit inline */
  async function quickStock(id, newStock) {
    try {
      await Api.updateProduct(id, { stock: parseInt(newStock) });
      Components.toast("Stock updated", "success");
      await loadAdminProducts();
    } catch (e) {
      Components.toast("Failed to update stock", "error");
    }
  }

  /* ─── Create Form ───────────────────────────────────── */
  async function openCreate() {
    let shops = State.get("shops");
    if (!shops || !shops.length) {
      try {
        const r = await Api.getShops();
        shops = r.data;
        State.set("shops", shops);
      } catch {}
    }

    const myShops = currentUserShopId
      ? (shops || []).filter((s) => Number(s.id) === Number(currentUserShopId))
      : shops || [];
    const lockToSingleShop = myShops.length === 1;
    const selectedShopId = lockToSingleShop ? Number(myShops[0].id) : null;

    const shopOptions = myShops
      .map(
        (s) =>
          '<option value="' +
          s.id +
          '"' +
          (selectedShopId === Number(s.id) ? " selected" : "") +
          ">" +
          Utils.escapeHtml(s.name) +
          "</option>",
      )
      .join("");
    const hiddenShopInput = lockToSingleShop
      ? '<input type="hidden" name="shop_id" value="' + selectedShopId + '">'
      : "";

    Components.openPanel(
      "Add New Product",
      `
      <form id="productForm" class="admin-form" onsubmit="Pages.AdminProducts.submitCreate(event)">
        <div class="form-group"><label class="form-label">Product Name *</label><input class="form-input" name="name" required placeholder="e.g. Campus Coffee Blend"></div>
        <div class="form-group"><label class="form-label">Shop *</label>
          <select class="form-select" name="shop_id" required id="createShopSelect" ${lockToSingleShop ? "disabled" : ""}>
            <option value="">Select shop</option>
            ${shopOptions}
          </select>
          ${hiddenShopInput}
        </div>
        <div class="form-group"><label class="form-label">Category</label>
          <select class="form-select" name="category_id" id="createCatSelect"><option value="">Select shop first</option></select>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">Price ($) *</label><input class="form-input" name="price" type="number" step="0.01" min="0" required placeholder="0.00"></div>
          <div class="form-group"><label class="form-label">Stock *</label><input class="form-input" name="stock" type="number" min="0" required placeholder="0"></div>
        </div>
        <div class="form-group"><label class="form-label">Low Stock Threshold</label><input class="form-input" name="low_stock_threshold" type="number" min="0" value="5" placeholder="5"></div>
        <div class="form-group"><label class="form-label">Image URL</label><input class="form-input" name="image_url" placeholder="https://..."></div>
        <div class="form-group"><label class="form-label">Description</label><textarea class="form-textarea" name="description" rows="3" placeholder="Product description..."></textarea></div>
        <div class="form-row">
          <label class="toggle"><input type="checkbox" name="is_featured"><span class="toggle-slider"></span> Featured</label>
          <label class="toggle"><input type="checkbox" name="is_trending"><span class="toggle-slider"></span> Trending</label>
        </div>
        <button class="btn btn-primary btn-block" type="submit"><i class="ri-add-line"></i> Create Product</button>
      </form>
    `,
    );

    const shopSelect = Utils.$("#createShopSelect");
    if (!shopSelect) return;

    shopSelect.addEventListener("change", async (e) => {
      const catSelect = Utils.$("#createCatSelect");
      if (!e.target.value) {
        catSelect.innerHTML = '<option value="">Select shop first</option>';
        return;
      }
      try {
        const res = await Api.getShopCategories(e.target.value);
        const catOpts = (res.data || [])
          .map(
            (c) =>
              '<option value="' +
              c.id +
              '">' +
              Utils.escapeHtml(c.name) +
              "</option>",
          )
          .join("");
        catSelect.innerHTML =
          '<option value="">Select category</option>' + catOpts;
      } catch {
        catSelect.innerHTML = '<option value="">Error loading</option>';
      }
    });

    if (selectedShopId) {
      shopSelect.dispatchEvent(new Event("change"));
    }
  }

  async function submitCreate(e) {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    data.is_featured = form.is_featured.checked;
    data.is_trending = form.is_trending.checked;
    data.price = parseFloat(data.price);
    data.stock = parseInt(data.stock);
    data.low_stock_threshold = parseInt(data.low_stock_threshold) || 5;
    if (data.category_id) data.category_id = parseInt(data.category_id);
    data.shop_id = parseInt(data.shop_id);

    try {
      await Api.createProduct(data);
      Components.toast("Product created successfully!", "success");
      Components.closePanel();
      loadAdminProducts();
    } catch (e) {
      Components.toast(e.message || "Failed to create", "error");
    }
  }

  /* ─── Edit Form ─────────────────────────────────────── */
  async function openEdit(id) {
    Components.openPanel(
      "Edit Product",
      '<div class="skeleton skeleton-card" style="height:400px"></div>',
    );
    try {
      const res = await Api.getProduct(id);
      const p = res.data;
      let shops = State.get("shops");
      if (!shops || !shops.length) {
        try {
          const r = await Api.getShops();
          shops = r.data;
          State.set("shops", shops);
        } catch {}
      }

      let categories = [];
      try {
        const cRes = await Api.getShopCategories(p.shop_id);
        categories = cRes.data || [];
      } catch {}

      const catOptions = categories
        .map(
          (c) =>
            '<option value="' +
            c.id +
            '"' +
            (c.id === p.category_id ? " selected" : "") +
            ">" +
            Utils.escapeHtml(c.name) +
            "</option>",
        )
        .join("");

      Utils.$("#slide-panel-content").innerHTML = `
        <form id="editForm" class="admin-form" onsubmit="Pages.AdminProducts.submitEdit(event, ${p.id})">
          <div class="form-group"><label class="form-label">Product Name</label><input class="form-input" name="name" value="${Utils.escapeHtml(p.name)}" required></div>
          <div class="form-group"><label class="form-label">Category</label>
            <select class="form-select" name="category_id">
              <option value="">No category</option>
              ${catOptions}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Price ($)</label><input class="form-input" name="price" type="number" step="0.01" value="${p.price}" required></div>
            <div class="form-group"><label class="form-label">Stock</label><input class="form-input" name="stock" type="number" value="${p.stock}" required></div>
          </div>
          <div class="form-group"><label class="form-label">Low Stock Threshold</label><input class="form-input" name="low_stock_threshold" type="number" value="${p.low_stock_threshold || 5}"></div>
          <div class="form-group"><label class="form-label">Image URL</label><input class="form-input" name="image_url" value="${Utils.escapeHtml(p.image_url || "")}"></div>
          <div class="form-group"><label class="form-label">Description</label><textarea class="form-textarea" name="description" rows="3">${Utils.escapeHtml(p.description || "")}</textarea></div>
          <div class="form-row">
            <label class="toggle"><input type="checkbox" name="is_featured" ${p.is_featured ? "checked" : ""}><span class="toggle-slider"></span> Featured</label>
            <label class="toggle"><input type="checkbox" name="is_trending" ${p.is_trending ? "checked" : ""}><span class="toggle-slider"></span> Trending</label>
          </div>
          <div class="admin-form-actions">
            <button class="btn btn-primary btn-block" type="submit"><i class="ri-save-line"></i> Save Changes</button>
            <button type="button" class="btn btn-danger btn-block" onclick="Pages.AdminProducts.deleteProduct(${p.id})"><i class="ri-delete-bin-line"></i> Delete Product</button>
          </div>
        </form>`;
    } catch (e) {
      Utils.$("#slide-panel-content").innerHTML = Components.emptyState(
        "ri-error-warning-line",
        "Error",
        "Could not load product",
      );
    }
  }

  async function submitEdit(e, id) {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    data.is_featured = form.is_featured.checked;
    data.is_trending = form.is_trending.checked;
    data.price = parseFloat(data.price);
    data.stock = parseInt(data.stock);
    data.low_stock_threshold = parseInt(data.low_stock_threshold) || 5;
    if (data.category_id) data.category_id = parseInt(data.category_id);

    try {
      await Api.updateProduct(id, data);
      Components.toast("Product updated!", "success");
      Components.closePanel();
      loadAdminProducts();
    } catch (e) {
      Components.toast(e.message || "Failed to update", "error");
    }
  }

  /* ─── Delete ────────────────────────────────────────── */
  async function deleteProduct(id) {
    if (
      !confirm(
        "Are you sure you want to delete this product? This cannot be undone.",
      )
    )
      return;
    try {
      await Api.deleteProduct(id);
      Components.toast("Product deleted", "success");
      Components.closePanel();
      loadAdminProducts();
    } catch (e) {
      Components.toast("Failed to delete", "error");
    }
  }

  return {
    render,
    openCreate,
    submitCreate,
    openEdit,
    submitEdit,
    deleteProduct,
    loadAdminProducts,
    onSearch,
    onStatusFilter,
    quickStock,
  };
})();

/* ═══════════════════════════════════════════════════════════
   PAGE: Admin — Shop Management
   ═══════════════════════════════════════════════════════════ */

Pages.AdminShops = (() => {
  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title"><i class="ri-store-3-line" style="color:var(--color-brand)"></i> Shop Management Sections</h1>
          <p class="page-subtitle">Manage your assigned shop — toggle status, edit details, and view inventory</p>
        </div>
      </div>
      <div id="adminShopList">${Utils.createSkeleton("shop", 4)}</div>`;

    try {
      const res = await Api.getShops();
      const shops = res.data;
      State.set("shops", shops);
      renderShops(shops);
    } catch (e) {
      Components.toast("Failed to load shops", "error");
    }
  }

  function renderShops(shops) {
    const el = Utils.$("#adminShopList");
    if (!el) return;
    if (!shops.length) {
      el.innerHTML = Components.emptyState(
        "ri-store-2-line",
        "No shops",
        "No shops found",
      );
      return;
    }

    const currentUser = State.get("user");
    const userShopId = currentUser?.shop_id;

    el.innerHTML = `<div class="admin-shop-grid">${shops
      .map((s) => {
        const isOwnShop = userShopId && s.id === userShopId;
        const isLocked = userShopId && s.id !== userShopId;

        return `
      <div class="admin-shop-card ${isOwnShop ? "admin-shop-card-own" : ""} ${isLocked ? "admin-shop-card-locked" : ""}">
        ${isLocked ? '<div class="admin-shop-lock-overlay"><i class="ri-lock-line"></i> Locked</div>' : ""}
        ${isOwnShop ? '<div class="admin-shop-badge-own">Your Shop</div>' : ""}
        <div class="admin-shop-card-img" style="background-image:url('${Utils.imageUrl(s.image_url, s.name, 600)}')">
          <span class="shop-status-badge ${s.is_open ? "open" : "closed"}">
            <span class="shop-status-dot"></span>${s.is_open ? "Open" : "Closed"}
          </span>
        </div>
        <div class="admin-shop-card-body">
          <h3>${Utils.escapeHtml(s.name)}</h3>
          <p class="text-muted">${Utils.escapeHtml(s.description || "")}</p>
          <div class="admin-shop-stats">
            <span><i class="ri-shopping-bag-3-line"></i> ${s.total_products || 0} products</span>
            <span class="text-success"><i class="ri-checkbox-circle-line"></i> ${s.in_stock_count || 0} in stock</span>
            <span class="text-warning"><i class="ri-error-warning-line"></i> ${s.low_stock_count || 0} low</span>
          </div>
          <div class="admin-shop-actions">
            <button class="btn ${s.is_open ? "btn-danger" : "btn-success"} btn-sm" 
              onclick="Pages.AdminShops.toggleStatus(${s.id})"
              ${isLocked ? 'disabled style="opacity:0.5;cursor:not-allowed"' : ""}>
              <i class="ri-toggle-line"></i> ${s.is_open ? "Close Shop" : "Open Shop"}
            </button>
            <button class="btn btn-ghost btn-sm" onclick="Router.navigate('/shops/${s.id}')">
              <i class="ri-eye-line"></i> View
            </button>
          </div>
        </div>
      </div>
    `;
      })
      .join("")}</div>`;
  }

  async function toggleStatus(id) {
    const currentUser = State.get("user");
    const userShopId = currentUser?.shop_id;

    // Check if user has permission to toggle this shop
    if (userShopId && id !== userShopId) {
      Components.toast("You can only manage your own shop", "error");
      return;
    }

    try {
      await Api.toggleShop(id);
      Components.toast("Shop status updated!", "success");
      const res = await Api.getShops();
      State.set("shops", res.data);
      renderShops(res.data);
    } catch (e) {
      Components.toast(e.message || "Failed to update shop", "error");
    }
  }

  return { render, toggleStatus };
})();
