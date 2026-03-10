/* ═══════════════════════════════════════════════════════════
   APP — Bootstrapper & global event wiring
   ═══════════════════════════════════════════════════════════ */

(function () {
  const loginScreen = Utils.$("#login-screen");
  const appShell = Utils.$("#app-shell");
  const loginForm = Utils.$("#login-form");
  const loginError = Utils.$("#login-error");
  const loginBtn = Utils.$("#login-btn");
  const signupForm = Utils.$("#signup-form");
  const signupError = Utils.$("#signup-error");
  const signupBtn = Utils.$("#signup-btn");

  /* ══════════ Auth Tabs ══════════ */
  Utils.$$(".auth-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      Utils.$$(".auth-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const target = tab.dataset.auth;
      Utils.$$(".auth-form").forEach((f) => f.classList.add("hidden"));
      const form = document.querySelector(`[data-auth-form="${target}"]`);
      if (form) form.classList.remove("hidden");

      const title = Utils.$("#auth-title");
      const subtitle = Utils.$("#auth-subtitle");
      if (target === "signup") {
        if (title) title.textContent = "Create your account";
        if (subtitle)
          subtitle.textContent =
            "Join the Smart Campus community — get alerts, track prices, and more.";
      } else {
        if (title) title.textContent = "Sign in to continue";
        if (subtitle)
          subtitle.textContent =
            "Access real-time campus shop insights and personalized alerts.";
      }
    });
  });

  /* Google sign-in — always show button */
  (async function initGoogleSignIn() {
    let googleReady = false;
    try {
      const res = await Api.getGoogleClientId();
      const clientId = res.clientId;
      if (clientId && clientId !== "YOUR_GOOGLE_CLIENT_ID_HERE") {
        /* Valid client ID — initialize GSI */
        function waitForGoogle(cb, retries = 20) {
          if (window.google?.accounts?.id) return cb();
          if (retries <= 0) return;
          setTimeout(() => waitForGoogle(cb, retries - 1), 200);
        }
        waitForGoogle(() => {
          google.accounts.id.initialize({
            client_id: clientId,
            callback: async (response) => {
              try {
                const data = await Api.googleAuth(response.credential);
                const user = data.data.user || {};
                Api.setTokens(data.data.accessToken, data.data.refreshToken);
                Api.setUser(user);
                showApp(user);
                Components.toast(
                  `Welcome, ${user.full_name || user.name || user.email}!`,
                  "success",
                );
              } catch (err) {
                Components.toast(
                  err.message || "Google sign-in failed",
                  "error",
                );
              }
            },
          });
          googleReady = true;
        });
      }
    } catch {}

    /* Always attach click handler — show prompt or info message */
    Utils.$("#google-signin-btn")?.addEventListener("click", () => {
      if (googleReady && window.google?.accounts?.id) {
        google.accounts.id.prompt();
      } else {
        Components.toast(
          "Google Sign-In is not configured yet. Please use email login.",
          "info",
        );
      }
    });
  })();

  /* ══════════ Auth ══════════ */
  function showLogin() {
    loginScreen.classList.remove("hidden");
    appShell.classList.add("hidden");
    Socket.disconnect();
  }

  function showApp(user) {
    loginScreen.classList.add("hidden");
    appShell.classList.remove("hidden");

    const displayName = user.full_name || user.name || user.email;

    /* User info — topbar */
    const nameEl = Utils.$("#user-name");
    const roleEl = Utils.$("#user-role");
    const avatarEl = Utils.$("#user-avatar");
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=6366f1&color=fff&bold=true`;
    if (nameEl) nameEl.textContent = `Welcome, ${displayName}`;
    if (roleEl) roleEl.textContent = user.role;
    if (avatarEl) {
      avatarEl.src = avatarUrl;
      avatarEl.alt = displayName;
      avatarEl.title = displayName;
    }

    /* User info — sidebar profile */
    const sbAvatar = Utils.$("#sidebar-avatar");
    const sbName = Utils.$("#sidebar-user-name");
    const sbRole = Utils.$("#sidebar-user-role");
    if (sbAvatar) {
      sbAvatar.src = avatarUrl;
      sbAvatar.alt = displayName;
      sbAvatar.title = displayName;
    }
    if (sbName) sbName.textContent = displayName;
    if (sbRole)
      sbRole.textContent = user.role === "admin" ? "🛡️ Admin" : "🎓 Student";

    /* Admin sections */
    Utils.$$(".admin-only").forEach((el) => {
      el.style.display = user.role === "admin" ? "" : "none";
    });

    State.set("user", user);
    Socket.connect();
    loadNotifications();
    Router.init();

    /* Welcome entrance animation */
    appShell.classList.add("app-entrance");
    setTimeout(() => appShell.classList.remove("app-entrance"), 1200);
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    const email = Utils.$("#login-email").value.trim();
    const password = Utils.$("#login-password").value;

    if (!email || !password) {
      loginError.textContent = "Please enter both email and password";
      loginError.classList.remove("hidden");
      return;
    }

    loginBtn.disabled = true;
    loginBtn.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Signing in…';

    try {
      const res = await Api.login(email, password);
      const user = res.data.user || {};
      Api.setTokens(res.data.accessToken, res.data.refreshToken);
      Api.setUser(user);
      showApp(user);
      Components.toast(
        `Welcome back, ${user.name || user.full_name || user.email || "User"}!`,
        "success",
      );
    } catch (err) {
      if (err.message && err.message.includes("Invalid email or password")) {
        loginError.textContent =
          "Invalid email or password. Don't have an account? Sign up instead.";
      } else {
        loginError.textContent =
          err.message || "Login failed. Please try again.";
      }
      loginError.classList.remove("hidden");
    } finally {
      loginBtn.disabled = false;
      loginBtn.innerHTML =
        '<span>Sign In</span><i class="ri-arrow-right-line"></i>';
    }
  });

  /* ══════════ Sign Up ══════════ */
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    signupError.classList.add("hidden");
    const name = Utils.$("#signup-name").value.trim();
    const email = Utils.$("#signup-email").value.trim();
    const password = Utils.$("#signup-password").value;
    const confirm = Utils.$("#signup-confirm").value;

    if (!name || name.length < 2) {
      signupError.textContent =
        "Please enter your full name (at least 2 characters)";
      signupError.classList.remove("hidden");
      return;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      signupError.textContent = "Please enter a valid email address";
      signupError.classList.remove("hidden");
      return;
    }

    if (password !== confirm) {
      signupError.textContent = "Passwords do not match";
      signupError.classList.remove("hidden");
      return;
    }
    if (password.length < 8) {
      signupError.textContent = "Password must be at least 8 characters";
      signupError.classList.remove("hidden");
      return;
    }
    if (!/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      signupError.textContent =
        "Password must contain at least one uppercase letter and one number";
      signupError.classList.remove("hidden");
      return;
    }

    signupBtn.disabled = true;
    signupBtn.innerHTML =
      '<i class="ri-loader-4-line ri-spin"></i> Creating account…';

    try {
      const res = await Api.signup(name, email, password);
      const user = res.data.user || {};

      // Reset form and show success message
      signupForm.reset();
      Components.toast(
        `Account created successfully! Please sign in to continue.`,
        "success",
      );

      // Switch to login tab
      Utils.$$(".auth-tab").forEach((t) => t.classList.remove("active"));
      Utils.$(".auth-tab[data-auth='signin']").classList.add("active");
      Utils.$$(".auth-form").forEach((f) => f.classList.add("hidden"));
      loginForm.classList.remove("hidden");

      // Update title
      const title = Utils.$("#auth-title");
      const subtitle = Utils.$("#auth-subtitle");
      if (title) title.textContent = "Sign in to continue";
      if (subtitle)
        subtitle.textContent =
          "Access real-time campus shop insights and personalized alerts.";

      // Pre-fill email in login form
      Utils.$("#login-email").value = email;
      Utils.$("#login-password").focus();
    } catch (err) {
      if (err.message && err.message.includes("already exists")) {
        signupError.textContent =
          "An account with this email already exists. Please sign in instead.";
      } else {
        signupError.textContent =
          err.message || "Registration failed. Please try again.";
      }
      signupError.classList.remove("hidden");
    } finally {
      signupBtn.disabled = false;
      signupBtn.innerHTML =
        '<span>Create account</span><i class="ri-arrow-right-line"></i>';
    }
  });

  /* Logout */
  Utils.$("#logout-btn").addEventListener("click", async () => {
    try {
      await Api.logout();
    } catch {}
    Api.clearTokens();
    Api.setUser(null);
    State.set("user", null);
    showLogin();
    location.hash = "#/";
  });

  /* Session expired — only show toast if user was actually inside the app */
  window.addEventListener("auth:expired", () => {
    if (!appShell.classList.contains("hidden")) {
      Components.toast("Session expired — please log in again", "warning");
    }
    showLogin();
  });

  /* ══════════ Theme ══════════ */
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    State.set("theme", theme);
    localStorage.setItem("theme", theme);
    const icon = Utils.$("#theme-toggle i");
    if (icon)
      icon.className = theme === "dark" ? "ri-sun-line" : "ri-moon-line";
  }

  Utils.$("#theme-toggle").addEventListener("click", () => {
    applyTheme(State.get("theme") === "dark" ? "light" : "dark");
  });

  applyTheme(State.get("theme"));

  /* ══════════ Sidebar ══════════ */
  const sidebar = Utils.$("#sidebar");

  function applySidebarState(collapsed) {
    sidebar.classList.toggle("collapsed", collapsed);
    State.set("sidebarCollapsed", collapsed);
    localStorage.setItem("sidebarCollapsed", collapsed);
  }

  Utils.$("#sidebar-collapse-btn").addEventListener("click", () => {
    applySidebarState(!State.get("sidebarCollapsed"));
  });

  applySidebarState(State.get("sidebarCollapsed"));

  /* Nav ripple effect — track mouse for radial glow */
  Utils.$$(".nav-item").forEach((item) => {
    item.addEventListener("mousemove", (e) => {
      const rect = item.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      item.style.setProperty("--x", x + "%");
      item.style.setProperty("--y", y + "%");
    });
  });

  /* Mobile menu */
  const mobileBtn = Utils.$("#mobile-menu-btn");
  if (mobileBtn) {
    mobileBtn.addEventListener("click", () => {
      sidebar.classList.toggle("mobile-open");
    });
  }

  /* Close mobile sidebar on nav click */
  Utils.$$(".nav-item").forEach((item) => {
    item.addEventListener("click", () => {
      sidebar.classList.remove("mobile-open");
    });
  });

  /* ══════════ Slide Panel ══════════ */
  Utils.$("#slide-panel-close").addEventListener(
    "click",
    Components.closePanel,
  );
  Utils.$("#slide-panel-overlay").addEventListener(
    "click",
    Components.closePanel,
  );

  /* ══════════ Notifications ══════════ */
  async function loadNotifications() {
    try {
      const res = await Api.getNotifications();
      const notifs = res.data || [];
      State.set("notifications", notifs);
      const unread = notifs.filter((n) => !n.is_read).length;
      State.set("unreadCount", unread);
      renderNotifications(notifs);
      updateBadge(unread);
    } catch {}
  }

  function renderNotifications(notifs) {
    const list = Utils.$("#notification-list");
    if (!list) return;
    if (!notifs.length) {
      list.innerHTML = '<div class="notification-empty">No notifications</div>';
      return;
    }
    list.innerHTML = notifs.map((n) => Components.notificationItem(n)).join("");
  }

  function updateBadge(count) {
    const badge = Utils.$("#notification-badge");
    if (!badge) return;
    badge.textContent = count;
    badge.classList.toggle("hidden", count === 0);
  }

  State.on("unreadCount", updateBadge);
  State.on("notifications", renderNotifications);

  const notifBtn = Utils.$("#notification-btn");
  const notifPanel = Utils.$("#notification-panel");
  notifBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    notifPanel.classList.toggle("hidden");
  });

  document.addEventListener("click", (e) => {
    if (!notifPanel.contains(e.target) && e.target !== notifBtn) {
      notifPanel.classList.add("hidden");
    }
  });

  Utils.$("#mark-all-read").addEventListener("click", async () => {
    try {
      await Api.markAllRead();
      State.update("notifications", (ns) =>
        ns.map((n) => ({ ...n, is_read: true })),
      );
      State.set("unreadCount", 0);
      Components.toast("All marked as read", "success");
    } catch {}
  });

  /* ══════════ User menu ══════════ */
  const topbarUser = Utils.$("#topbar-user");
  const userMenu = Utils.$("#user-menu");
  if (topbarUser && userMenu) {
    topbarUser.addEventListener("click", (e) => {
      e.stopPropagation();
      userMenu.classList.toggle("hidden");
    });
    document.addEventListener("click", () => userMenu.classList.add("hidden"));
  }

  /* ══════════ Global Search ══════════ */
  const searchInput = Utils.$("#global-search");
  const searchResults = Utils.$("#search-results");

  if (searchInput) {
    const doSearch = Utils.debounce(async (q) => {
      if (q.length < 2) {
        searchResults.classList.add("hidden");
        return;
      }
      try {
        const res = await Api.searchProducts(q);
        const items = res.data || [];
        if (!items.length) {
          searchResults.innerHTML =
            '<div class="search-empty">No results found</div>';
        } else {
          searchResults.innerHTML = items
            .slice(0, 8)
            .map((p) => Components.searchResult(p))
            .join("");
        }
        searchResults.classList.remove("hidden");
      } catch {
        searchResults.classList.add("hidden");
      }
    }, 300);

    searchInput.addEventListener("input", (e) =>
      doSearch(e.target.value.trim()),
    );
    searchInput.addEventListener("focus", (e) => {
      if (e.target.value.trim().length >= 2) doSearch(e.target.value.trim());
    });
    document.addEventListener("click", (e) => {
      if (
        !searchInput.contains(e.target) &&
        !searchResults.contains(e.target)
      ) {
        searchResults.classList.add("hidden");
      }
    });

    /* Keyboard shortcut: "/" to focus search */
    document.addEventListener("keydown", (e) => {
      if (
        e.key === "/" &&
        document.activeElement !== searchInput &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        e.preventDefault();
        searchInput.focus();
      }
      if (e.key === "Escape") {
        searchInput.blur();
        searchResults.classList.add("hidden");
      }
    });
  }

  /* ══════════ Routes ══════════ */
  Router.addPage("/", "dashboard", (c) => Pages.Dashboard.render(c));
  Router.addPage("/shops", "shops", (c) => Pages.Shops.render(c));
  Router.addPage("/shops/:id", "shops", (c, p) =>
    Pages.Shops.renderStorefront(c, p.id),
  );
  Router.addPage("/products", "products", (c) => Pages.Products.render(c));
  Router.addPage("/favorites", "favorites", (c) => Pages.Favorites.render(c));
  Router.addPage("/profile", "profile", (c) => Pages.Profile.render(c));
  Router.addPage("/admin/products", "admin-products", (c) =>
    Pages.AdminProducts.render(c),
  );
  Router.addPage("/admin/audit", "admin-audit", (c) =>
    Pages.AdminAudit.render(c),
  );
  Router.addPage("/admin/shops", "admin-shops", (c) =>
    Pages.AdminShops.render(c),
  );
  Router.addPage("/admin/export", "admin-export", (c) =>
    Pages.AdminExport.render(c),
  );

  /* ══════════ Boot ══════════ */
  if (Api.isLoggedIn) {
    const user = Api.getUser();
    if (user) {
      showApp(user);
      /* Verify token still valid — suppress toasts on boot failure */
      Api.me()
        .then((res) => {
          Api.setUser(res.data);
          showApp(res.data);
        })
        .catch(() => {
          Api.clearTokens();
          Api.setUser(null);
          showLogin();
        });
    } else {
      showLogin();
    }
  } else {
    showLogin();
  }
})();
