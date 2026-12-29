const test = require("node:test");
const assert = require("node:assert/strict");
const { parseRuleBasedIntent, classifySearchIntent } = require("../src/food-search");
const {
  normalizeAssistantQuery,
  isCheapestQuery,
  isCheapestFollowUpQuery,
  validateAssistantIntent,
  validateRestaurantSearchArguments,
  buildRestaurantSearchArguments,
  sortPriceResults,
  describeCheapestResults,
  redactAssistantQuery
} = require("../src/assistant-search");

const validIntent = {
  intent: "cheapest_result",
  food_item: null,
  cuisine: null,
  location: null,
  restaurant: null,
  sort_by: "price_ascending",
  uses_previous_results: true,
  confidence: 0.98
};

const validToolArguments = {
  food_item: "mixed grill",
  cuisine: "Arabic",
  location: null,
  restaurant: null,
  open_now: false,
  currency: "QAR",
  limit: 50
};

test("normalizes cheapest and restaurant spelling and grammar errors", () => {
  assert.equal(normalizeAssistantQuery("which is most cheepest resturant"), "which is cheapest restaurant");
  assert.equal(normalizeAssistantQuery("cheeper restraunt"), "cheaper restaurant");
  assert.equal(normalizeAssistantQuery("least expensive restuarants"), "least expensive restaurants");
  assert.equal(normalizeAssistantQuery("مشاوي عربية"), "مشاوي عربية");
});

test("normalizes reusable affordability and food spelling rules", () => {
  for (const [query, expected] of [
    ["I need a budget friendly biriyani", "i need a affordable biriyani"],
    ["cheep cost biriyani", "cheap cost biriyani"],
    ["low cost biriyani", "affordable biriyani"],
    ["not expensive biriyani", "affordable biriyani"]
  ]) {
    assert.equal(normalizeAssistantQuery(query), expected, query);
  }
});

test("recognizes sorting follow-ups without treating a new dish query as a follow-up", () => {
  for (const query of [
    "which is most cheepest resturant",
    "which one is cheapest?",
    "show lowest price",
    "which option is least expensive?",
    "which one is cheaper?"
  ]) {
    assert.equal(isCheapestQuery(query), true, query);
    assert.equal(isCheapestFollowUpQuery(query), true, query);
  }
  assert.equal(isCheapestFollowUpQuery("find the cheapest Arabic mixed grill"), false);
  assert.equal(isCheapestFollowUpQuery("cheapest biriyani near Lusail"), false);
});

test("price-search parsing supports cheapest, lowest-cost, and misspelled requests", () => {
  for (const query of [
    "cheepest Arabic mixed grill",
    "lowest price Arabic mixed grill",
    "least expensive Arabic mixed grill",
    "find the cheapest biryani"
  ]) {
    const intent = parseRuleBasedIntent(normalizeAssistantQuery(query));
    assert.equal(intent.valueMode, "VALUE", query);
  }
});

test("repeated Arabic Mixed Grill searches produce the same real-catalog search intent", () => {
  const firstQuery = "Arabic Mixed Grill";
  const repeatedQuery = "Arabic Mixed Grill";
  const firstIntent = parseRuleBasedIntent(firstQuery);
  const repeatedIntent = parseRuleBasedIntent(repeatedQuery);

  assert.deepEqual(repeatedIntent, firstIntent);
  assert.ok(firstIntent.keywords.includes("grill"));
  assert.ok(firstIntent.cuisines.includes("Arabic"));
  assert.equal(classifySearchIntent(firstQuery, firstIntent).type, "MENU_ITEM_SEARCH");
});

test("validates the exact structured intent object and rejects invalid model output", () => {
  assert.deepEqual(validateAssistantIntent(validIntent), validIntent);
  assert.equal(validateAssistantIntent({ ...validIntent, confidence: 1.5 }), null);
  assert.equal(validateAssistantIntent({ ...validIntent, invented_result: "restaurant" }), null);
  assert.equal(validateAssistantIntent({ ...validIntent, food_item: 121 }), null);
});

test("validates typed QAR search tool arguments and derives safe fallbacks", () => {
  assert.deepEqual(validateRestaurantSearchArguments(validToolArguments), validToolArguments);
  assert.equal(validateRestaurantSearchArguments({ ...validToolArguments, currency: "USD" }), null);
  assert.equal(validateRestaurantSearchArguments({ ...validToolArguments, limit: 51 }), null);
  assert.deepEqual(
    buildRestaurantSearchArguments({ food_item: "mixed grill", cuisine: "Arabic" }, "find cheapest Arabic mixed grill"),
    validToolArguments
  );
});

test("sorts QAR prices numerically and returns an evidence-based cheapest result", () => {
  const results = [
    { dishName: "Large Grill", restaurantName: "Souq Flame Grill", price: "100", currency: "QAR" },
    { dishName: "Mixed Grill for Two", restaurantName: "Souq Flame Grill", price: "78", currency: "QAR" },
    { dishName: "Chicken Tikka", restaurantName: "Doha Grill", price: 42, currency: "QAR" }
  ];
  assert.deepEqual(sortPriceResults(results).map((result) => result.price), [42, "78", "100"]);
  assert.equal(
    describeCheapestResults(results, "find the cheapest Arabic mixed grill"),
    "The cheapest matching option is:\nChicken Tikka — Doha Grill — QAR 42.\nThis is the lowest-priced Arabic mixed grill result currently available."
  );
});

test("states when a single prior option is the only matching option", () => {
  const reply = describeCheapestResults([
    {
      dishName: "Mixed Grill for Two",
      restaurantName: "Souq Flame Grill",
      cuisine: ["Arabic"],
      category: "Grill",
      price: 78,
      currency: "QAR"
    }
  ], "which one is cheapest?");
  assert.equal(reply, "The cheapest matching option is:\nMixed Grill for Two — Souq Flame Grill — QAR 78.\nThis is the only matching option currently available.");
});

test("cheapest follow-up replies retain cuisine and dish context from the previous search", () => {
  const reply = describeCheapestResults([{
    dishName: "Mixed Grill for Two",
    restaurantName: "Souq Flame Grill",
    cuisine: ["Arabic"],
    category: "Grill",
    price: 78,
    currency: "QAR"
  }], "which is most cheepest resturant", { contextTerms: ["Arabic", "mixed grill"] });

  assert.equal(reply, "The cheapest matching option is:\nMixed Grill for Two — Souq Flame Grill — QAR 78.\nThis is the only matching option currently available.");
});

test("empty comparisons are explicit and logs redact email addresses and phone-like numbers", () => {
  assert.match(describeCheapestResults([], "which one is cheapest?"), /couldn't compare the earlier dishes/);
  assert.match(describeCheapestResults([], "which restaurant is cheapest?", { restaurantMode: true }), /couldn't compare those restaurants/);
  assert.equal(redactAssistantQuery("Call me at +974 5555 1212 or test@example.com"), "Call me at [REDACTED_NUMBER] or [REDACTED_EMAIL]");
  assert.equal(redactAssistantQuery("My password is VerySecret123"), "My password [REDACTED_SECRET]");
});
