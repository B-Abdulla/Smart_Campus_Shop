/* ═══════════════════════════════════════════════════════════
   PAGE: Favorites / Watchlist — Rich layout with tracking
   ═══════════════════════════════════════════════════════════ */

Pages.Favorites = (() => {
  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title"><i class="ri-heart-3-line" style="color:var(--color-danger)"></i> My Watchlist</h1>
          <p class="page-subtitle">Track prices and availability of your saved items</p>
        </div>
      </div>
      <div id="favContent">${Utils.createSkeleton("card", 6)}</div>`;

    try {
      const res = await Api.getFavorites();
      const items = res.data || [];
      const content = Utils.$("#favContent");
      if (!content) return;

      if (!items.length) {
        content.innerHTML = `
          <div class="empty-state-fancy">
            <div class="empty-state-icon-wrap">
              <i class="ri-heart-3-line"></i>
            </div>
            <h3>Your watchlist is empty</h3>
            <p>Save products you're interested in by tapping the heart icon on any product card</p>
            <button class="btn btn-primary" onclick="Router.navigate('/products')"><i class="ri-shopping-bag-3-line"></i> Browse Products</button>
          </div>`;
        return;
      }

      /* mark all as favorited */
      const favSet = new Set(State.get("favorites"));
      items.forEach((p) => favSet.add(p.product_id || p.id));
      State.set("favorites", favSet);

      /* Build summary stats */
      const inStock = items.filter(
        (p) => p.availability_status === "in_stock",
      ).length;
      const lowStock = items.filter(
        (p) => p.availability_status === "low_stock",
      ).length;
      const outOfStock = items.filter(
        (p) => p.availability_status === "out_of_stock",
      ).length;
      const priceDrops = items.filter(
        (p) =>
          p.previous_price &&
          parseFloat(p.price) < parseFloat(p.previous_price),
      ).length;

      content.innerHTML = `
        <div class="fav-summary">
          <div class="fav-summary-item"><span class="fav-summary-count">${items.length}</span><span class="fav-summary-label">Saved Items</span></div>
          <div class="fav-summary-item success"><span class="fav-summary-count">${inStock}</span><span class="fav-summary-label">In Stock</span></div>
          <div class="fav-summary-item warning"><span class="fav-summary-count">${lowStock}</span><span class="fav-summary-label">Low Stock</span></div>
          <div class="fav-summary-item danger"><span class="fav-summary-count">${outOfStock}</span><span class="fav-summary-label">Out of Stock</span></div>
          ${priceDrops > 0 ? `<div class="fav-summary-item brand"><span class="fav-summary-count">${priceDrops}</span><span class="fav-summary-label">Price Drops!</span></div>` : ""}
        </div>
        <div class="product-grid" id="favGrid"></div>`;

      const grid = Utils.$("#favGrid");
      grid.innerHTML = items
        .map((p) => {
          const product = { ...p, id: p.product_id || p.id };
          return Components.productCard(product);
        })
        .join("");
    } catch (e) {
      Components.toast("Failed to load favorites", "error");
    }
  }

  return { render };
})();
