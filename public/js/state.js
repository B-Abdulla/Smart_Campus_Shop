/* ═══════════════════════════════════════════════════════════
   STATE — Reactive client-side state
   ═══════════════════════════════════════════════════════════ */

const State = (() => {
  const _state = {
    user: null,
    shops: [],
    products: [],
    favorites: new Set(),
    notifications: [],
    unreadCount: 0,
    currentShop: null,
    currentProduct: null,
    dashboardData: null,
    searchResults: [],
    filters: {
      shop_id: "",
      category_id: "",
      availability_status: "",
      sort: "name_asc",
      page: 1,
      limit: 20,
    },
    theme: localStorage.getItem("theme") || "light",
    sidebarCollapsed: localStorage.getItem("sidebarCollapsed") === "true",
  };

  const _listeners = {};

  function on(event, fn) {
    if (!_listeners[event]) _listeners[event] = [];
    _listeners[event].push(fn);
    return () => {
      _listeners[event] = _listeners[event].filter((f) => f !== fn);
    };
  }

  function emit(event, data) {
    (_listeners[event] || []).forEach((fn) => fn(data));
  }

  function get(key) {
    return _state[key];
  }

  function set(key, value) {
    _state[key] = value;
    emit(key, value);
    emit("change", { key, value });
  }

  function update(key, fn) {
    set(key, fn(_state[key]));
  }

  function setFilter(key, value) {
    _state.filters[key] = value;
    if (key !== "page") _state.filters.page = 1;
    emit("filters", { ..._state.filters });
  }

  function resetFilters() {
    _state.filters = {
      shop_id: "",
      category_id: "",
      availability_status: "",
      sort: "name_asc",
      page: 1,
      limit: 20,
    };
    emit("filters", { ..._state.filters });
  }

  function toggleFavorite(productId) {
    if (_state.favorites.has(productId)) {
      _state.favorites.delete(productId);
    } else {
      _state.favorites.add(productId);
    }
    emit("favorites", _state.favorites);
  }

  return {
    on,
    emit,
    get,
    set,
    update,
    setFilter,
    resetFilters,
    toggleFavorite,
  };
})();
