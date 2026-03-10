/* ═══════════════════════════════════════════════════════════
   ROUTER — Hash-based SPA router
   ═══════════════════════════════════════════════════════════ */

const Router = (() => {
  const routes = [];

  function add(pattern, handler) {
    // Convert "/shops/:id" → regex
    const keys = [];
    const regex = new RegExp(
      "^" +
        pattern
          .replace(/:([^/]+)/g, (_, key) => {
            keys.push(key);
            return "([^/]+)";
          })
          .replace(/\//g, "\\/") +
        "$",
    );
    routes.push({ pattern, regex, keys, handler });
  }

  function getHash() {
    return location.hash.slice(1) || "/";
  }

  function navigate(path) {
    location.hash = "#" + path;
  }

  function resolve() {
    const path = getHash();
    const container = Utils.$("#page-content");
    if (!container) return;

    for (const route of routes) {
      const match = path.match(route.regex);
      if (match) {
        const params = {};
        route.keys.forEach((key, i) => {
          params[key] = match[i + 1];
        });

        /* Update active nav */
        Utils.$$(".nav-item").forEach((el) => el.classList.remove("active"));
        const dataPage = route.dataPage;
        if (dataPage) {
          const navEl = Utils.$(`.nav-item[data-page="${dataPage}"]`);
          if (navEl) navEl.classList.add("active");
        }

        route.handler(container, params);
        return;
      }
    }

    /* 404 fallback */
    container.innerHTML = Components.emptyState(
      "ri-error-warning-line",
      "Page Not Found",
      "The page you're looking for doesn't exist.",
    );
  }

  let _initialized = false;
  function init() {
    if (!_initialized) {
      window.addEventListener("hashchange", resolve);
      _initialized = true;
    }
    resolve();
  }

  /* Helper to add with data-page attribute for nav highlighting */
  function addPage(pattern, dataPage, handler) {
    add(pattern, handler);
    routes[routes.length - 1].dataPage = dataPage;
  }

  return { add, addPage, navigate, init, getHash, resolve };
})();
