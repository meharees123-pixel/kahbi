const crypto = require("crypto");

const EVENT_TYPES = new Set([
  "page_view", "ai_search", "search_no_result", "ai_chat_opened", "ai_chat_message_sent",
  "ai_chat_recommendation_generated", "ai_chat_restaurant_clicked", "ai_chat_menu_clicked",
  "ai_chat_add_to_cart", "ai_chat_order_completed", "restaurant_view", "restaurant_menu_open",
  "restaurant_favorited", "restaurant_shared", "restaurant_called", "restaurant_whatsapp_clicked",
  "menu_item_view", "menu_item_add_to_cart", "menu_item_remove_from_cart",
  "menu_item_quantity_increase", "menu_item_quantity_decrease", "menu_item_ordered",
  "cart_opened", "cart_item_added", "cart_item_removed", "checkout_started",
  "checkout_completed", "order_completed", "marketplace_visited", "for_restaurants_visited",
  "pricing_viewed", "book_demo_clicked", "contact_sales_clicked",
  "restaurant_registration_started", "restaurant_registration_completed"
]);

const METADATA_FIELDS = new Set([
  "restaurantId", "menuItemId", "source", "category", "responseType",
  "recommendationCount", "responseTimeMs", "tokensUsed", "resultsCount", "successful"
]);

function normalizeAnalyticsEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return null;
  if (typeof event.eventType !== "string" || !EVENT_TYPES.has(event.eventType)) return null;
  if (typeof event.sessionId !== "string" || !/^[a-f\d-]{32,36}$/i.test(event.sessionId)) return null;

  const metadata = {};
  if (event.metadata && typeof event.metadata === "object" && !Array.isArray(event.metadata)) {
    for (const [key, value] of Object.entries(event.metadata)) {
      if (!METADATA_FIELDS.has(key)) continue;
      if (typeof value === "boolean") {
        metadata[key] = value;
      } else if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
        metadata[key] = Math.min(value, 1_000_000_000);
      } else if (typeof value === "string" && value.length <= 100 && /^[a-z\d_-]*$/i.test(value)) {
        metadata[key] = value;
      }
    }
  }

  const page = typeof event.page === "string" && event.page.startsWith("/")
    ? event.page.split(/[?#]/, 1)[0].replace(/\/{2,}/g, "/").slice(0, 200)
    : "/";
  return { eventType: event.eventType, sessionId: event.sessionId, page: page || "/", metadata };
}

function hashAnalyticsUserId(userId, secret = process.env.ANALYTICS_USER_HASH_SECRET || process.env.JWT_SECRET) {
  if (!userId || !secret) return null;
  return crypto.createHmac("sha256", secret).update(String(userId)).digest("hex");
}

function classifyDevice(userAgent = "") {
  const ua = userAgent.toLowerCase();
  const deviceType = /tablet|ipad/.test(ua) ? "tablet" : /mobile|iphone|android/.test(ua) ? "mobile" : "desktop";
  const browser = /edg\//.test(ua) ? "Edge" : /firefox\//.test(ua) ? "Firefox" :
    /chrome\//.test(ua) ? "Chrome" : /safari\//.test(ua) ? "Safari" : "Other";
  const os = /windows/.test(ua) ? "Windows" : /iphone|ipad|ios/.test(ua) ? "iOS" :
    /android/.test(ua) ? "Android" : /mac os/.test(ua) ? "macOS" : /linux/.test(ua) ? "Linux" : "Other";
  return { deviceType, browser, os };
}

module.exports = { EVENT_TYPES, normalizeAnalyticsEvent, hashAnalyticsUserId, classifyDevice };
