/* ═══════════════════════════════════════════════════════════
   CHATBOT — AI Campus Assistant Widget
   ═══════════════════════════════════════════════════════════ */

const Chatbot = (() => {
  let isOpen = false;
  let isLoading = false;
  const messages = [];

  /* ── Format markdown-like text to HTML ─────────────── */
  function formatMessage(text) {
    return text
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br>");
  }

  /* ── Add a message to the chat ─────────────────────── */
  function addMessage(content, sender = "bot") {
    messages.push({ content, sender, time: new Date() });
    renderMessages();
  }

  function renderMessages() {
    const container = document.getElementById("chat-messages");
    if (!container) return;

    container.innerHTML = messages
      .map(
        (m) => `
      <div class="chat-msg chat-msg-${m.sender}">
        ${m.sender === "bot" ? '<div class="chat-msg-avatar"><i class="ri-robot-2-line"></i></div>' : ""}
        <div class="chat-msg-bubble ${m.sender === "user" ? "chat-msg-user-bubble" : "chat-msg-bot-bubble"}">
          ${m.sender === "bot" ? formatMessage(m.content) : Utils.escapeHtml(m.content)}
        </div>
      </div>
    `,
      )
      .join("");

    // Scroll to bottom
    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
  }

  /* ── Show typing indicator ─────────────────────────── */
  function showTyping() {
    const container = document.getElementById("chat-messages");
    if (!container) return;
    const typing = document.createElement("div");
    typing.className = "chat-msg chat-msg-bot";
    typing.id = "chat-typing";
    typing.innerHTML = `
      <div class="chat-msg-avatar"><i class="ri-robot-2-line"></i></div>
      <div class="chat-msg-bubble chat-msg-bot-bubble chat-typing-bubble">
        <div class="chat-typing-dots"><span></span><span></span><span></span></div>
      </div>`;
    container.appendChild(typing);
    container.scrollTop = container.scrollHeight;
  }

  function hideTyping() {
    const el = document.getElementById("chat-typing");
    if (el) el.remove();
  }

  /* ── Send message to backend ───────────────────────── */
  async function sendMessage(text) {
    if (!text.trim() || isLoading) return;
    addMessage(text, "user");
    isLoading = true;
    showTyping();

    try {
      const res = await fetch("/api/chat/message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(localStorage.getItem("accessToken")
            ? { Authorization: `Bearer ${localStorage.getItem("accessToken")}` }
            : {}),
        },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      hideTyping();
      if (data.data && data.data.message) {
        addMessage(data.data.message, "bot");
      } else if (data.error) {
        addMessage("Sorry, something went wrong. Please try again!", "bot");
      }
    } catch (err) {
      hideTyping();
      addMessage(
        "⚠️ Network error. Please check your connection and try again.",
        "bot",
      );
    } finally {
      isLoading = false;
    }
  }

  /* ── Toggle chat window ────────────────────────────── */
  function toggle() {
    isOpen = !isOpen;
    const panel = document.getElementById("chat-panel");
    const fab = document.getElementById("chat-fab");
    if (!panel || !fab) return;

    if (isOpen) {
      panel.classList.remove("hidden");
      panel.classList.add("chat-panel-open");
      fab.classList.add("chat-fab-active");
      // Focus input
      const input = document.getElementById("chat-input");
      if (input) setTimeout(() => input.focus(), 300);
      // Show welcome message if first open
      if (messages.length === 0) {
        addMessage(
          "👋 **Hi! I'm your Smart Campus Assistant.**\n\nI can help you with:\n🏪 Shop info & status\n🔍 Finding products\n💰 Price checks\n📦 Stock availability\n🔥 Trending items\n\nJust type your question below!",
          "bot",
        );
      }
    } else {
      panel.classList.remove("chat-panel-open");
      fab.classList.remove("chat-fab-active");
      setTimeout(() => panel.classList.add("hidden"), 300);
    }
  }

  function close() {
    if (isOpen) toggle();
  }

  /* ── Quick action chips ────────────────────────────── */
  function quickAction(text) {
    const input = document.getElementById("chat-input");
    if (input) input.value = "";
    sendMessage(text);
  }

  /* ── Init: wire up events ──────────────────────────── */
  function init() {
    const fab = document.getElementById("chat-fab");
    const closeBtn = document.getElementById("chat-close");
    const form = document.getElementById("chat-form");
    const input = document.getElementById("chat-input");

    if (fab) fab.addEventListener("click", toggle);
    if (closeBtn) closeBtn.addEventListener("click", close);

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = input.value.trim();
        if (val) {
          sendMessage(val);
          input.value = "";
        }
      });
    }

    // Close on Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen) close();
    });
  }

  // Auto-init when DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  return { toggle, close, quickAction, sendMessage };
})();
