const test = require("node:test");
const assert = require("node:assert/strict");
const { generateSyntheticSearchRecords, generateQueryVariants } = require("../src/ai-search-dataset");

test("generates unique, catalog-grounded synthetic query records across supported languages", () => {
  const records = [...generateSyntheticSearchRecords({
    menuItems: [{ _id: "item-1", restaurantId: "restaurant-1", name: "Chicken Biryani" }],
    restaurants: [{ _id: "restaurant-1", name: "Doha Kitchen", cuisine: ["Indian"] }],
    targetCount: 1000
  })];

  assert.equal(records.length, 1000);
  assert.equal(new Set(records.map((record) => record.recordHash)).size, records.length);
  assert.deepEqual(new Set(records.map((record) => record.language)), new Set(["en", "ar", "hi", "ml", "ta", "ur", "ne", "fil"]));
  assert.deepEqual(new Set(records.map((record) => record.intent)), new Set([
    "FOOD_SEARCH", "DISH_SEARCH", "RESTAURANT_SEARCH", "CUISINE_SEARCH", "LOCATION_SEARCH",
    "BUDGET_SEARCH", "HEALTHY_SEARCH", "DELIVERY_SEARCH", "OFFERS_SEARCH", "RECOMMENDATION",
    "SUPPORT", "MARKETPLACE", "RESTAURANT_REGISTRATION", "ORDER_TRACKING", "REFUND",
    "CATERING", "FAMILY_DINING", "VOICE_SEARCH"
  ]));
  assert.ok(records.every((record) => ["CATALOG_SYNTHETIC", "DOMAIN_SYNTHETIC"].includes(record.source)));
  assert.ok(records.some((record) => record.source === "DOMAIN_SYNTHETIC" && record.catalogRefs.length === 0));
  assert.ok(records.some((record) => record.source === "CATALOG_SYNTHETIC"));
  assert.ok(records.every((record) => record.reviewStatus === "NEEDS_REVIEW"));
  assert.ok(records.some((record) => record.catalogRefs[0]?.id === "item-1"));
  assert.ok(records.some((record) => record.queryStyle === "VOICE"));
  assert.ok(records.some((record) => record.query.includes("Chicken Biryani")));
  assert.ok(records.some((record) => record.language === "ar" && /[\u0600-\u06ff]/u.test(record.normalizedQuery)));
});

test("reaches the 100,000-prompt target from real catalog data across all supported languages", () => {
  let count = 0;
  const languages = new Set();
  for (const record of generateSyntheticSearchRecords({
    menuItems: [{ _id: "item-1", restaurantId: "restaurant-1", name: "Chicken Biryani" }],
    restaurants: [{ _id: "restaurant-1", name: "Doha Kitchen", cuisine: ["Indian"] }],
    targetCount: 100000
  })) {
    count += 1;
    languages.add(record.language);
  }
  assert.equal(count, 100000);
  assert.deepEqual(languages, new Set(["en", "ar", "hi", "ml", "ta", "ur", "ne", "fil"]));
});

test("rejects empty catalogs and unsafe dataset sizes instead of fabricating prompts", () => {
  assert.throws(() => [...generateSyntheticSearchRecords({ menuItems: [], targetCount: 10 })], /real menu-item names/);
  assert.throws(() => [...generateSyntheticSearchRecords({
    menuItems: [{ name: "Biryani" }],
    targetCount: 0
  })], /targetCount/);
});

test("adds spelling, abbreviation, and voice query variations", () => {
  const variants = generateQueryVariants("find biryani near me please", "en");
  assert.ok(variants.some((entry) => entry.query.includes("biriyani")));
  assert.ok(variants.some((entry) => entry.query.includes("near")));
  assert.ok(variants.some((entry) => entry.query.includes("pls")));
  assert.ok(variants.some((entry) => entry.queryStyle === "VOICE"));
});
