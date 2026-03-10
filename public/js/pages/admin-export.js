/* ═══════════════════════════════════════════════════════════
   PAGE — Admin Export (CSV Downloads)
   ═══════════════════════════════════════════════════════════ */

window.Pages = window.Pages || {};

Pages.AdminExport = (() => {
  function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-text">
          <h1><i class="ri-download-cloud-2-line"></i> Export Data</h1>
          <p>Download your data as CSV files for analysis or backup</p>
        </div>
      </div>

      <div class="export-grid">
        <div class="export-card">
          <div class="export-card-icon" style="--export-color: var(--color-brand)">
            <i class="ri-shopping-bag-3-line"></i>
          </div>
          <h3>Products</h3>
          <p>Export all products with prices, stock levels, categories, and shop information.</p>
          <button class="btn btn-primary btn-full" onclick="Pages.AdminExport.download('products')">
            <i class="ri-download-line"></i> Download Products CSV
          </button>
        </div>

        <div class="export-card">
          <div class="export-card-icon" style="--export-color: var(--color-success)">
            <i class="ri-store-2-line"></i>
          </div>
          <h3>Shops</h3>
          <p>Export all shop information including status, hours, and product counts.</p>
          <button class="btn btn-primary btn-full" onclick="Pages.AdminExport.download('shops')">
            <i class="ri-download-line"></i> Download Shops CSV
          </button>
        </div>

        <div class="export-card">
          <div class="export-card-icon" style="--export-color: var(--color-warning)">
            <i class="ri-file-list-3-line"></i>
          </div>
          <h3>Audit Log</h3>
          <p>Export the full audit trail including user actions, timestamps and changes.</p>
          <button class="btn btn-primary btn-full" onclick="Pages.AdminExport.download('audit')">
            <i class="ri-download-line"></i> Download Audit CSV
          </button>
        </div>
      </div>`;
  }

  function download(type) {
    const token = localStorage.getItem("accessToken");
    const urls = {
      products: Api.exportProducts(),
      shops: Api.exportShops(),
      audit: Api.exportAudit(),
    };
    const url = urls[type];
    if (!url) return;

    // Use fetch to include auth header, then trigger download
    fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Export failed");
        return res.blob();
      })
      .then((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${type}-export-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(a.href);
        Components.toast(`${type} data exported!`, "success");
      })
      .catch((err) => {
        Components.toast(err.message || "Export failed", "error");
      });
  }

  return { render, download };
})();
