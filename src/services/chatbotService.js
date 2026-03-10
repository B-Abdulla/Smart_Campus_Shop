const pool = require("../database/connection");

class ChatbotService {
  /* ── Intent detection ─────────────────────────────── */
  static detectIntent(message) {
    const msg = message.toLowerCase().trim();

    // Greeting
    if (
      /^(hi|hello|hey|hola|yo|sup|good\s*(morning|afternoon|evening)|howdy|greetings)/i.test(
        msg,
      )
    )
      return { intent: "greeting" };

    // Help / what can you do
    if (
      /\b(help|what can you|what do you|commands|menu|options|how to use)\b/i.test(
        msg,
      )
    )
      return { intent: "help" };

    // Thank you / bye
    if (
      /\b(thanks?|thank\s*you|bye|goodbye|see\s*you|take\s*care)\b/i.test(msg)
    )
      return { intent: "farewell" };

    // Shop status — which shops are open/closed
    if (
      /\b(shop|store|stall).*(open|close|status|available|hour)/i.test(msg) ||
      /\b(open|close).*(shop|store|stall)/i.test(msg) ||
      /which.*(shop|store).*(open|close)/i.test(msg) ||
      /\b(is|are).*(shop|store).*(open|close)/i.test(msg)
    )
      return { intent: "shop_status" };

    // List all shops
    if (
      /\b(list|show|all|how many)\b.*\b(shop|store|stall)s?\b/i.test(msg) ||
      /\b(shop|store|stall)s?\b.*\b(list|available|there)\b/i.test(msg)
    )
      return { intent: "list_shops" };

    // Specific shop info
    if (
      /\b(about|info|details?|tell me about)\b.*\b(shop|store|kirana|bakery|canteen|fruit)/i.test(
        msg,
      )
    )
      return { intent: "shop_info", query: msg };

    // Search product
    if (
      /\b(find|search|look|looking for|where|do you have|got any|have|is there|show me)\b/i.test(
        msg,
      )
    )
      return {
        intent: "search_product",
        query: msg
          .replace(
            /\b(find|search|look for|looking for|where\s*(can|do)?\s*i?\s*(get|find|buy)?|do you have|got any|have|is there|show me|any)\b/gi,
            "",
          )
          .trim(),
      };

    // Price query
    if (
      /\b(price|cost|how much|rate|pricing|expensive|cheap|afford)\b/i.test(msg)
    )
      return {
        intent: "price_query",
        query: msg
          .replace(
            /\b(what('s| is| are)?\s*the\s*)?price\s*(of|for)?|how much\s*(is|does|for|are)?|cost\s*(of|for)?|rate\s*(of|for)?/gi,
            "",
          )
          .trim(),
      };

    // Stock / availability
    if (
      /\b(stock|availab|in stock|out of stock|low stock|restock|left)\b/i.test(
        msg,
      )
    )
      return { intent: "stock_check", query: msg };

    // Low stock alerts
    if (
      /\b(low stock|running low|running out|almost out|alert|restock|need.*(restock|refill))\b/i.test(
        msg,
      )
    )
      return { intent: "low_stock" };

    // Category / what do you sell
    if (/\b(categor|what.*sell|types?\s*(of)?|kind|variety|range)\b/i.test(msg))
      return { intent: "categories", query: msg };

    // Trending / popular / featured
    if (
      /\b(trending|popular|best\s*sell|featured|hot|top|most\s*viewed|recommend)\b/i.test(
        msg,
      )
    )
      return { intent: "trending" };

    // Cheapest / most expensive
    if (/\b(cheap|lowest|budget|affordable|bargain|inexpensive)\b/i.test(msg))
      return { intent: "cheapest", query: msg };
    if (
      /\b(expensive|costl|highest\s*price|pric(iest|ey)|premium)\b/i.test(msg)
    )
      return { intent: "most_expensive", query: msg };

    // Comparison
    if (/\bcompar/i.test(msg)) return { intent: "compare", query: msg };

    // Dashboard / stats / summary
    if (
      /\b(stats?|statistics?|summary|overview|dashboard|report|total|count)\b/i.test(
        msg,
      )
    )
      return { intent: "stats" };

    // Fallback — try product search
    return { intent: "search_product", query: msg };
  }

  /* ── Process message ──────────────────────────────── */
  static async processMessage(message, userId) {
    const { intent, query } = this.detectIntent(message);

    try {
      switch (intent) {
        case "greeting":
          return this.handleGreeting();
        case "help":
          return this.handleHelp();
        case "farewell":
          return this.handleFarewell();
        case "shop_status":
          return await this.handleShopStatus();
        case "list_shops":
          return await this.handleListShops();
        case "shop_info":
          return await this.handleShopInfo(query);
        case "search_product":
          return await this.handleSearchProduct(query);
        case "price_query":
          return await this.handlePriceQuery(query);
        case "stock_check":
          return await this.handleStockCheck(query);
        case "low_stock":
          return await this.handleLowStock();
        case "categories":
          return await this.handleCategories(query);
        case "trending":
          return await this.handleTrending();
        case "cheapest":
          return await this.handleCheapest(query);
        case "most_expensive":
          return await this.handleMostExpensive(query);
        case "stats":
          return await this.handleStats();
        default:
          return this.handleDefault();
      }
    } catch (err) {
      console.error("Chatbot error:", err);
      return {
        message:
          "Sorry, something went wrong while processing your request. Please try again!",
        type: "error",
      };
    }
  }

  /* ── Handlers ──────────────────────────────────────── */
  static handleGreeting() {
    const greetings = [
      "Hey there! 👋 I'm your Smart Campus assistant. Ask me about shops, products, prices, or stock availability!",
      "Hello! 🙌 Welcome to Smart Campus! I can help you find products, check prices, or see which shops are open. What do you need?",
      'Hi! 😊 I\'m here to help you navigate campus shops. Try asking me things like "which shops are open?" or "find coffee"',
    ];
    return {
      message: greetings[Math.floor(Math.random() * greetings.length)],
      type: "text",
    };
  }

  static handleHelp() {
    return {
      message:
        `🤖 **Here's what I can help you with:**\n\n` +
        `🏪 **Shops** — "Which shops are open?" / "Tell me about the bakery"\n` +
        `🔍 **Find Products** — "Find coffee" / "Do you have biscuits?"\n` +
        `💰 **Prices** — "Price of Maggi" / "How much is coffee?"\n` +
        `📦 **Stock** — "Is Coca Cola in stock?" / "What's running low?"\n` +
        `🔥 **Trending** — "What's popular?" / "Show trending items"\n` +
        `💸 **Budget** — "Show cheapest snacks" / "Most expensive items"\n` +
        `📊 **Stats** — "Give me a summary" / "Campus stats"\n` +
        `📂 **Categories** — "What categories are available?"\n\n` +
        `Just type naturally — I'll understand! 😊`,
      type: "help",
    };
  }

  static handleFarewell() {
    const byes = [
      "Goodbye! 👋 Come back anytime you need help!",
      "See you later! 😊 Happy shopping on campus!",
      "Bye! Have a great day! 🌟",
    ];
    return {
      message: byes[Math.floor(Math.random() * byes.length)],
      type: "text",
    };
  }

  static handleDefault() {
    return {
      message:
        "🤔 I'm not sure I understood that. Try asking about **shops**, **products**, **prices**, or **stock**. Type **help** to see what I can do!",
      type: "text",
    };
  }

  static async handleShopStatus() {
    const [shops] = await pool.query(
      "SELECT id, name, is_open, opening_time, closing_time FROM shops ORDER BY sort_order",
    );
    const open = shops.filter((s) => s.is_open);
    const closed = shops.filter((s) => !s.is_open);

    let msg = `🏪 **Shop Status** (${open.length}/${shops.length} open)\n\n`;
    if (open.length) {
      msg += `✅ **Open Now:**\n`;
      open.forEach((s) => {
        msg += `  • ${s.name}\n`;
      });
    }
    if (closed.length) {
      msg += `\n❌ **Closed:**\n`;
      closed.forEach((s) => {
        msg += `  • ${s.name}\n`;
      });
    }
    return { message: msg.trim(), type: "shop_status", data: shops };
  }

  static async handleListShops() {
    const [shops] = await pool.query(`
      SELECT s.*, 
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as total_products,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'in_stock') as in_stock
      FROM shops s ORDER BY s.sort_order
    `);

    let msg = `🏪 **Campus Shops** (${shops.length} total)\n\n`;
    shops.forEach((s) => {
      const status = s.is_open ? "🟢 Open" : "🔴 Closed";
      msg += `**${s.name}** — ${status}\n`;
      msg += `  📦 ${s.total_products} products · ✅ ${s.in_stock} in stock\n`;
      if (s.location) msg += `  📍 ${s.location}\n`;
      msg += `\n`;
    });
    return { message: msg.trim(), type: "shops", data: shops };
  }

  static async handleShopInfo(query) {
    // Extract potential shop name keywords
    const keywords = query
      .replace(/\b(about|info|details?|tell me|the|shop|store)\b/gi, "")
      .trim();
    const [shops] = await pool.query(
      `SELECT s.*, 
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id) as total_products,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'in_stock') as in_stock,
        (SELECT COUNT(*) FROM products p WHERE p.shop_id = s.id AND p.availability_status = 'low_stock') as low_stock
       FROM shops s WHERE s.name LIKE ? OR s.description LIKE ? ORDER BY s.sort_order LIMIT 1`,
      [`%${keywords}%`, `%${keywords}%`],
    );

    if (!shops.length) {
      return {
        message: `🔍 I couldn't find a shop matching "${keywords}". Try "list shops" to see all available shops.`,
        type: "text",
      };
    }

    const s = shops[0];
    const status = s.is_open ? "🟢 Open" : "🔴 Closed";
    let msg = `🏪 **${s.name}** ${status}\n\n`;
    if (s.description) msg += `${s.description}\n\n`;
    msg += `📦 **${s.total_products}** products · ✅ **${s.in_stock}** in stock · ⚠️ **${s.low_stock}** low stock\n`;
    if (s.location) msg += `📍 Location: ${s.location}\n`;
    if (s.opening_time && s.closing_time)
      msg += `🕐 Hours: ${s.opening_time} – ${s.closing_time}\n`;

    return { message: msg.trim(), type: "shop_info", data: s };
  }

  static async handleSearchProduct(query) {
    if (!query || query.length < 2) {
      return {
        message:
          '🔍 What product are you looking for? Try something like **"find coffee"** or **"do you have biscuits?"**',
        type: "text",
      };
    }
    const cleanQuery = query
      .replace(
        /\b(product|item|thing|a|an|the|some|any|me|please|can|i|get|buy)\b/gi,
        "",
      )
      .trim();
    if (cleanQuery.length < 2) {
      return {
        message:
          '🔍 Could you be more specific? Try naming a product like **"Maggi"**, **"coffee"**, or **"chips"**.',
        type: "text",
      };
    }

    const [products] = await pool.query(
      `SELECT p.*, s.name as shop_name, s.is_open as shop_is_open, c.name as category_name
       FROM products p
       JOIN shops s ON p.shop_id = s.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?
       ORDER BY p.availability_status = 'in_stock' DESC, p.name ASC
       LIMIT 8`,
      [`%${cleanQuery}%`, `%${cleanQuery}%`, `%${cleanQuery}%`],
    );

    if (!products.length) {
      return {
        message: `😕 No products found for "${cleanQuery}". Try a different search term or ask me to **list categories**.`,
        type: "text",
      };
    }

    let msg = `🔍 **Found ${products.length} result${products.length > 1 ? "s" : ""} for "${cleanQuery}":**\n\n`;
    products.forEach((p) => {
      const status =
        p.availability_status === "in_stock"
          ? "✅"
          : p.availability_status === "low_stock"
            ? "⚠️"
            : "❌";
      msg += `${status} **${p.name}** — ₹${parseFloat(p.price).toFixed(0)}\n`;
      msg += `  🏪 ${p.shop_name} · ${p.category_name || "Uncategorized"}\n`;
      if (p.availability_status === "out_of_stock")
        msg += `  ❌ Out of stock\n`;
      else if (p.availability_status === "low_stock")
        msg += `  ⚠️ Low stock (${p.stock} left)\n`;
      msg += `\n`;
    });
    return { message: msg.trim(), type: "products", data: products };
  }

  static async handlePriceQuery(query) {
    const cleanQuery = query
      .replace(
        /\b(of|for|the|a|an|is|are|what|how|much|price|cost|rate|does|it)\b/gi,
        "",
      )
      .trim();
    if (cleanQuery.length < 2) {
      return {
        message:
          '💰 Which product\'s price would you like to know? Try **"price of Maggi"** or **"how much is coffee?"**',
        type: "text",
      };
    }

    const [products] = await pool.query(
      `SELECT p.name, p.price, p.previous_price, p.availability_status, p.stock, s.name as shop_name
       FROM products p
       JOIN shops s ON p.shop_id = s.id
       WHERE p.name LIKE ?
       ORDER BY p.name LIMIT 5`,
      [`%${cleanQuery}%`],
    );

    if (!products.length) {
      return {
        message: `💰 No product found matching "${cleanQuery}". Try the exact name or use **"find ${cleanQuery}"** to search.`,
        type: "text",
      };
    }

    let msg = `💰 **Price${products.length > 1 ? "s" : ""}:**\n\n`;
    products.forEach((p) => {
      const price = parseFloat(p.price).toFixed(0);
      msg += `**${p.name}** — ₹${price}\n`;
      if (
        p.previous_price &&
        parseFloat(p.previous_price) !== parseFloat(p.price)
      ) {
        const prev = parseFloat(p.previous_price).toFixed(0);
        const diff = parseFloat(p.price) - parseFloat(p.previous_price);
        const arrow = diff < 0 ? "📉 Dropped" : "📈 Increased";
        msg += `  ${arrow} from ₹${prev}\n`;
      }
      msg += `  🏪 ${p.shop_name} · ${p.availability_status === "in_stock" ? "✅ In stock" : p.availability_status === "low_stock" ? "⚠️ Low stock" : "❌ Out of stock"}\n\n`;
    });
    return { message: msg.trim(), type: "prices", data: products };
  }

  static async handleStockCheck(query) {
    const cleanQuery = query
      .replace(
        /\b(stock|status|check|availability|available|is|in|out|of|the|a|an|left|how|much|many)\b/gi,
        "",
      )
      .trim();
    if (cleanQuery.length < 2) {
      // General stock overview
      const [[{ total, inStock, lowStock, outOfStock }]] = await pool.query(`
        SELECT COUNT(*) as total,
          SUM(availability_status = 'in_stock') as inStock,
          SUM(availability_status = 'low_stock') as lowStock,
          SUM(availability_status = 'out_of_stock') as outOfStock
        FROM products
      `);
      return {
        message: `📦 **Stock Overview:**\n\n✅ In Stock: **${inStock}** products\n⚠️ Low Stock: **${lowStock}** products\n❌ Out of Stock: **${outOfStock}** products\n\n📊 Total: **${total}** products`,
        type: "stock",
      };
    }

    const [products] = await pool.query(
      `SELECT p.name, p.stock, p.availability_status, p.low_stock_threshold, s.name as shop_name
       FROM products p JOIN shops s ON p.shop_id = s.id
       WHERE p.name LIKE ? ORDER BY p.name LIMIT 5`,
      [`%${cleanQuery}%`],
    );

    if (!products.length) {
      return {
        message: `📦 No product found matching "${cleanQuery}".`,
        type: "text",
      };
    }

    let msg = `📦 **Stock Status:**\n\n`;
    products.forEach((p) => {
      const emoji =
        p.availability_status === "in_stock"
          ? "✅"
          : p.availability_status === "low_stock"
            ? "⚠️"
            : "❌";
      const label = p.availability_status
        .replace(/_/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase());
      msg += `${emoji} **${p.name}** — ${p.stock} units (${label})\n`;
      msg += `  🏪 ${p.shop_name}\n\n`;
    });
    return { message: msg.trim(), type: "stock", data: products };
  }

  static async handleLowStock() {
    const [products] = await pool.query(`
      SELECT p.name, p.stock, p.availability_status, s.name as shop_name
      FROM products p JOIN shops s ON p.shop_id = s.id
      WHERE p.availability_status IN ('low_stock', 'out_of_stock')
      ORDER BY p.stock ASC LIMIT 10
    `);

    if (!products.length) {
      return {
        message: "🎉 Great news! All products are well-stocked right now!",
        type: "text",
      };
    }

    let msg = `⚠️ **Low Stock / Out of Stock Items** (${products.length}):\n\n`;
    products.forEach((p) => {
      const emoji = p.stock === 0 ? "❌" : "⚠️";
      msg += `${emoji} **${p.name}** — ${p.stock} left\n`;
      msg += `  🏪 ${p.shop_name}\n\n`;
    });
    return { message: msg.trim(), type: "low_stock", data: products };
  }

  static async handleCategories(query) {
    const [categories] = await pool.query(`
      SELECT c.name, c.id, s.name as shop_name,
        (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as product_count
      FROM categories c
      JOIN shops s ON c.shop_id = s.id
      ORDER BY s.sort_order, c.sort_order
    `);

    if (!categories.length) {
      return { message: "📂 No categories found.", type: "text" };
    }

    // Group by shop
    const byShop = {};
    categories.forEach((c) => {
      if (!byShop[c.shop_name]) byShop[c.shop_name] = [];
      byShop[c.shop_name].push(c);
    });

    let msg = `📂 **Product Categories:**\n\n`;
    for (const [shop, cats] of Object.entries(byShop)) {
      msg += `🏪 **${shop}:**\n`;
      cats.forEach((c) => {
        msg += `  • ${c.name} (${c.product_count} items)\n`;
      });
      msg += `\n`;
    }
    return { message: msg.trim(), type: "categories", data: categories };
  }

  static async handleTrending() {
    const [products] = await pool.query(`
      SELECT p.name, p.price, p.view_count, p.availability_status, p.image_url,
             s.name as shop_name, c.name as category_name
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_trending = 1 OR p.view_count > 0
      ORDER BY p.is_trending DESC, p.view_count DESC
      LIMIT 8
    `);

    if (!products.length) {
      return {
        message:
          "🔥 No trending products yet. Browse around and products will start trending!",
        type: "text",
      };
    }

    let msg = `🔥 **Trending on Campus:**\n\n`;
    products.forEach((p, i) => {
      const medal =
        i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`;
      msg += `${medal} **${p.name}** — ₹${parseFloat(p.price).toFixed(0)}\n`;
      msg += `  🏪 ${p.shop_name} · 👁️ ${p.view_count || 0} views\n\n`;
    });
    return { message: msg.trim(), type: "trending", data: products };
  }

  static async handleCheapest(query) {
    const cleanQuery = query
      .replace(
        /\b(cheap|cheapest|lowest|budget|affordable|bargain|inexpensive|show|me|the|most|find|price)\b/gi,
        "",
      )
      .trim();
    let whereClause = "";
    const params = [];
    if (cleanQuery.length > 2) {
      whereClause = "AND (p.name LIKE ? OR c.name LIKE ?)";
      params.push(`%${cleanQuery}%`, `%${cleanQuery}%`);
    }

    const [products] = await pool.query(
      `SELECT p.name, p.price, p.availability_status, s.name as shop_name, c.name as category_name
       FROM products p
       JOIN shops s ON p.shop_id = s.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.availability_status != 'out_of_stock' ${whereClause}
       ORDER BY p.price ASC LIMIT 8`,
      params,
    );

    if (!products.length) {
      return {
        message: "💸 No products found. Try a broader search!",
        type: "text",
      };
    }

    let msg = `💸 **Most Affordable${cleanQuery.length > 2 ? ` "${cleanQuery}"` : ""} Items:**\n\n`;
    products.forEach((p, i) => {
      msg += `${i + 1}. **${p.name}** — ₹${parseFloat(p.price).toFixed(0)}\n`;
      msg += `  🏪 ${p.shop_name}\n\n`;
    });
    return { message: msg.trim(), type: "prices", data: products };
  }

  static async handleMostExpensive(query) {
    const cleanQuery = query
      .replace(
        /\b(expensive|costl|highest|pric(iest|ey)|premium|show|me|the|most|find|price)\b/gi,
        "",
      )
      .trim();
    let whereClause = "";
    const params = [];
    if (cleanQuery.length > 2) {
      whereClause = "AND (p.name LIKE ? OR c.name LIKE ?)";
      params.push(`%${cleanQuery}%`, `%${cleanQuery}%`);
    }

    const [products] = await pool.query(
      `SELECT p.name, p.price, p.availability_status, s.name as shop_name, c.name as category_name
       FROM products p
       JOIN shops s ON p.shop_id = s.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE 1=1 ${whereClause}
       ORDER BY p.price DESC LIMIT 8`,
      params,
    );

    if (!products.length) {
      return { message: "💎 No products found.", type: "text" };
    }

    let msg = `💎 **Premium Items${cleanQuery.length > 2 ? ` "${cleanQuery}"` : ""}:**\n\n`;
    products.forEach((p, i) => {
      msg += `${i + 1}. **${p.name}** — ₹${parseFloat(p.price).toFixed(0)}\n`;
      msg += `  🏪 ${p.shop_name}\n\n`;
    });
    return { message: msg.trim(), type: "prices", data: products };
  }

  static async handleStats() {
    const [[shopStats]] = await pool.query(`
      SELECT COUNT(*) as total, SUM(is_open = 1) as open_shops FROM shops
    `);
    const [[prodStats]] = await pool.query(`
      SELECT COUNT(*) as total,
        SUM(availability_status = 'in_stock') as in_stock,
        SUM(availability_status = 'low_stock') as low_stock,
        SUM(availability_status = 'out_of_stock') as out_of_stock
      FROM products
    `);
    const [[priceStats]] = await pool.query(`
      SELECT ROUND(AVG(price), 0) as avg_price, ROUND(MIN(price), 0) as min_price, ROUND(MAX(price), 0) as max_price
      FROM products
    `);

    const msg =
      `📊 **Campus Overview:**\n\n` +
      `🏪 **Shops:** ${shopStats.total} total · ${shopStats.open_shops} open now\n\n` +
      `📦 **Products:** ${prodStats.total} total\n` +
      `  ✅ In Stock: ${prodStats.in_stock}\n` +
      `  ⚠️ Low Stock: ${prodStats.low_stock}\n` +
      `  ❌ Out of Stock: ${prodStats.out_of_stock}\n\n` +
      `💰 **Prices:**\n` +
      `  Avg: ₹${priceStats.avg_price} · Min: ₹${priceStats.min_price} · Max: ₹${priceStats.max_price}`;

    return { message: msg, type: "stats" };
  }
}

module.exports = ChatbotService;
