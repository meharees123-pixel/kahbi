const SUPPORTED_LANGUAGES = ["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"];
const UI_TEXTS = [
  "Home", "Restaurants", "Offers", "AI Search", "Partner With KABHI", "Blog", "Support", "Sign in", "Sign out",
  "Search", "Search restaurants and dishes", "Categories", "Popular near you", "View menu", "View all",
  "Add to cart", "Cart", "Your cart", "Continue shopping", "Proceed to checkout", "Checkout", "Place order",
  "Delivery address", "Payment method", "Order summary", "Subtotal", "Delivery fee", "Total", "QAR",
  "Orders", "Track order", "Order history", "Order status", "Profile", "Your Profile", "Settings",
  "Save changes", "Cancel", "Close", "Back", "Next", "Continue", "Loading…", "Please wait",
  "No results found", "Try another search", "Something went wrong. Please try again.", "Required",
  "Notifications", "Mark all as read", "View all notifications", "You're all caught up.",
  "Ask KABHI", "What are you craving?", "Find food", "Browse restaurants", "Popular categories",
  "Breakfast", "Lunch", "Dinner", "Dessert", "Drinks", "Vegetarian", "Vegan",
  "Delivery", "Pickup", "Enter your address", "Choose a delivery location", "Confirm order",
  "Order placed", "Restaurant is preparing your order", "Your order is on its way", "Delivered",
  "Terms", "Privacy", "Platform policies", "About KABHI", "Contact Us",
  "Language", "English", "Arabic", "Hindi", "Malayalam", "Tamil", "Urdu", "Filipino", "Nepali",
  "English (United States)", "Arabic (Qatar)", "Hindi (India)", "Malayalam (India)", "Tamil (India)",
  "Urdu (Pakistan)", "Filipino (Philippines)", "Nepali (Nepal)"
];
const UI_TEXT_SET = new Set(UI_TEXTS);

function createGoogleTranslationService({
  apiKey = process.env.GOOGLE_TRANSLATE_API_KEY || "",
  fetcher = globalThis.fetch,
  logger = console,
  cacheLimit = 5000
} = {}) {
  const cache = new Map();

  async function translate(language, requestedTexts) {
    if (!SUPPORTED_LANGUAGES.includes(language)) {
      const error = new Error("Select a supported language.");
      error.status = 400;
      error.expose = true;
      throw error;
    }
    if (!Array.isArray(requestedTexts) || requestedTexts.length > 100 ||
        requestedTexts.some((value) => typeof value !== "string" || !UI_TEXT_SET.has(value))) {
      const error = new Error("The translation request contains unsupported interface text.");
      error.status = 400;
      error.expose = true;
      throw error;
    }
    const texts = [...new Set(requestedTexts)];
    if (language === "en" || !texts.length) {
      return Object.fromEntries(texts.map((value) => [value, value]));
    }
    const result = {};
    const pending = [];
    for (const source of texts) {
      const key = `${language}:${source}`;
      if (cache.has(key)) result[source] = cache.get(key);
      else pending.push(source);
    }
    if (!pending.length) return result;
    if (!apiKey) {
      const error = new Error("Google Cloud Translation is not configured.");
      error.status = 503;
      error.expose = true;
      error.code = "TRANSLATION_NOT_CONFIGURED";
      throw error;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetcher(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: pending, source: "en", target: language, format: "text" }),
        signal: controller.signal
      });
      if (!response.ok) {
        logger.error("Google Cloud Translation request failed.", { status: response.status });
        const error = new Error("Google Cloud Translation could not translate the interface. Please try again.");
        error.status = 502;
        error.expose = true;
        throw error;
      }
      const payload = await response.json();
      const translated = payload?.data?.translations;
      if (!Array.isArray(translated) || translated.length !== pending.length ||
          translated.some((entry) => typeof entry?.translatedText !== "string")) {
        const error = new Error("Google Cloud Translation returned an invalid response.");
        error.status = 502;
        error.expose = true;
        throw error;
      }
      pending.forEach((source, index) => {
        const value = translated[index].translatedText;
        result[source] = value;
        cache.set(`${language}:${source}`, value);
      });
      while (cache.size > cacheLimit) cache.delete(cache.keys().next().value);
      return result;
    } catch (error) {
      if (error.name === "AbortError") {
        const timeoutError = new Error("Google Cloud Translation timed out. Please try again.");
        timeoutError.status = 504;
        timeoutError.expose = true;
        throw timeoutError;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  return { translate };
}

function createSearchTranslationService({
  apiKey = process.env.GOOGLE_TRANSLATE_API_KEY || "",
  fetcher = globalThis.fetch,
  logger = console,
  cacheLimit = 5000
} = {}) {
  const cache = new Map();
  async function translateToEnglish(text, sourceLanguage) {
    const source = String(text || "").trim().slice(0, 500);
    if (!source || sourceLanguage === "en") {
      return { text: source, sourceLanguage: sourceLanguage || "en", configured: true, translated: false };
    }
    if (!SUPPORTED_LANGUAGES.includes(sourceLanguage)) {
      const error = new Error("Select a supported search language.");
      error.status = 400;
      throw error;
    }
    const cacheKey = `${sourceLanguage}:${source}`;
    if (cache.has(cacheKey)) {
      return { text: cache.get(cacheKey), sourceLanguage, configured: true, translated: true };
    }
    if (!apiKey) {
      logger.warn("Search translation is not configured; using the original query.", { sourceLanguage });
      return { text: source, sourceLanguage, configured: false, translated: false };
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetcher(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: source, source: sourceLanguage, target: "en", format: "text" }),
        signal: controller.signal
      });
      if (!response.ok) {
        const error = new Error("Search translation provider rejected the request.");
        error.status = 502;
        error.code = "SEARCH_TRANSLATION_PROVIDER_FAILED";
        throw error;
      }
      const payload = await response.json();
      const translated = payload?.data?.translations?.[0]?.translatedText;
      if (typeof translated !== "string" || !translated.trim()) {
        const error = new Error("Search translation provider returned an invalid response.");
        error.status = 502;
        error.code = "SEARCH_TRANSLATION_INVALID_RESPONSE";
        throw error;
      }
      cache.set(cacheKey, translated.trim());
      while (cache.size > cacheLimit) cache.delete(cache.keys().next().value);
      return { text: translated.trim(), sourceLanguage, configured: true, translated: true };
    } catch (error) {
      if (error.name === "AbortError") {
        const timeoutError = new Error("Search translation timed out.");
        timeoutError.status = 504;
        timeoutError.code = "SEARCH_TRANSLATION_TIMEOUT";
        throw timeoutError;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
  return { translateToEnglish };
}

module.exports = {
  SUPPORTED_LANGUAGES,
  UI_TEXTS,
  createGoogleTranslationService,
  createSearchTranslationService
};
