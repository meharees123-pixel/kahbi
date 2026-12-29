const { classifyDevice } = require("./analytics");
const { normalizeAssistantQuery, redactAssistantQuery } = require("./assistant-search");
const {
  classifySearchIntent,
  extractRestaurantSearchTerm,
  mergeSearchIntent,
  normalizeFoodText
} = require("./food-search");

const SEARCH_LANGUAGES = new Set(["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"]);
const SEARCH_INTENTS = new Set([
  "FOOD_SEARCH",
  "DISH_SEARCH",
  "RESTAURANT_SEARCH",
  "CUISINE_SEARCH",
  "LOCATION_SEARCH",
  "BUDGET_SEARCH",
  "HEALTHY_SEARCH",
  "DELIVERY_SEARCH",
  "OFFERS_SEARCH",
  "RECOMMENDATION",
  "SUPPORT",
  "MARKETPLACE",
  "RESTAURANT_REGISTRATION",
  "ORDER_TRACKING",
  "REFUND",
  "CATERING",
  "FAMILY_DINING",
  "VOICE_SEARCH"
]);

function normalizeSearchQuery(query) {
  return String(query || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function detectLanguage(query, requestedLanguage = "") {
  const text = String(query || "");
  if (/\p{Script=Malayalam}/u.test(text)) return "ml";
  if (/\p{Script=Tamil}/u.test(text)) return "ta";
  if (/\p{Script=Devanagari}/u.test(text)) {
    return /\b(छ|छैन|लाई|बाट|को)\b/u.test(text) ? "ne" : "hi";
  }
  if (/\p{Script=Arabic}/u.test(text)) {
    return /\b(ہے|ہیں|کا|کی|کے|کو|سے|نہیں)\b/u.test(text) ? "ur" : "ar";
  }
  const normalized = normalizeFoodText(text);
  if (/\b(ako|ikaw|siya|natin|kayo|saan|gusto ko|masarap|pagkain)\b/.test(normalized)) return "fil";
  return SEARCH_LANGUAGES.has(requestedLanguage) ? requestedLanguage : "en";
}

function detectSearchIntent(query, { source = "" } = {}) {
  const normalizedQuery = normalizeFoodText(query);
  const normalizedSource = String(source || "").toLowerCase();
  const intent = mergeSearchIntent(query);
  const baseIntent = classifySearchIntent(query, intent);
  let detectedIntent = "FOOD_SEARCH";
  let confidence = baseIntent.confidence;

  if (/\b(refund|money back|charged twice|duplicate charge)\b/.test(normalizedQuery)) {
    detectedIntent = "REFUND";
    confidence = 0.94;
  } else if (/\b(track|tracking|where is|status of)\b.{0,35}\b(order|delivery)\b|\border status\b/.test(normalizedQuery)) {
    detectedIntent = "ORDER_TRACKING";
    confidence = 0.91;
  } else if (/\b(customer support|contact support|help center|support ticket|complaint)\b/.test(normalizedQuery)) {
    detectedIntent = "SUPPORT";
    confidence = 0.91;
  } else if (/\b(marketplace|how does kabhi work|about kabhi)\b/.test(normalizedQuery)) {
    detectedIntent = "MARKETPLACE";
    confidence = 0.9;
  } else if (/\b(register|registration|join|onboard|sign up)\b.{0,40}\b(restaurant|partner|business)\b|\b(restaurant|partner) registration\b/.test(normalizedQuery)) {
    detectedIntent = "RESTAURANT_REGISTRATION";
    confidence = 0.9;
  } else if (/\b(catering|catered|cater for|large event|event catering)\b/.test(normalizedQuery)) {
    detectedIntent = "CATERING";
    confidence = 0.88;
  } else if (/\b(delivery|deliver to|pickup|pick up)\b/.test(normalizedQuery)) {
    detectedIntent = "DELIVERY_SEARCH";
    confidence = 0.86;
  } else if (intent.promotionSearch) {
    detectedIntent = "OFFERS_SEARCH";
    confidence = baseIntent.confidence;
  } else if (intent.groupType === "FAMILY" || intent.groupType === "KIDS") {
    detectedIntent = "FAMILY_DINING";
    confidence = 0.86;
  } else if (intent.dietaryTerms.includes("HEALTHY")) {
    detectedIntent = "HEALTHY_SEARCH";
    confidence = 0.88;
  } else if ((intent.minPrice !== null || intent.maxPrice !== null || intent.valueMode) &&
      !intent.keywords.length && !intent.cuisines.length) {
    detectedIntent = "BUDGET_SEARCH";
    confidence = 0.88;
  } else if (baseIntent.type === "RESTAURANT_SEARCH") {
    detectedIntent = "RESTAURANT_SEARCH";
  } else if (baseIntent.type === "CUISINE_SEARCH") {
    detectedIntent = "CUISINE_SEARCH";
  } else if (baseIntent.type === "LOCATION_SEARCH") {
    detectedIntent = "LOCATION_SEARCH";
  } else if (intent.keywords.length && intent.valueMode) {
    detectedIntent = "FOOD_SEARCH";
    confidence = Math.max(confidence, 0.82);
  } else if (intent.keywords.length) {
    detectedIntent = "DISH_SEARCH";
    confidence = Math.max(confidence, 0.82);
  } else if (intent.popularity || intent.genericQuery || baseIntent.type === "MEAL_SEARCH") {
    detectedIntent = "RECOMMENDATION";
    confidence = Math.max(confidence, 0.82);
  }

  const publicBaseIntent = detectedIntent === "FOOD_SEARCH" && intent.keywords.length
    ? "DISH_SEARCH"
    : detectedIntent;
  if (normalizedSource === "voice") {
    return { intent: "VOICE_SEARCH", baseIntent: publicBaseIntent, confidence: 0.82 };
  }
  return {
    intent: SEARCH_INTENTS.has(detectedIntent) ? detectedIntent : "FOOD_SEARCH",
    baseIntent: publicBaseIntent,
    confidence
  };
}

function extractSearchEntities(query) {
  const normalizedQuery = normalizeFoodText(query);
  const intent = mergeSearchIntent(query);
  const baseIntent = classifySearchIntent(query, intent);
  const restaurant = baseIntent.type === "RESTAURANT_SEARCH"
    ? extractRestaurantSearchTerm(query)
    : "";
  const ratingMatch = String(query || "").match(/(?:^|[\s,])([1-5](?:\.\d)?)\s*(?:star|stars|rating|rated)\b/i);
  const deliveryPreferences = [];
  if (/\b(delivery|deliver to|delivered)\b/.test(normalizedQuery)) deliveryPreferences.push("DELIVERY");
  if (/\b(pickup|pick up|takeaway|take away)\b/.test(normalizedQuery)) deliveryPreferences.push("PICKUP");
  if (/\b(free delivery)\b/.test(normalizedQuery)) deliveryPreferences.push("FREE_DELIVERY");
  return {
    foods: intent.keywords,
    dishes: intent.keywords,
    restaurants: restaurant ? [restaurant] : [],
    cuisines: intent.cuisines,
    locations: intent.locationQuery ? [intent.locationQuery] : [],
    budget: intent.minPrice !== null || intent.maxPrice !== null
      ? { minQar: intent.minPrice, maxQar: intent.maxPrice }
      : null,
    timeReferences: intent.mealTime ? [intent.mealTime] : [],
    deliveryPreferences,
    ratingPreference: ratingMatch ? Number(ratingMatch[1]) : null,
    groupType: intent.groupType || null
  };
}

function buildSearchTelemetry(query, { language = "", source = "", userAgent = "", translatedQuery = "" } = {}) {
  const originalQuery = redactAssistantQuery(query).slice(0, 500);
  const normalizedQuery = normalizeSearchQuery(originalQuery).slice(0, 500);
  const normalizedSource = String(source || "").toLowerCase();
  const analysisQuery = String(translatedQuery || originalQuery).slice(0, 500);
  const detection = detectSearchIntent(analysisQuery, { source: normalizedSource });
  const device = classifyDevice(userAgent);
  return {
    originalQuery,
    normalizedQuery,
    detectedIntent: detection.intent,
    detectedIntentConfidence: detection.confidence,
    entities: extractSearchEntities(analysisQuery),
    language: detectLanguage(originalQuery, language),
    deviceType: device.deviceType,
    source: normalizedSource === "voice" ? "VOICE" : "TEXT"
  };
}

module.exports = {
  SEARCH_INTENTS,
  SEARCH_LANGUAGES,
  detectLanguage,
  detectSearchIntent,
  extractSearchEntities,
  normalizeSearchQuery,
  buildSearchTelemetry
};
