const test = require("node:test");
const assert = require("node:assert/strict");
const {
  catalogEmbeddingContent,
  createEmbeddingService,
  hashEmbeddingContent
} = require("../src/food-search-embeddings");
const { buildCatalogEntries } = require("../src/index-food-search-embeddings");

test("builds stable, catalog-grounded content without spreading malformed tag values", () => {
  const content = catalogEmbeddingContent({
    catalogType: "MENU_ITEM",
    item: { name: "Chicken Fry", category: "Grill", tags: "spicy", ingredients: ["chicken"] },
    restaurant: { name: "Doha Kitchen", cuisine: ["Indian"], address: "Al Sadd" }
  });
  assert.match(content, /Chicken Fry/);
  assert.match(content, /Doha Kitchen/);
  assert.doesNotMatch(content, /s p i c y/);
  assert.equal(
    hashEmbeddingContent("MENU_ITEM", "item-1", content, "model-a"),
    hashEmbeddingContent("MENU_ITEM", "item-1", content, "model-a")
  );
  assert.notEqual(hashEmbeddingContent("MENU_ITEM", "item-1", content, "model-a"),
    hashEmbeddingContent("MENU_ITEM", "item-1", content, "model-b"));
});

test("creates restaurant, menu, and offer vectors only from supplied catalog records", () => {
  const entries = buildCatalogEntries({
    restaurants: [{ _id: "restaurant-1", name: "Doha Kitchen", cuisine: ["Indian"] }],
    menuItems: [{ _id: "item-1", restaurantId: "restaurant-1", name: "Chicken Fry", category: "Grill" }],
    promotions: [{ _id: "offer-1", restaurantId: "restaurant-1", title: "Lunch deal", discountValue: 10 }],
    searchContents: [
      { _id: "blog-1", catalogType: "BLOG", title: "Kerala food guide", description: "Spicy dishes", content: "Chicken fry" },
      { _id: "listing-1", catalogType: "MARKETPLACE_LISTING", title: "Doha catering", description: "Events", location: "Doha" }
    ]
  });
  assert.deepEqual(entries.map((entry) => entry.catalogType), [
    "RESTAURANT", "MENU_ITEM", "PROMOTION", "CATEGORY", "BLOG", "MARKETPLACE_LISTING"
  ]);
  assert.ok(entries.slice(0, 3).every((entry) => entry.content.includes("Doha Kitchen")));
});

test("validates and orders OpenAI vectors and builds a restaurant-scoped Atlas Vector Search", async () => {
  const requests = [];
  const embeddingModel = {
    aggregate: async (pipeline) => {
      requests.push(pipeline);
      return [{ catalogId: "item-1", restaurantId: "restaurant-1", score: 0.81 }];
    }
  };
  const service = createEmbeddingService({
    apiKey: "test-key",
    model: "test-embedding-model",
    dimensions: 3,
    embeddingModel,
    fetchImpl: async (_url, options) => {
      const request = JSON.parse(options.body);
      assert.equal(request.model, "test-embedding-model");
      assert.equal(request.dimensions, 3);
      return {
        ok: true,
        json: async () => ({
          data: request.input.map((_text, index) => ({
            index,
            embedding: [index * 3 + 1, index * 3 + 2, index * 3 + 3]
          })).reverse()
        })
      };
    }
  });

  assert.deepEqual(await service.embed(["first", "second"]), [[1, 2, 3], [4, 5, 6]]);
  assert.deepEqual(await service.search("spicy chicken", { restaurantIds: ["restaurant-1"], limit: 5 }), [
    { catalogId: "item-1", restaurantId: "restaurant-1", score: 0.81 }
  ]);
  assert.deepEqual(requests[0][0].$vectorSearch.filter, {
    catalogType: "MENU_ITEM",
    active: true,
    approved: true,
    restaurantId: { $in: ["restaurant-1"] }
  });
  assert.equal(requests[0][0].$vectorSearch.index, "food_catalog_vector_v1");
});

test("surfaces missing embedding credentials and rejects malformed provider vectors", async () => {
  await assert.rejects(
    createEmbeddingService({ apiKey: "", dimensions: 3 }).embed(["biryani"]),
    (error) => error.code === "AI_EMBEDDINGS_NOT_CONFIGURED"
  );
  const service = createEmbeddingService({
    apiKey: "test-key",
    dimensions: 3,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ data: [{ index: 0, embedding: [1, 2] }] })
    })
  });
  await assert.rejects(service.embed(["biryani"]), (error) => error.code === "AI_EMBEDDINGS_INVALID_RESPONSE");
});
