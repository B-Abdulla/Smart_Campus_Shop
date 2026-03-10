/* ═══════════════════════════════════════════════════════════
   SOCKET CLIENT — Real-time event handling
   ═══════════════════════════════════════════════════════════ */

const Socket = (() => {
  let socket = null;

  function connect() {
    if (socket && socket.connected) return;
    const token = localStorage.getItem("accessToken");
    socket = io({
      transports: ["websocket", "polling"],
      auth: token ? { token } : {},
    });

    socket.on("connect", () => console.log("⚡ Real-time connected"));
    socket.on("disconnect", () => console.log("⚡ Real-time disconnected"));

    /* Shop events */
    socket.on("shop:statusChanged", (data) => {
      State.update("shops", (shops) =>
        shops.map((s) =>
          s.id === data.shopId ? { ...s, is_open: data.is_open } : s,
        ),
      );
      const shopName = data.shopName || data.name || "Shop";
      Components.toast(
        data.is_open ? `${shopName} is now open!` : `${shopName} has closed`,
        data.is_open ? "success" : "warning",
      );
    });

    /* Product events */
    socket.on("product:updated", (data) => {
      State.update("products", (products) =>
        products.map((p) => (p.id === data.id ? { ...p, ...data } : p)),
      );
    });

    socket.on("product:created", (data) => {
      State.update("products", (products) => [data, ...products]);
      Components.toast(`New product: ${data.name}`, "info");
    });

    socket.on("product:deleted", (data) => {
      State.update("products", (products) =>
        products.filter((p) => p.id !== data.productId),
      );
    });

    socket.on("product:stockChanged", (data) => {
      State.update("products", (products) =>
        products.map((p) =>
          p.id === data.productId
            ? {
                ...p,
                stock: data.stock,
                availability_status: data.availability_status,
              }
            : p,
        ),
      );
    });

    socket.on("product:priceChanged", (data) => {
      State.update("products", (products) =>
        products.map((p) =>
          p.id === data.productId ? { ...p, price: data.price } : p,
        ),
      );
    });

    /* Notification events */
    socket.on("notification:new", (data) => {
      State.update("notifications", (n) => [data, ...n]);
      State.set("unreadCount", State.get("unreadCount") + 1);
      Components.toast(data.message, "info");
    });

    /* Live visitor counts */
    socket.on("shop:visitors", (data) => {
      const el = Utils.$("#sf-visitor-count");
      if (el) el.textContent = data.count;
    });

    socket.on("shop:allVisitors", (counts) => {
      State.set("shopVisitors", counts);
    });

    socket.on("stats:onlineCount", (count) => {
      State.set("onlineUsers", count);
    });
  }

  function joinShop(shopId) {
    if (socket) socket.emit("shop:join", shopId);
  }

  function leaveShop(shopId) {
    if (socket) socket.emit("shop:leave", shopId);
  }

  function getVisitors() {
    if (socket) socket.emit("shop:getVisitors");
  }

  function getOnlineCount() {
    if (socket) socket.emit("stats:online");
  }

  function disconnect() {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
  }

  return {
    connect,
    disconnect,
    joinShop,
    leaveShop,
    getVisitors,
    getOnlineCount,
  };
})();
