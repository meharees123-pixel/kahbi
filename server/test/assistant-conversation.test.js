const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createConversationId,
  canAccessConversation,
  resolveConversationTurn,
  requiresDeliveryLocation,
  buildPendingLocationSearch,
  conversationTtlDays
} = require("../src/assistant-conversation");
const { parseRuleBasedIntent, classifySearchIntent, searchIntentAllowsMenuResults } = require("../src/food-search");
const { AiConversation } = require("../src/models");
const { performanceIndexes } = require("../src/create-performance-indexes");

test("conversation IDs are high-entropy opaque session identifiers", () => {
  const first = createConversationId();
  const second = createConversationId();
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
});

test("conversation ownership scopes customer and guest sessions", () => {
  assert.equal(canAccessConversation({ customerId: "customer-a" }, "customer-a"), true);
  assert.equal(canAccessConversation({ customerId: "customer-a" }, "customer-b"), false);
  assert.equal(canAccessConversation({ customerId: null }, null), true);
  assert.equal(canAccessConversation({ customerId: null }, "customer-a"), false);
});

test("restaurant alternatives retain filters and exclude previously shown results", () => {
  const turn = resolveConversationTurn("Show some other restaurants", {
    currentIntent: "LOCATION_SEARCH",
    filters: { cuisines: ["Indian"], locationQuery: "Lusail" },
    lastResults: { type: "RESTAURANT", restaurantIds: ["restaurant-a", "restaurant-b"] },
    excludedRestaurantIds: ["restaurant-before"]
  });

  assert.equal(turn.action, "RESTAURANT_ALTERNATIVES");
  assert.equal(turn.query, "Restaurants Indian Lusail");
  assert.deepEqual(turn.excludedRestaurantIds, ["restaurant-before", "restaurant-a", "restaurant-b"]);
  const searchIntent = classifySearchIntent(turn.query, parseRuleBasedIntent(turn.query));
  assert.equal(searchIntentAllowsMenuResults(searchIntent.type), false);
});

test("restaurant alternatives can return to an earlier restaurant search after a menu search", () => {
  const turn = resolveConversationTurn("Show other restaurants", {
    filters: { keywords: ["biryani"] },
    lastResults: { type: "MENU_ITEM", restaurantIds: ["restaurant-menu"] },
    contextHistory: [{
      currentIntent: "LOCATION_SEARCH",
      filters: { cuisines: ["Indian"], locationQuery: "Lusail" },
      lastResults: { type: "RESTAURANT", restaurantIds: ["restaurant-a", "restaurant-b"] },
      excludedRestaurantIds: ["restaurant-before"]
    }]
  });

  assert.equal(turn.action, "RESTAURANT_ALTERNATIVES");
  assert.equal(turn.query, "Restaurants Indian Lusail");
  assert.deepEqual(turn.excludedRestaurantIds, ["restaurant-before", "restaurant-a", "restaurant-b"]);
});

test("best-rated follow-ups compare only the current restaurant result set", () => {
  const turn = resolveConversationTurn("Which is the best?", {
    lastResults: { type: "RESTAURANT", restaurantIds: ["restaurant-a", "restaurant-b"] }
  });

  assert.equal(turn.action, "RESTAURANT_COMPARISON");
  assert.deepEqual(turn.restaurantIdsFilter, ["restaurant-a", "restaurant-b"]);
});

test("misspelled cheapest follow-ups compare only previous menu results", () => {
  const context = {
    filters: { keywords: ["mixed grill"], cuisines: ["Arabic"] },
    lastResults: {
      type: "MENU_ITEM",
      restaurantIds: ["restaurant-a", "restaurant-b"],
      menuItemIds: ["item-a", "item-b"]
    }
  };
  for (const query of [
    "which is most cheepest resturant",
    "which one is cheapest?",
    "show lowest price"
  ]) {
    const turn = resolveConversationTurn(query, context);
    assert.equal(turn.action, "MENU_ITEM_COMPARISON", query);
    assert.deepEqual(turn.menuItemIdsFilter, ["item-a", "item-b"]);
  }
});

test("a new cheapest dish search is not mistaken for sorting previous results", () => {
  const turn = resolveConversationTurn("find the cheapest Arabic mixed grill", {
    filters: { keywords: ["burger"], cuisines: ["American"] },
    lastResults: {
      type: "MENU_ITEM",
      restaurantIds: ["restaurant-old"],
      menuItemIds: ["burger-old"]
    }
  });

  assert.equal(turn.action, "SEARCH");
  assert.equal(turn.query, "find the cheapest Arabic mixed grill");
  assert.deepEqual(turn.menuItemIdsFilter, []);
});

test("menu and offer references resolve to the selected restaurant", () => {
  const context = {
    selectedRestaurantId: "restaurant-a",
    lastResults: { type: "RESTAURANT", restaurantIds: ["restaurant-a", "restaurant-b"] }
  };
  const menuTurn = resolveConversationTurn("Show its menu", context);
  const offerTurn = resolveConversationTurn("Any offers there?", context);

  assert.equal(menuTurn.action, "RESTAURANT_MENU");
  assert.equal(menuTurn.restaurantContextId, "restaurant-a");
  assert.equal(menuTurn.query, "Popular dishes");
  assert.equal(searchIntentAllowsMenuResults(classifySearchIntent(menuTurn.query, parseRuleBasedIntent(menuTurn.query)).type), true);
  assert.equal(offerTurn.action, "PROMOTION_DISCOVERY");
  assert.equal(offerTurn.restaurantContextId, "restaurant-a");
  assert.equal(classifySearchIntent(offerTurn.query, parseRuleBasedIntent(offerTurn.query)).type, "PROMOTION_SEARCH");
});

test("generic menu requests use selected context and offers stay scoped to the prior results", () => {
  const menuTurn = resolveConversationTurn("Show menu", {}, "restaurant-a");
  const offerTurn = resolveConversationTurn("Any offers there?", {
    lastResults: { type: "RESTAURANT", restaurantIds: ["restaurant-a", "restaurant-b"] }
  });

  assert.equal(menuTurn.action, "RESTAURANT_MENU");
  assert.equal(menuTurn.restaurantContextId, "restaurant-a");
  assert.equal(offerTurn.action, "PROMOTION_DISCOVERY");
  assert.deepEqual(offerTurn.restaurantIdsFilter, ["restaurant-a", "restaurant-b"]);
});

test("a fresh restaurant search clears an earlier selected restaurant", () => {
  const turn = resolveConversationTurn("Show restaurants in Doha", {
    selectedRestaurantId: "restaurant-a"
  });

  assert.equal(turn.restaurantContextId, null);
  assert.equal(turn.clearRestaurantSelection, true);
});

test("ambiguous menu references ask for a restaurant instead of guessing", () => {
  const turn = resolveConversationTurn("Show its menu", {
    lastResults: { type: "RESTAURANT", restaurantIds: ["restaurant-a", "restaurant-b"] }
  });

  assert.match(turn.clarification, /Which restaurant/);
  assert.equal(turn.contextualized, true);
});

test("menu follow-ups retain food filters and prevent repeated items", () => {
  const turn = resolveConversationTurn("Show me more", {
    filters: { keywords: ["chicken", "biryani"], cuisines: ["Indian"] },
    lastResults: {
      type: "MENU_ITEM",
      restaurantIds: ["restaurant-a"],
      menuItemIds: ["item-a", "item-b"]
    },
    excludedMenuItemIds: ["item-before"]
  });

  assert.equal(turn.action, "MENU_ITEM_ALTERNATIVES");
  assert.match(turn.query, /chicken biryani Indian/);
  assert.deepEqual(turn.excludedMenuItemIds, ["item-before", "item-a", "item-b"]);
  assert.deepEqual(turn.restaurantIdsFilter, ["restaurant-a"]);
});

test("conversation retention is bounded to a configurable safe range", () => {
  assert.equal(conversationTtlDays("14"), 14);
  assert.equal(conversationTtlDays("0"), 30);
  assert.equal(conversationTtlDays("91"), 30);
  assert.equal(conversationTtlDays("invalid"), 30);
});

test("orderable searches require a delivery location while general food questions remain available", () => {
  const affordableIntent = parseRuleBasedIntent("Show me cheap chicken biryani");
  const affordableSearch = classifySearchIntent("Show me cheap chicken biryani", affordableIntent);
  assert.equal(requiresDeliveryLocation("Show me cheap chicken biryani", affordableIntent, affordableSearch), true);

  const generalIntent = parseRuleBasedIntent("What is biryani?");
  const generalSearch = classifySearchIntent("What is biryani?", generalIntent);
  assert.equal(requiresDeliveryLocation("What is biryani?", generalIntent, generalSearch), false);

  const pending = buildPendingLocationSearch(affordableIntent, affordableSearch);
  assert.deepEqual([...pending.filters.keywords].sort(), ["biryani", "chicken"]);
  assert.equal(pending.pricePreference, "AFFORDABLE");
  assert.equal(pending.sortBy, "price_ascending");
});

test("affordable biriyani requests retain only the biriyani concept and price sort", () => {
  for (const query of ["I need a budget friendly biriyani", "cheep cost biriyani"]) {
    const intent = parseRuleBasedIntent(query);
    const search = classifySearchIntent(query, intent);
    const pending = buildPendingLocationSearch(intent, search);

    assert.deepEqual(intent.keywords, ["biryani"], query);
    assert.equal(intent.valueMode, "VALUE", query);
    assert.equal(pending.pricePreference, "AFFORDABLE", query);
    assert.equal(pending.sortBy, "price_ascending", query);
    assert.equal(pending.filters.minPrice, null, query);
    assert.equal(pending.filters.maxPrice, null, query);
  }
});

test("conversation schema and deployment index script include unique and TTL indexes", () => {
  const indexes = AiConversation.schema.indexes();
  assert.ok(indexes.some(([fields, options]) =>
    fields.conversationId === 1 && options.unique && options.name === "ai_conversation_id"
  ));
  assert.ok(indexes.some(([fields, options]) =>
    fields.expiresAt === 1 && options.expireAfterSeconds === 0 && options.name === "ai_conversation_expiry"
  ));
  assert.ok(performanceIndexes.some((index) =>
    index.collection === "aiconversations" && index.name === "ai_conversation_id" && index.options.unique
  ));
  assert.ok(performanceIndexes.some((index) =>
    index.collection === "aiconversations" && index.name === "ai_conversation_expiry" && index.options.expireAfterSeconds === 0
  ));
});
