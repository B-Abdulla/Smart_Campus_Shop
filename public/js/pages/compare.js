/* ═══════════════════════════════════════════════════════════
   PAGE — Price Compare
   ═══════════════════════════════════════════════════════════ */

window.Pages = window.Pages || {};

Pages.Compare = (() => {
  let compareList = []; // product IDs selected for side-by-side

  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-text">
          <h1><i class="ri-scales-3-line"></i> Price Compare</h1>
          <p>Compare prices across campus shops to find the best deals</p>
        </div>
      </div>

      <!-- Search bar -->
      <div class="compare-search-bar">
        <div class="input-wrapper">
          <i class="ri-search-line"></i>
          <input type="text" id="compare-search" placeholder="Search a product to compare prices…" autocomplete="off" />
        </div>
      </div>

      <!-- Search results -->
      <div id="compare-search-results" class="compare-results hidden"></div>

      <!-- Cross-shop overview -->
      <div class="section-block">
        <h2 class="section-title"><i class="ri-exchange-line"></i> Cross-Shop Price Differences</h2>
        <p class="section-desc">Products available in multiple shops with price differences</p>
        <div id="compare-overview" class="compare-overview">
          <div class="loading-spinner"><i class="ri-loader-4-line ri-spin"></i> Loading…</div>
        </div>
      </div>

      <!-- Side-by-side comparison panel -->
      <div id="compare-side" class="compare-side hidden">
        <h2 class="section-title"><i class="ri-layout-column-line"></i> Side-by-Side Comparison</h2>
        <div id="compare-side-grid" class="compare-side-grid"></div>
      </div>`;

    loadOverview();
    wireSearch();
  }

  async function loadOverview() {
    try {
      const res = await Api.compareOverview();
      const items = res.data || [];
      const el = Utils.$("#compare-overview");

      if (!items.length) {
        el.innerHTML = Components.emptyState(
          "ri-price-tag-3-line",
          "No cross-shop products",
          "No products are currently listed in multiple shops.",
        );
        return;
      }

      el.innerHTML = `
        <div class="compare-table-wrap">
          <table class="compare-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Shops</th>
                <th>Min Price</th>
                <th>Max Price</th>
                <th>Savings</th>
                <th>Available At</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (item) => `
                <tr class="compare-row" onclick="Pages.Compare.searchProduct('${Utils.escapeHtml(item.name)}')">
                  <td class="compare-product-name">${Utils.escapeHtml(item.name)}</td>
                  <td><span class="badge badge-info">${item.shop_count}</span></td>
                  <td class="compare-price-min">${Utils.formatPrice(item.min_price)}</td>
                  <td class="compare-price-max">${Utils.formatPrice(item.max_price)}</td>
                  <td class="compare-savings">${parseFloat(item.savings) > 0 ? `<span class="badge badge-success">Save ${Utils.formatPrice(item.savings)}</span>` : "—"}</td>
                  <td class="compare-shops">${Utils.escapeHtml(item.available_at)}</td>
                </tr>`,
                )
                .join("")}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      Utils.$("#compare-overview").innerHTML =
        '<p class="text-muted">Failed to load comparison data</p>';
    }
  }

  function wireSearch() {
    const input = Utils.$("#compare-search");
    const results = Utils.$("#compare-search-results");
    if (!input) return;

    const doSearch = Utils.debounce(async (q) => {
      if (q.length < 2) {
        results.classList.add("hidden");
        return;
      }
      try {
        const res = await Api.compareSearch(q);
        const items = res.data || [];
        if (!items.length) {
          results.innerHTML =
            '<div class="compare-empty">No products found matching your search</div>';
        } else {
          // Group by product name
          const grouped = {};
          items.forEach((p) => {
            if (!grouped[p.name]) grouped[p.name] = [];
            grouped[p.name].push(p);
          });

          results.innerHTML = Object.entries(grouped)
            .map(
              ([name, products]) => `
            <div class="compare-group">
              <div class="compare-group-header">
                <h3>${Utils.escapeHtml(name)}</h3>
                <span class="badge badge-info">${products.length} shop${products.length > 1 ? "s" : ""}</span>
              </div>
              <div class="compare-group-items">
                ${products
                  .map(
                    (p) => `
                  <div class="compare-item ${p.availability_status}">
                    <img src="${p.image_url || ""}" alt="" onerror="this.style.display='none'" />
                    <div class="compare-item-info">
                      <span class="compare-item-shop"><i class="ri-store-2-line"></i> ${Utils.escapeHtml(p.shop_name)}</span>
                      <span class="compare-item-price">${Utils.formatPrice(p.price)}</span>
                      ${p.previous_price && parseFloat(p.previous_price) !== parseFloat(p.price) ? `<span class="compare-item-old">${Utils.formatPrice(p.previous_price)}</span>` : ""}
                    </div>
                    <div class="compare-item-meta">
                      ${Utils.statusBadge(p.availability_status)}
                      <span class="compare-item-stock">Stock: ${p.stock}</span>
                    </div>
                    <button class="btn btn-ghost btn-sm" onclick="Pages.Compare.addToCompare(${p.id})" title="Add to side-by-side">
                      <i class="ri-add-line"></i>
                    </button>
                  </div>`,
                  )
                  .join("")}
              </div>
            </div>`,
            )
            .join("");
        }
        results.classList.remove("hidden");
      } catch {
        results.classList.add("hidden");
      }
    }, 300);

    input.addEventListener("input", (e) => doSearch(e.target.value.trim()));
  }

  function searchProduct(name) {
    const input = Utils.$("#compare-search");
    if (input) {
      input.value = name;
      input.dispatchEvent(new Event("input"));
    }
  }

  function addToCompare(id) {
    if (compareList.includes(id)) {
      Components.toast("Already added to comparison", "info");
      return;
    }
    if (compareList.length >= 6) {
      Components.toast("Maximum 6 products for comparison", "warning");
      return;
    }
    compareList.push(id);
    Components.toast("Added to comparison", "success");
    if (compareList.length >= 2) {
      loadSideBySide();
    }
  }

  async function loadSideBySide() {
    const panel = Utils.$("#compare-side");
    const grid = Utils.$("#compare-side-grid");
    if (!panel || !grid) return;

    try {
      const res = await Api.compareSideBySide(compareList);
      const items = res.data || [];
      if (!items.length) return;

      panel.classList.remove("hidden");

      const attrs = [
        { label: "Price", key: "price", format: (v) => Utils.formatPrice(v) },
        { label: "Stock", key: "stock" },
        {
          label: "Status",
          key: "availability_status",
          format: (v) => Utils.statusBadge(v),
        },
        { label: "Shop", key: "shop_name" },
        { label: "Category", key: "category_name", format: (v) => v || "—" },
        { label: "Freshness", key: "freshness", format: (v) => v || "—" },
      ];

      grid.innerHTML = `
        <div class="compare-side-header">
          <div class="compare-side-label"></div>
          ${items.map((p) => `<div class="compare-side-col"><img src="${p.image_url || ""}" alt="" onerror="this.style.display='none'" /><h4>${Utils.escapeHtml(p.name)}</h4><button class="btn btn-ghost btn-sm" onclick="Pages.Compare.removeFromCompare(${p.id})"><i class="ri-close-line"></i></button></div>`).join("")}
        </div>
        ${attrs
          .map(
            (attr) => `
          <div class="compare-side-row">
            <div class="compare-side-label">${attr.label}</div>
            ${items
              .map((p) => {
                const val = p[attr.key];
                return `<div class="compare-side-val">${attr.format ? attr.format(val) : (val ?? "—")}</div>`;
              })
              .join("")}
          </div>`,
          )
          .join("")}
        <div class="compare-side-actions">
          <button class="btn btn-ghost" onclick="Pages.Compare.clearCompare()"><i class="ri-delete-bin-line"></i> Clear All</button>
        </div>`;
    } catch {
      Components.toast("Failed to load comparison", "error");
    }
  }

  function removeFromCompare(id) {
    compareList = compareList.filter((i) => i !== id);
    if (compareList.length >= 2) {
      loadSideBySide();
    } else {
      Utils.$("#compare-side")?.classList.add("hidden");
    }
  }

  function clearCompare() {
    compareList = [];
    Utils.$("#compare-side")?.classList.add("hidden");
  }

  return {
    render,
    searchProduct,
    addToCompare,
    removeFromCompare,
    clearCompare,
  };
})();
