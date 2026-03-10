/* ═══════════════════════════════════════════════════════════
   PAGE — User Profile
   ═══════════════════════════════════════════════════════════ */

window.Pages = window.Pages || {};

Pages.Profile = (() => {
  async function render(container) {
    container.innerHTML = `
      <div class="page-header">
        <div class="page-header-text">
          <h1><i class="ri-user-3-line"></i> My Profile</h1>
          <p>Manage your account settings and view activity</p>
        </div>
      </div>
      <div class="profile-layout">
        <div class="profile-card" id="profile-card">
          <div class="profile-card-loading">
            <i class="ri-loader-4-line ri-spin"></i> Loading profile…
          </div>
        </div>
        <div class="profile-sections">
          <div class="profile-section" id="profile-edit-section">
            <h3><i class="ri-edit-line"></i> Edit Profile</h3>
            <form id="profile-edit-form" class="profile-form">
              <div class="form-group">
                <label for="profile-name">Full Name</label>
                <input type="text" id="profile-name" placeholder="Your name" required />
              </div>
              <div class="form-group">
                <label for="profile-avatar">Avatar URL</label>
                <input type="url" id="profile-avatar-url" placeholder="https://..." />
              </div>
              <button type="submit" class="btn btn-primary" id="profile-save-btn">
                <i class="ri-save-line"></i> Save Changes
              </button>
            </form>
          </div>
          <div class="profile-section">
            <h3><i class="ri-lock-password-line"></i> Change Password</h3>
            <form id="password-form" class="profile-form">
              <div class="form-group">
                <label for="current-password">Current Password</label>
                <input type="password" id="current-password" placeholder="Enter current password" required />
              </div>
              <div class="form-group">
                <label for="new-password">New Password</label>
                <input type="password" id="new-password" placeholder="Enter new password (min 8 chars)" required minlength="8" />
              </div>
              <div class="form-group">
                <label for="confirm-new-password">Confirm New Password</label>
                <input type="password" id="confirm-new-password" placeholder="Re-enter new password" required />
              </div>
              <div id="password-error" class="login-error hidden"></div>
              <button type="submit" class="btn btn-primary" id="password-save-btn">
                <i class="ri-key-line"></i> Update Password
              </button>
            </form>
          </div>
          <div class="profile-section">
            <h3><i class="ri-history-line"></i> Recent Activity</h3>
            <div id="profile-activity" class="profile-activity">
              <div class="profile-card-loading"><i class="ri-loader-4-line ri-spin"></i></div>
            </div>
          </div>
        </div>
      </div>`;

    loadProfile();
    loadActivity();
    wireEvents();
  }

  async function loadProfile() {
    try {
      const res = await Api.getProfile();
      const u = res.data;
      const avatarUrl =
        u.avatar_url ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(u.full_name || u.email)}&background=6366f1&color=fff&bold=true&size=128`;

      Utils.$("#profile-card").innerHTML = `
        <div class="profile-card-inner">
          <img class="profile-card-avatar" src="${avatarUrl}" alt="${Utils.escapeHtml(u.full_name)}" />
          <h2 class="profile-card-name">${Utils.escapeHtml(u.full_name)}</h2>
          <span class="profile-card-email">${Utils.escapeHtml(u.email)}</span>
          <span class="profile-card-role ${u.role}">${u.role === "admin" ? "🛡️ Admin" : "🎓 Student"}</span>
          <div class="profile-card-stats">
            <div class="profile-stat">
              <span class="profile-stat-val">${u.favorites_count || 0}</span>
              <span class="profile-stat-label">Watchlist</span>
            </div>
            <div class="profile-stat">
              <span class="profile-stat-val">${u.activity_count || 0}</span>
              <span class="profile-stat-label">Actions</span>
            </div>
            <div class="profile-stat">
              <span class="profile-stat-val">${Utils.timeAgo(u.created_at)}</span>
              <span class="profile-stat-label">Joined</span>
            </div>
          </div>
        </div>`;

      // Fill edit form
      const nameInput = Utils.$("#profile-name");
      const avatarInput = Utils.$("#profile-avatar-url");
      if (nameInput) nameInput.value = u.full_name || "";
      if (avatarInput) avatarInput.value = u.avatar_url || "";
    } catch (err) {
      Utils.$("#profile-card").innerHTML =
        `<div class="profile-card-loading">Failed to load profile</div>`;
    }
  }

  async function loadActivity() {
    try {
      const res = await Api.getActivity(15);
      const items = res.data || [];
      const el = Utils.$("#profile-activity");
      if (!items.length) {
        el.innerHTML = '<p class="text-muted">No recent activity</p>';
        return;
      }
      el.innerHTML = items
        .map(
          (a) => `
        <div class="activity-item">
          <div class="activity-dot ${a.action}"></div>
          <div class="activity-body">
            <span class="activity-action">${Utils.escapeHtml(a.action.replace(/_/g, " "))}</span>
            <span class="activity-entity">${Utils.escapeHtml(a.entity_type)} #${a.entity_id || "—"}</span>
            <time class="activity-time">${Utils.timeAgo(a.created_at)}</time>
          </div>
        </div>`,
        )
        .join("");
    } catch {
      Utils.$("#profile-activity").innerHTML =
        '<p class="text-muted">Could not load activity</p>';
    }
  }

  function wireEvents() {
    // Edit profile
    Utils.$("#profile-edit-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = Utils.$("#profile-save-btn");
      btn.disabled = true;
      btn.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Saving…';
      try {
        const body = {
          full_name: Utils.$("#profile-name").value.trim(),
          avatar_url: Utils.$("#profile-avatar-url").value.trim() || null,
        };
        await Api.updateProfile(body);
        Components.toast("Profile updated!", "success");
        // Refresh data in the profile card
        loadProfile();
        // Update sidebar/topbar names if applicable
        const user = Api.getUser();
        if (user) {
          user.name = body.full_name;
          user.full_name = body.full_name;
          Api.setUser(user);
        }
      } catch (err) {
        Components.toast(err.message || "Failed to update profile", "error");
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-save-line"></i> Save Changes';
      }
    });

    // Change password
    Utils.$("#password-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = Utils.$("#password-error");
      errEl.classList.add("hidden");

      const cur = Utils.$("#current-password").value;
      const next = Utils.$("#new-password").value;
      const confirm = Utils.$("#confirm-new-password").value;

      if (next !== confirm) {
        errEl.textContent = "New passwords do not match";
        errEl.classList.remove("hidden");
        return;
      }
      if (next.length < 8) {
        errEl.textContent = "Password must be at least 8 characters";
        errEl.classList.remove("hidden");
        return;
      }

      const btn = Utils.$("#password-save-btn");
      btn.disabled = true;
      btn.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Updating…';
      try {
        await Api.changePassword(cur, next);
        Components.toast("Password changed successfully!", "success");
        Utils.$("#password-form").reset();
      } catch (err) {
        errEl.textContent = err.message || "Failed to change password";
        errEl.classList.remove("hidden");
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-key-line"></i> Update Password';
      }
    });
  }

  return { render };
})();
