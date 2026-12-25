const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildAutocompleteEntries,
  buildDailyAnalytics,
  rankPersonalizedCandidates,
  createAiSearchPlatform
} = require("../src/ai-search-platform");

test("builds catalog and live autocomplete entries with stable normalized terms", () => {
  const entries = buildAutocompleteEntries({
    events: [{ language: "en", keywords: ["Biryani"], cuisines: ["Indian"], queryKey: "biryani", entities: { locations: ["Al Sadd"] } }],
    menuItems: [{ _id: "item-1", name: "Chicken Biryani" }],
    restaurants: [{ _id: "restaurant-1", name: "Doha Kitchen" }],
    promotions: [{ _id: "offer-1", title: "Family Deal" }]
  });
  assert.ok(entries.some((entry) => entry.type === "FOOD" && entry.normalizedTerm === "biryani"));
  assert.ok(entries.some((entry) => entry.type === "AREA" && entry.term === "Al Sadd"));
  assert.ok(entries.some((entry) => entry.type === "RESTAURANT" && entry.catalogId === "restaurant-1"));
  assert.ok(entries.some((entry) => entry.type === "OFFER" && entry.term === "Family Deal"));
});

test("aggregates daily search volume, failures, clicks, orders, and intent distribution", () => {
  const analytics = buildDailyAnalytics([
    {
      keywords: ["biryani"],
      cuisines: ["Indian"],
      entities: { locations: ["Al Sadd"] },
      detectedIntent: "DISH_SEARCH",
      qualitySignal: "GOOD_MATCH",
      clickedAt: new Date(),
      convertedOrderCount: 1,
      searchDurationMs: 100
    },
    {
      keywords: ["unknown"],
      cuisines: [],
      entities: { locations: [] },
      detectedIntent: "DISH_SEARCH",
      qualitySignal: "NO_RESULTS",
      convertedOrderCount: 0,
      searchDurationMs: 300
    }
  ], "2026-12-24");
  assert.equal(analytics.searchCount, 2);
  assert.equal(analytics.noResultCount, 1);
  assert.equal(analytics.resultClickCount, 1);
  assert.equal(analytics.orderCount, 1);
  assert.equal(analytics.averageLatencyMs, 200);
  assert.deepEqual(analytics.topSearches[0], { term: "biryani", searches: 1 });
});

test("ranks personalized candidates using orders, favorites, searches, location, and budget", () => {
  const ranked = rankPersonalizedCandidates({
    menuItems: [
      { _id: "item-1", restaurantId: "restaurant-1", name: "Chicken Biryani", category: "Rice", price: 18 },
      { _id: "item-2", restaurantId: "restaurant-2", name: "Pizza", category: "Italian", price: 35 }
    ],
    restaurants: [
      { _id: "restaurant-1", name: "Doha Kitchen", address: "Al Sadd" },
      { _id: "restaurant-2", name: "Pizza House", address: "Lusail" }
    ],
    orderMenuItemIds: ["item-1"],
    orderRestaurantIds: ["restaurant-1"],
    favoriteRestaurantIds: ["restaurant-1"],
    recentSearchTerms: ["biryani"],
    budget: 20,
    location: "Al Sadd"
  });

  test("daily pipeline uses Qatar dates and records success audit metadata", async () => {
    const jobRuns = [];
    const audits = [];
    const platform = createAiSearchPlatform({
      models: {
        AiSearchEvent: { find: () => ({ lean: async () => [] }) },
        AiSearchJobRun: {
          create: async (record) => jobRuns.push(record),
          updateOne: async () => {}
        },
        AiSearchDailyAnalytics: { updateOne: async () => {} },
        AiSearchTrainingRecord: { bulkWrite: async () => {} },
        AiSearchAutocomplete: { bulkWrite: async () => {} },
        AuditLog: { create: async (record) => audits.push(record) }
      },
      logger: { error: () => {} }
    });
    const result = await platform.runDailyPipeline({
      now: new Date("2026-12-25T21:00:00.000Z"),
      embeddingSyncImpl: async () => ({ updatedEmbeddings: 0 })
    });
    assert.equal(result.dateKey, "2026-12-25");
    assert.equal(jobRuns[0].jobKey, "ai-search-daily:2026-12-25");
    assert.equal(audits[0].status, "SUCCESS");
  });
  assert.equal(ranked[0].item._id, "item-1");
  assert.ok(ranked[0].score > ranked[1].score);
});
