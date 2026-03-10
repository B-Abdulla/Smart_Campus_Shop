/* ═══════════════════════════════════════════════════════════
   API CLIENT — HTTP layer with JWT auto-refresh
   ═══════════════════════════════════════════════════════════ */

const Api = (() => {
  const BASE = "/api";
  let accessToken = localStorage.getItem("accessToken");
  let refreshToken = localStorage.getItem("refreshToken");
  let refreshPromise = null;

  function setTokens(access, refresh) {
    accessToken = access;
    refreshToken = refresh;
    if (access) localStorage.setItem("accessToken", access);
    else localStorage.removeItem("accessToken");
    if (refresh) localStorage.setItem("refreshToken", refresh);
    else localStorage.removeItem("refreshToken");
  }

  function clearTokens() {
    setTokens(null, null);
    localStorage.removeItem("user");
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  }

  function setUser(u) {
    if (u) localStorage.setItem("user", JSON.stringify(u));
    else localStorage.removeItem("user");
  }

  async function refreshAccessToken() {
    if (!refreshToken) throw new Error("No refresh token");
    if (refreshPromise) return refreshPromise;
    refreshPromise = fetch(`${BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (r) => {
        refreshPromise = null;
        if (!r.ok) {
          clearTokens();
          throw new Error("Session expired");
        }
        const data = await r.json();
        setTokens(data.data.accessToken, data.data.refreshToken);
        return data.data.accessToken;
      })
      .catch((e) => {
        refreshPromise = null;
        clearTokens();
        throw e;
      });
    return refreshPromise;
  }

  async function request(path, opts = {}) {
    const url = path.startsWith("http") ? path : `${BASE}${path}`;
    const headers = { ...(opts.headers || {}) };
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
    if (!(opts.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }
    let res = await fetch(url, { ...opts, headers });

    if (res.status === 401 && refreshToken) {
      try {
        const newToken = await refreshAccessToken();
        headers["Authorization"] = `Bearer ${newToken}`;
        res = await fetch(url, { ...opts, headers });
      } catch {
        window.dispatchEvent(new CustomEvent("auth:expired"));
        throw new Error("Session expired");
      }
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || "Request failed");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  const get = (p) => request(p);
  const post = (p, body) =>
    request(p, { method: "POST", body: JSON.stringify(body) });
  const patch = (p, body) =>
    request(p, { method: "PATCH", body: JSON.stringify(body) });
  const del = (p) => request(p, { method: "DELETE" });

  return {
    setTokens,
    clearTokens,
    getUser,
    setUser,
    get isLoggedIn() {
      return !!accessToken;
    },

    /* Auth */
    login: (email, password) => post("/auth/login", { email, password }),
    signup: (full_name, email, password) =>
      post("/auth/signup", { full_name, email, password }),
    googleAuth: (credential) => post("/auth/google", { credential }),
    getGoogleClientId: () => get("/auth/google-client-id"),
    logout: () => post("/auth/logout", { refreshToken }),
    me: () => get("/auth/me"),

    /* Shops */
    getShops: () => get("/shops"),
    getShop: (id) => get(`/shops/${id}`),
    getShopCategories: (id) => get(`/shops/${id}/categories`),
    toggleShop: (id) => patch(`/shops/${id}/toggle`),
    updateShop: (id, body) => patch(`/shops/${id}`, body),

    /* Products */
    getProducts: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return get(`/products${q ? "?" + q : ""}`);
    },
    getProduct: (id) => get(`/products/${id}`),
    searchProducts: (q) => get(`/products/search?q=${encodeURIComponent(q)}`),
    createProduct: (body) => post("/products", body),
    updateProduct: (id, body) => patch(`/products/${id}`, body),
    deleteProduct: (id) => del(`/products/${id}`),
    bulkStock: (updates) => post("/products/bulk-stock", { updates }),
    priceHistory: (id) => get(`/products/${id}/price-history`),

    /* Favorites */
    getFavorites: () => get("/favorites"),
    toggleFavorite: (productId) =>
      post("/favorites/toggle", { product_id: productId }),
    checkFavorites: (productIds) =>
      post("/favorites/check", { product_ids: productIds }),

    /* Notifications */
    getNotifications: () => get("/notifications"),
    markRead: (id) => patch(`/notifications/${id}/read`),
    markAllRead: () => patch("/notifications/read-all"),

    /* Admin */
    getDashboard: () => get("/admin/dashboard"),
    getAudit: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return get(`/admin/audit${q ? "?" + q : ""}`);
    },

    /* Profile */
    getProfile: () => get("/profile"),
    updateProfile: (body) => patch("/profile", body),
    changePassword: (currentPassword, newPassword) =>
      post("/profile/change-password", { currentPassword, newPassword }),
    getActivity: (limit = 20) => get(`/profile/activity?limit=${limit}`),

    /* Price Compare */
    compareSearch: (q) => get(`/compare/search?q=${encodeURIComponent(q)}`),
    compareOverview: () => get("/compare/overview"),
    compareSideBySide: (ids) => post("/compare/side-by-side", { ids }),

    /* Categories */
    getCategories: (params = {}) => {
      const q = new URLSearchParams(params).toString();
      return get(`/categories${q ? "?" + q : ""}`);
    },
    createCategory: (body) => post("/categories", body),
    updateCategory: (id, body) => patch(`/categories/${id}`, body),
    deleteCategory: (id) => del(`/categories/${id}`),

    /* Export */
    exportProducts: () => "/api/export/products",
    exportAudit: () => "/api/export/audit",
    exportShops: () => "/api/export/shops",
  };
})();
