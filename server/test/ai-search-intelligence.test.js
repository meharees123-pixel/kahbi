const test = require("node:test");
const assert = require("node:assert/strict");
const {
  detectLanguage,
  detectSearchIntent,
  extractSearchEntities,
  normalizeSearchQuery,
  buildSearchTelemetry
} = require("../src/ai-search-intelligence");

test("classifies supported search, support, and marketplace intents", () => {
  const cases = [
    ["find food", "FOOD_SEARCH"],
    ["biryani", "DISH_SEARCH"],
    ["KFC", "RESTAURANT_SEARCH"],
    ["Indian", "CUISINE_SEARCH"],
    ["restaurants near Doha", "LOCATION_SEARCH"],
    ["under 20 QAR", "BUDGET_SEARCH"],
    ["healthy food", "HEALTHY_SEARCH"],
    ["delivery to Al Sadd", "DELIVERY_SEARCH"],
    ["current offers", "OFFERS_SEARCH"],
    ["what should i eat", "RECOMMENDATION"],
    ["contact customer support", "SUPPORT"],
    ["how does KABHI work", "MARKETPLACE"],
    ["register my restaurant", "RESTAURANT_REGISTRATION"],
    ["track my order", "ORDER_TRACKING"],
    ["refund my order", "REFUND"],
    ["catering for an event", "CATERING"],
    ["family dinner", "FAMILY_DINING"]
  ];

  for (const [query, expected] of cases) {
    assert.equal(detectSearchIntent(query).intent, expected, query);
  }
  assert.deepEqual(detectSearchIntent("biryani", { source: "voice" }), {
    intent: "VOICE_SEARCH",
    baseIntent: "DISH_SEARCH",
    confidence: 0.82
  });
});

test("extracts food, budget, area, time, delivery, and rating evidence", () => {
  const entities = extractSearchEntities("Best biryani under 20 QAR in Al Sadd, 4.5 star, delivery");

  assert.deepEqual(entities.foods, ["biryani"]);
  assert.deepEqual(entities.dishes, ["biryani"]);
  assert.deepEqual(entities.locations, ["Al Sadd"]);
  assert.deepEqual(entities.budget, { minQar: null, maxQar: 20 });
  assert.deepEqual(entities.deliveryPreferences, ["DELIVERY"]);
  assert.equal(entities.ratingPreference, 4.5);
});

test("routes affordable food concepts as food searches instead of generic budget searches", () => {
  for (const query of ["I need a budget friendly biriyani", "cheep cost biriyani"]) {
    const detection = detectSearchIntent(query);
    assert.equal(detection.intent, "FOOD_SEARCH", query);
    assert.equal(detection.baseIntent, "DISH_SEARCH", query);
    assert.deepEqual(extractSearchEntities(query).foods, ["biryani"], query);
  }
});

test("detects supported written languages and redacts sensitive query text", () => {
  assert.equal(detectLanguage("أريد كبسة"), "ar");
  assert.equal(detectLanguage("मुझे बिरयानी चाहिए"), "hi");
  assert.equal(detectLanguage("എനിക്ക് ബിരിയാണി വേണം"), "ml");
  assert.equal(detectLanguage("எனக்கு பிரியாணி வேண்டும்"), "ta");
  assert.equal(detectLanguage("biryani", "fil"), "fil");
  assert.equal(normalizeSearchQuery("أريد كبسة"), "أريد كبسة");
  assert.equal(normalizeSearchQuery("मुझे बिरयानी चाहिए"), "मुझे बिरयानी चाहिए");

  const telemetry = buildSearchTelemetry("biryani john@example.com", {
    language: "en",
    source: "voice",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS)"
  });
  assert.equal(telemetry.originalQuery.includes("john@example.com"), false);
  assert.equal(telemetry.normalizedQuery.includes("redacted email"), true);
  assert.equal(telemetry.detectedIntent, "VOICE_SEARCH");
  assert.equal(telemetry.deviceType, "mobile");
  assert.equal(telemetry.language, "en");
  assert.equal(telemetry.source, "VOICE");

  const translated = buildSearchTelemetry("برياني أقل من 20", {
    language: "ar",
    translatedQuery: "biryani under 20"
  });
  assert.equal(translated.language, "ar");
  assert.deepEqual(translated.entities.foods, ["biryani"]);
  assert.deepEqual(translated.entities.budget, { minQar: null, maxQar: 20 });
});
