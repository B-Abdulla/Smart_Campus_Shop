/* ═══════════════════════════════════════════════════════════
   PAGE — Admin Category Management
   ═══════════════════════════════════════════════════════════ */

window.Pages = window.Pages || {};

Pages.AdminCategories = (() => {
  let allCategories = [];
  let shops = [];

  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-text">
          <h1><i class="ri-folder-3-line"></i> Manage Categories</h1>
          <p>Create, edit and delete product categories for each shop</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn btn-primary" onclick="Pages.AdminCategories.showCreate()">
            <i class="ri-add-line"></i> New Category
          </button>
          <button id="cat-bulk-delete-btn" class="btn btn-danger" style="display:none;" onclick="Pages.AdminCategories.bulkDelete()">
            <i class="ri-delete-bin-2-line"></i> Delete Selected
          </button>
          <button id="cat-export-csv-btn" class="btn btn-secondary" onclick="Pages.AdminCategories.exportCSV()">
            <i class="ri-download-2-line"></i> Export CSV
          </button>
        </div>
      </div>

      <div class="admin-filters">
        <select id="cat-filter-shop" class="form-select" onchange="Pages.AdminCategories.load()">
          <option value="">All Shops</option>
        </select>
        <input id="cat-search-input" class="form-input" type="text" placeholder="Search categories..." style="margin-left:10px;max-width:220px;" />
      </div>

      <div id="categories-grid" class="categories-grid">
        <div class="loading-spinner"><i class="ri-loader-4-line ri-spin"></i> Loading…</div>
      </div>`;

    // Load shops for filter
    try {
      const shopsRes = await Api.getShops();
      shops = shopsRes.data || [];
      const select = Utils.$("#cat-filter-shop");
      shops.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.name;
        select.appendChild(opt);
      });
    } catch {}

    // Add search input event
    const searchInput = Utils.$("#cat-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", () => load());
    }

    load();
  }

  async function load() {
    const grid = Utils.$("#categories-grid");
    if (!grid) return;

    const shopId = Utils.$("#cat-filter-shop")?.value;
    const searchTerm = Utils.$("#cat-search-input")?.value?.toLowerCase() || "";
    const params = {};
    if (shopId) params.shop_id = shopId;

    try {
      const res = await Api.getCategories(params);
      allCategories = res.data || [];

      // Filter by search term
      let filteredCategories = allCategories;
      if (searchTerm) {
        filteredCategories = allCategories.filter((cat) =>
          cat.name.toLowerCase().includes(searchTerm),
        );
      }

      if (!filteredCategories.length) {
        grid.innerHTML = Components.emptyState(
          "ri-folder-line",
          "No Categories",
          searchTerm
            ? `No categories found for "${Utils.escapeHtml(searchTerm)}".`
            : "Create your first category to organize products.",
        );
        return;
      }

      // Group by shop
      const grouped = {};
      filteredCategories.forEach((c) => {
        if (!grouped[c.shop_name]) grouped[c.shop_name] = [];
        grouped[c.shop_name].push(c);
      });

      grid.innerHTML = Object.entries(grouped)
        .map(
          ([shopName, cats]) => `
        <div class="category-shop-group">
          <h3 class="category-shop-title"><i class="ri-store-2-line"></i> ${Utils.escapeHtml(shopName)}</h3>
          <div class="category-list">
            ${cats
              .map(
                (c) => `
              <div class="category-card">
                <input type="checkbox" class="cat-bulk-checkbox" data-id="${c.id}" style="margin-right:8px;" />
                <div class="category-card-info">
                  <span class="category-name">${Utils.escapeHtml(c.name)}</span>
                  <span class="category-count">${c.product_count} product${c.product_count !== 1 ? "s" : ""}</span>
                </div>
                <div class="category-card-actions">
                  <button class="btn btn-ghost btn-sm" onclick="Pages.AdminCategories.showEdit(${c.id})" title="Edit">
                    <i class="ri-pencil-line"></i>
                  </button>
                  <button class="btn btn-ghost btn-sm btn-danger" onclick="Pages.AdminCategories.remove(${c.id}, '${Utils.escapeHtml(c.name)}')" title="Delete">
                    <i class="ri-delete-bin-line"></i>
                  </button>
                </div>
              </div>`,
              )
              .join("")}
          </div>
        </div>`,
        )
        .join("");

      // Bulk delete button visibility
      const checkboxes = grid.querySelectorAll(".cat-bulk-checkbox");
      checkboxes.forEach((cb) => {
        cb.addEventListener("change", () => {
          const anyChecked = Array.from(checkboxes).some((c) => c.checked);
          const bulkBtn = document.getElementById("cat-bulk-delete-btn");
          if (bulkBtn) bulkBtn.style.display = anyChecked ? "" : "none";
        });
      });
    } catch (err) {
      grid.innerHTML = '<p class="text-muted">Failed to load categories</p>';
    }
  }

  async function bulkDelete() {
    const checkboxes = document.querySelectorAll(".cat-bulk-checkbox:checked");
    if (!checkboxes.length) return;

    const ids = Array.from(checkboxes).map((cb) =>
      parseInt(cb.getAttribute("data-id"), 10),
    );

    if (
      !confirm(
        `Delete ${ids.length} selected categor${ids.length === 1 ? "y" : "ies"}? Products in these categories will become uncategorized.`,
      )
    ) {
      return;
    }

    try {
      for (const id of ids) {
        await Api.deleteCategory(id);
      }
      Components.toast("Selected categories deleted", "success");
      load();
    } catch (err) {
      Components.toast(err.message || "Failed to delete selected", "error");
    }
  }

  function exportCSV() {
    if (!allCategories.length) {
      Components.toast("No categories to export", "warning");
      return;
    }

    const headers = [
      "ID",
      "Name",
      "Description",
      "Shop",
      "Product Count",
      "Sort Order",
    ];

    const rows = allCategories.map((cat) => [
      cat.id,
      '"' + (cat.name || "").replace(/"/g, '""') + '"',
      '"' + (cat.description || "").replace(/"/g, '""') + '"',
      '"' + (cat.shop_name || "").replace(/"/g, '""') + '"',
      cat.product_count,
      cat.sort_order || 0,
    ]);

    const csv =
      headers.join(",") + "\n" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "categories.csv";
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  function showCreate() {
    const shopOpts = shops
      .map(
        (s) => `<option value="${s.id}">${Utils.escapeHtml(s.name)}</option>`,
      )
      .join("");

    Components.openPanel(
      "New Category",
      `<form id="cat-create-form" class="panel-form">
        <div class="form-group">
          <label>Shop</label>
          <select id="cat-shop-id" class="form-select" required>${shopOpts}</select>
        </div>
        <div class="form-group">
          <label>Category Name</label>
          <input type="text" id="cat-name" placeholder="e.g. Beverages" required />
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea id="cat-desc" placeholder="Category description..." rows="2" class="form-input"></textarea>
        </div>
        <div class="form-group">
          <label>Sort Order</label>
          <input type="number" id="cat-sort" value="0" min="0" />
        </div>
        <button type="submit" class="btn btn-primary btn-full">
          <i class="ri-add-line"></i> Create Category
        </button>
      </form>`,
    );

    Utils.$("#cat-create-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await Api.createCategory({
          name: Utils.$("#cat-name").value.trim(),
          description: Utils.$("#cat-desc").value.trim(),
          shop_id: parseInt(Utils.$("#cat-shop-id").value),
          sort_order: parseInt(Utils.$("#cat-sort").value) || 0,
        });
        Components.toast("Category created!", "success");
        Components.closePanel();
        load();
      } catch (err) {
        Components.toast(err.message || "Failed to create", "error");
      }
    });
  }

  function showEdit(id) {
    const cat = allCategories.find((c) => c.id === id);
    if (!cat) return;

    Components.openPanel(
      "Edit Category",
      `<form id="cat-edit-form" class="panel-form">
        <div class="form-group">
          <label>Category Name</label>
          <input type="text" id="cat-edit-name" value="${Utils.escapeHtml(cat.name)}" required />
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea id="cat-edit-desc" rows="2" class="form-input">${cat.description ? Utils.escapeHtml(cat.description) : ""}</textarea>
        </div>
        <div class="form-group">
          <label>Sort Order</label>
          <input type="number" id="cat-edit-sort" value="${cat.sort_order || 0}" min="0" />
        </div>
        <button type="submit" class="btn btn-primary btn-full">
          <i class="ri-save-line"></i> Save Changes
        </button>
      </form>`,
    );

    Utils.$("#cat-edit-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await Api.updateCategory(id, {
          name: Utils.$("#cat-edit-name").value.trim(),
          description: Utils.$("#cat-edit-desc").value.trim(),
          sort_order: parseInt(Utils.$("#cat-edit-sort").value) || 0,
        });
        Components.toast("Category updated!", "success");
        Components.closePanel();
        load();
      } catch (err) {
        Components.toast(err.message || "Failed to update", "error");
      }
    });
  }

  async function remove(id, name) {
    if (
      !confirm(
        `Delete category "${name}"? Products in this category will become uncategorized.`,
      )
    )
      return;
    try {
      await Api.deleteCategory(id);
      Components.toast("Category deleted", "success");
      load();
    } catch (err) {
      Components.toast(err.message || "Failed to delete", "error");
    }
  }

  return { render, load, showCreate, showEdit, remove, bulkDelete, exportCSV };
})();
