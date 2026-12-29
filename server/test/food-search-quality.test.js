const test = require("node:test");
const assert = require("node:assert/strict");
const { MenuItem } = require("../src/models");
const {
  parseRuleBasedIntent,
  SEARCH_INTENTS,
  classifySearchIntent,
  searchIntentAllowsMenuResults,
  shouldUseFoodIntentAi,
  extractRestaurantSearchTerm,
  rankRestaurantMatches,
  resolveRestaurantEntity,
  confidenceBand,
  mergeSearchIntent,
  classifyFoodItem,
  relevanceScore,
  buildSearchLimitations,
  foodDiscoverySuggestions,
  findMenuCandidatesWithFallback
} = require("../src/food-search");

const queryCases = [
  ["Breakfast", { mealTime: "BREAKFAST" }],
  ["Morning", { mealTime: "BREAKFAST" }],
  ["Lunch", { mealTime: "LUNCH" }],
  ["Lunch time", { mealTime: "LUNCH" }],
  ["Give me lunch", { mealTime: "LUNCH" }],
  ["dinner", { mealTime: "DINNER" }],
  ["breakfast", { mealTime: "BREAKFAST" }],
  ["snack", { mealTime: "SNACK" }],
  ["Dinner", { mealTime: "DINNER" }],
  ["Suggest dinner", { mealTime: "DINNER" }],
  ["Snacks", { mealTime: "SNACK" }],
  ["Quick bite", { mealTime: "SNACK" }],
  ["Late night food", { mealTime: "LATE_NIGHT" }],
  ["Midnight food", { mealTime: "LATE_NIGHT" }],
  ["Family meals", { groupType: "FAMILY" }],
  ["family meal", { groupType: "FAMILY" }],
  ["Family dinner", { groupType: "FAMILY", mealTime: "DINNER" }],
  ["Kids meals", { groupType: "KIDS" }],
  ["food for kids", { groupType: "KIDS" }],
  ["Office lunch", { groupType: "OFFICE", mealTime: "LUNCH" }],
  ["Party order", { groupType: "PARTY" }],
  ["Food for 4 people", { peopleCount: 4 }],
  ["Indian", { cuisines: ["Indian"] }],
  ["Arabic", { cuisines: ["Arabic"] }],
  ["Chinese", { cuisines: ["Chinese"] }],
  ["Italian", { cuisines: ["Italian"] }],
  ["Pakistani", { cuisines: ["Pakistani"] }],
  ["South Indian", { cuisines: ["South Indian"] }],
  ["Cafe", { cuisines: ["Cafe"] }],
  ["Grill", { cuisines: ["Grill"] }],
  ["Seafood", { cuisines: ["Seafood"] }],
  ["Biriyani", { keywords: ["biryani"] }],
  ["Al Faham", { keywords: ["alfaham"] }],
  ["Burger", { keywords: ["burger"] }],
  ["Pizza", { keywords: ["pizza"] }],
  ["Dosa", { keywords: ["dosa"] }],
  ["Shawarma", { keywords: ["shawarma"] }],
  ["Rice dishes", { keywords: ["rice"] }],
  ["Chicken", { keywords: ["chicken"] }],
  ["Soup", { keywords: ["soup"] }],
  ["Juice", { keywords: ["juice"] }],
  ["Coffee", { keywords: ["coffee"] }],
  ["Tea", { keywords: ["tea"] }],
  ["Vegetarian", { dietaryTerms: ["VEGETARIAN"] }],
  ["Non vegetarian", { dietaryTerms: ["NON_VEGETARIAN"] }],
  ["Vegan", { dietaryTerms: ["VEGAN"] }],
  ["Healthy food", { dietaryTerms: ["HEALTHY"] }],
  ["healthy food", { dietaryTerms: ["HEALTHY"] }],
  ["spicy food", { dietaryTerms: ["SPICY"] }],
  ["Low Carb", { dietaryTerms: ["LOW_CARB"] }],
  ["High Protein", { dietaryTerms: ["HIGH_PROTEIN"] }],
  ["Gluten Free", { dietaryTerms: ["GLUTEN_FREE"] }],
  ["Spicy food", { dietaryTerms: ["SPICY"] }],
  ["Food under 10 QAR", { maxPrice: 10 }],
  ["Food under 20 QAR", { maxPrice: 20 }],
  ["food under 20 qar", { maxPrice: 20 }],
  ["Food under 50 QAR", { maxPrice: 50 }],
  ["Between 10 and 20 QAR", { minPrice: 10, maxPrice: 20 }],
  ["Cheap lunch", { mealTime: "LUNCH", valueMode: "VALUE" }],
  ["cheap food", { valueMode: "VALUE" }],
  ["Best value meal", { valueMode: "VALUE" }],
  ["Restaurants near Lusail", { locationQuery: "Lusail" }],
  ["Restaurants near Doha", { locationQuery: "Doha" }],
  ["Restaurants in Pearl", { locationQuery: "The Pearl" }],
  ["Restaurants open now", { needsAi: false }],
  ["Closest breakfast", { closest: true, mealTime: "BREAKFAST" }],
  ["Nearby restaurants", { closest: true }],
  ["I am hungry", { genericQuery: true }],
  ["I'm hungry", { genericQuery: true }],
  ["What should I eat?", { genericQuery: true }],
  ["Popular today", { popularity: true }],
  ["Show restaurants with highest ratings", { popularity: true }],
  ["Popular food", { popularity: true }],
  ["Something sweet", { keywords: ["dessert"] }],
  ["sweet food", { keywords: ["dessert"] }],
  ["grilled food", { keywords: ["grill"], cuisines: ["Grill"] }],
  ["rice dishes", { keywords: ["rice"] }],
  ["best food", { popularity: true }],
  ["popular food", { popularity: true }],
  ["quick bite", { mealTime: "SNACK" }],
  ["late night food", { mealTime: "LATE_NIGHT" }],
  ["non vegetarian", { dietaryTerms: ["NON_VEGETARIAN"] }],
  ["Quick snack", { mealTime: "SNACK" }],
  ["Discounted food", { promotionSearch: true }],
  ["Happy hour discount", { promotionSearch: true }],
  ["Best deals", { promotionSearch: true, popularity: true }],
  ["Offers today", { promotionSearch: true }],
  ["Coupons", { promotionSearch: true }],
  ["Promo codes", { promotionSearch: true }],
  ["Free delivery", { promotionSearch: true }],
  ["Promotions near me", { promotionSearch: true, closest: true }],
  ["Late-night delivery", { mealTime: "LATE_NIGHT" }]
];

const restaurant = {
  _id: "restaurant-indian",
  name: "Lusail Spice House",
  cuisine: ["Indian", "Pakistani"],
  category: "Restaurant",
  address: "Lusail, Qatar",
  ratingAverage: 4.5,
  distanceKm: 2
};

const lunchItems = [
  { _id: "biryani", name: "Chicken Biryani", category: "Biryani", price: 25, bestSeller: true, foodType: "NON_VEGETARIAN" },
  { _id: "butter-chicken", name: "Butter Chicken", category: "Main Course", price: 28, foodType: "NON_VEGETARIAN" },
  { _id: "grill", name: "Arabic Mixed Grill", category: "Arabic Grill", price: 35, foodType: "NON_VEGETARIAN" },
  { _id: "soup", name: "Hot & Sour Soup - Veg", category: "Breakfast", price: 8 },
  { _id: "lassi", name: "Mango Lassi", category: "Beverages", price: 12 },
  { _id: "dosa", name: "Masala Dosa", category: "Breakfast", price: 18 },
  { _id: "fried-rice", name: "Chicken Fried Rice", category: "Launch", price: 15 }
];

test("the complete requested query matrix resolves common filters without OpenAI", () => {
  for (const [query, expected] of queryCases) {
    const intent = parseRuleBasedIntent(query);
    assert.equal(intent.needsAi, false, `${query} should be deterministically understood`);
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(intent[key], value, `${query} should parse ${key}`);
    }
  }
});

test("conversational dinner, health, combo, spicy, and value prompts parse deterministically", () => {
  const promptCases = [
    ["what i will eat for dinner", { mealTime: "DINNER", genericQuery: true }, "MEAL_SEARCH"],
    ["Looking ofr healthy foods", { dietaryTerms: ["HEALTHY"] }, "MENU_ITEM_SEARCH"],
    ["best combo in the qatar", { keywords: ["combo"], popularity: true }, "MENU_ITEM_SEARCH"],
    ["Best spicy food", { dietaryTerms: ["SPICY"], popularity: true }, "MENU_ITEM_SEARCH"],
    ["very spicy", { dietaryTerms: ["SPICY"] }, "MENU_ITEM_SEARCH"],
    ["less spicy", { dietaryTerms: ["MILD"] }, "MENU_ITEM_SEARCH"],
    ["sour", { dietaryTerms: ["SOUR"] }, "MENU_ITEM_SEARCH"],
    ["hot", { dietaryTerms: ["HOT"] }, "MENU_ITEM_SEARCH"],
    ["cheep and best foods", { valueMode: "VALUE", popularity: true }, "MENU_ITEM_SEARCH"]
  ];

  for (const [query, expected, expectedIntent] of promptCases) {
    const intent = parseRuleBasedIntent(query);
    assert.equal(intent.needsAi, false, `${query} should be understood without OpenAI`);
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(intent[key], value, `${query} should parse ${key}`);
    }
    assert.equal(classifySearchIntent(query, intent).type, expectedIntent, query);
  }

  const comboQuery = "best combo in the qatar";
  assert.ok(relevanceScore({
    item: { name: "Family Chicken Combo Meal", category: "Combos", price: 35, bestSeller: true },
    restaurant,
    intent: mergeSearchIntent(comboQuery),
    query: comboQuery
  }));
});

test("ingredient clauses search descriptions and ingredients without synthetic catalog data", () => {
  const cases = [
    ["contains ginger", ["ginger"]],
    ["with garlic", ["garlic"]],
    ["ginger in description", ["ginger"]],
    ["ingredient ginger", ["ginger"]]
  ];
  for (const [query, expected] of cases) {
    const intent = parseRuleBasedIntent(query);
    assert.equal(intent.needsAi, false, query);
    assert.deepEqual(intent.keywords, expected, query);
    assert.equal(classifySearchIntent(query, intent).type, "MENU_ITEM_SEARCH", query);
  }

  const gingerIntent = mergeSearchIntent("contains ginger");
  assert.ok(relevanceScore({
    item: { name: "Ginger Soup", description: "Fresh ginger broth", price: 12 },
    restaurant,
    intent: gingerIntent,
    query: "contains ginger"
  }));
  assert.equal(relevanceScore({
    item: { name: "Tomato Soup", description: "Tomato and basil broth", price: 12 },
    restaurant,
    intent: gingerIntent,
    query: "contains ginger"
  }), null);

  const onionIntent = mergeSearchIntent("without onion");
  assert.deepEqual(onionIntent.excludedKeywords, ["onion"]);
  assert.equal(relevanceScore({
    item: { name: "Onion Soup", ingredients: ["onion", "stock"], price: 12 },
    restaurant,
    intent: onionIntent,
    query: "without onion"
  }), null);
});

test("flavor phrases match explicit catalog descriptions and reject unrelated items", () => {
  const cases = [
    ["very spicy", "Very spicy chili sauce"],
    ["less spicy", "Mild chili sauce"],
    ["sour", "Tangy and sour sauce"],
    ["hot", "Hot sauce"]
  ];
  for (const [query, description] of cases) {
    const intent = mergeSearchIntent(query);
    assert.ok(relevanceScore({
      item: { name: "Sauce", category: "Condiment", description, price: 10 },
      restaurant,
      intent,
      query
    }), query);
    assert.equal(relevanceScore({
      item: { name: "Sauce", category: "Condiment", description: "Plain sauce", price: 10 },
      restaurant,
      intent,
      query
    }), null, query);
  }

  const popularSour = mergeSearchIntent("best sour");
  assert.ok(relevanceScore({
    item: { name: "Sauce", category: "Condiment", description: "Tangy sauce", price: 10, bestSeller: true },
    restaurant,
    intent: popularSour,
    query: "best sour"
  }));
});

test("restaurant and food queries are routed to separate search intents", () => {
  const intentCases = [
    ["Search for Paradise Restaurant", "RESTAURANT_SEARCH", "paradise"],
    ["Give me restaurant list", "RESTAURANT_SEARCH", ""],
    ["Restaurants open now", "RESTAURANT_SEARCH", ""],
    ["KFC", "RESTAURANT_SEARCH", "kfc"],
    ["McDonalds", "RESTAURANT_SEARCH", "mcdonalds"],
    ["Demo Hotel", "RESTAURANT_SEARCH", "demo"],
    ["Lusail Spice House", "RESTAURANT_SEARCH", "lusail spice house"],
    ["xyzabc123", "FUZZY_SEARCH", "xyzabc123"],
    ["Indian restaurant", "CUISINE_SEARCH", ""],
    ["Chinese restaurant", "CUISINE_SEARCH", ""],
    ["Show restaurants with highest ratings", "RESTAURANT_SEARCH", ""],
    ["Restaurants near Lusail", "LOCATION_SEARCH", ""],
    ["Food under 20 QAR", "MENU_ITEM_SEARCH", ""],
    ["Vegetarian", "MENU_ITEM_SEARCH", ""],
    ["Best deals", "PROMOTION_SEARCH", ""],
    ["Popular restaurants", "RESTAURANT_SEARCH", ""],
    ["Breakfast place", "MEAL_SEARCH", ""],
    ["Best biriyani", "MENU_ITEM_SEARCH", ""],
    ["Lunch", "MEAL_SEARCH", ""],
    ["Dinner", "MEAL_SEARCH", ""],
    ["I am hungry", "GENERAL_DISCOVERY", ""]
  ];

  for (const [query, expectedType, expectedEntity] of intentCases) {
    assert.ok(SEARCH_INTENTS.includes(expectedType));
    const detected = classifySearchIntent(query, parseRuleBasedIntent(query));
    assert.equal(detected.type, expectedType, `${query} should be routed as ${expectedType}`);
    assert.equal(detected.entity, expectedEntity, `${query} should extract the expected entity`);
    assert.ok(detected.confidence >= 0 && detected.confidence <= 1);
    if (expectedType === "RESTAURANT_SEARCH" || (expectedType === "FUZZY_SEARCH" && query === "xyzabc123")) {
      assert.equal(shouldUseFoodIntentAi(parseRuleBasedIntent(query), detected, query), false, `${query} should not call OpenAI`);
    }
    if (["RESTAURANT_SEARCH", "CUISINE_SEARCH", "LOCATION_SEARCH", "FUZZY_SEARCH"].includes(expectedType)) {
      assert.equal(searchIntentAllowsMenuResults(detected.type), false, `${query} must not fall through to generic menu results`);
    }
  }
  assert.equal(searchIntentAllowsMenuResults("MENU_ITEM_SEARCH"), true);
  const naturalLanguageIntent = parseRuleBasedIntent("I need something savory");
  assert.equal(shouldUseFoodIntentAi(naturalLanguageIntent, classifySearchIntent("I need something savory", naturalLanguageIntent), "I need something savory"), true);
});

test("category discovery normalizes grilling synonyms, spelling errors, and recommendation preference", () => {
  for (const query of ["Give me best grill options", "Give me best gril options", "Show top barbeque options"]) {
    const intent = mergeSearchIntent(query);
    assert.ok(intent.keywords.includes("grill"), `${query} should resolve to grill`);
    assert.equal(intent.popularity, true, `${query} should preserve the best/top preference`);
    assert.equal(classifySearchIntent(query, intent).type, "MENU_ITEM_SEARCH");
  }
});

test("best and cheap modifiers retain unknown food terms for catalog description matching", () => {
  for (const query of ["best korean bbq", "cheap korean bbq", "cheep korean bbq"]) {
    const intent = parseRuleBasedIntent(query);
    assert.equal(intent.needsAi, false, query);
    assert.deepEqual(intent.keywords, ["grill", "korean"], query);
    assert.equal(classifySearchIntent(query, intent).type, "MENU_ITEM_SEARCH", query);
  }

  const intent = mergeSearchIntent("best korean bbq");
  assert.ok(relevanceScore({
    item: { name: "Korean BBQ", category: "Main Course", description: "Korean grilled dish", price: 35 },
    restaurant,
    intent,
    query: "best korean bbq"
  }));
});

test("food category matching scans catalog category, subcategory, tags, and ingredients", () => {
  const grillIntent = mergeSearchIntent("best grill options");
  const grillItem = {
    name: "Chicken Shish Tawook",
    category: "Main Course",
    subcategory: "Charcoal",
    tags: ["skewer"],
    price: 36
  };
  const grillResult = relevanceScore({
    item: grillItem,
    restaurant: { ...restaurant, cuisine: ["Arabic"], ratingAverage: 4.7, ratingCount: 48 },
    intent: grillIntent,
    query: "best grill options"
  });
  assert.ok(grillResult);
  assert.equal(grillResult.taxonomy.foodCategory, "GRILL");
  assert.ok(grillResult.reasons.includes("restaurant customer rating"));

  const seafoodIntent = mergeSearchIntent("seafood");
  assert.ok(relevanceScore({
    item: {
      name: "Prawn Curry",
      category: "Main Course",
      subcategory: "Curry",
      tags: ["coastal"],
      ingredients: ["prawns"],
      price: 40
    },
    restaurant,
    intent: seafoodIntent,
    query: "seafood"
  }));
  const misspelledCategory = relevanceScore({
    item: { name: "Shish Tawook", category: "Gril", price: 36 },
    restaurant: { ...restaurant, cuisine: ["Arabic"] },
    intent: mergeSearchIntent("grill"),
    query: "grill"
  });
  assert.ok(misspelledCategory);
});

test("best category ranking includes non-bestsellers and uses available restaurant rating evidence", () => {
  const intent = mergeSearchIntent("best grill options");
  const item = { name: "Chicken Grill", category: "Grill", price: 30 };
  const rated = relevanceScore({
    item,
    restaurant: { ...restaurant, ratingAverage: 4.9, ratingCount: 200 },
    intent,
    query: "best grill options"
  });
  const unrated = relevanceScore({
    item,
    restaurant: { ...restaurant, ratingAverage: 0, ratingCount: 0 },
    intent,
    query: "best grill options"
  });

  assert.ok(rated);
  assert.ok(unrated);
  assert.ok(rated.score > unrated.score);
});

test("catalog fallback runs after exact text candidates fail relevance and preserves empty results", async () => {
  const calls = [];
  const initialQuery = { active: true, $text: { $search: "grill" } };
  const fallbackQuery = { active: true };
  const result = await findMenuCandidatesWithFallback({
    initialQuery,
    fallbackQuery,
    search: async (query) => {
      calls.push(query);
      return query.$text ? [{ name: "non-matching item" }] : [{ name: "Chicken Shish Tawook", category: "Grill" }];
    },
    rank: (items) => items.filter((item) => item.category === "Grill")
  });

  assert.equal(calls.length, 2);
  assert.equal(Object.hasOwn(calls[1], "$text"), false);
  assert.equal(result.matches.length, 1);
  const empty = await findMenuCandidatesWithFallback({
    initialQuery,
    fallbackQuery,
    search: async () => [],
    rank: (items) => items
  });
  assert.deepEqual(empty.matches, []);
});

test("category results get contextual follow-ups without synthetic menu data", () => {
  assert.deepEqual(foodDiscoverySuggestions(
    { keywords: ["grill"], cuisines: ["Grill"] },
    [{ item: { category: "Grill" } }]
  ), [
    "Chicken Grills",
    "Seafood Grills",
    "Mixed Grill platters",
    "Affordable Grills",
    "Show more Grills",
    "Compare these dishes"
  ]);
});

test("menu schema accepts optional catalog tags and ingredient evidence", () => {
  assert.ok(MenuItem.schema.path("subcategory"));
  assert.ok(MenuItem.schema.path("tags"));
  assert.ok(MenuItem.schema.path("ingredients"));
});

test("non-English food requests are sent to OpenAI intent understanding", () => {
  for (const query of ["دجاج برياني", "ചിക്കൻ ബിരിയാണി", "चिकन बिरयानी"]) {
    const intent = parseRuleBasedIntent(query);
    const searchIntent = classifySearchIntent(query, intent);
    assert.equal(intent.needsAi, true, `${query} should be routed for language understanding`);
    assert.equal(shouldUseFoodIntentAi(intent, searchIntent, query), true, `${query} should reach OpenAI`);
  }
});

test("restaurant matching returns only catalog-backed exact, partial, or close fuzzy candidates", () => {
  const catalog = [
    { _id: "paradise", name: "Paradise Biryani", searchAliases: ["Paradise Restaurant"], ratingAverage: 4.7, ratingCount: 20 },
    { _id: "demo", name: "KABHI Demo Hotel", hotelName: "KABHI Demonstration Kitchen", cuisine: ["Indian"] },
    { _id: "lusail", name: "Lusail Spice House", searchKeywords: ["spice", "lusail"] }
  ];

  const paradise = rankRestaurantMatches(catalog, "Search for Paradise Restaurant");
  assert.equal(paradise[0].restaurant._id, "paradise");
  assert.equal(paradise[0].matchType, "EXACT");
  assert.equal(rankRestaurantMatches(catalog, "Popular restaurants")[0].matchType, "CATALOG");
  assert.equal(rankRestaurantMatches(catalog, "xyzabc123").length, 0);
  assert.equal(rankRestaurantMatches(catalog, "Lusail Spice Hous")[0].restaurant._id, "lusail");
  const typoCatalog = [
    { _id: "paradise", name: "Paradise Kitchen", ratingAverage: 4.7, ratingCount: 20 },
    { _id: "burger-king", name: "Burger King", ratingAverage: 4.2, ratingCount: 40 },
    { _id: "alfaham", name: "Alfaham House", ratingAverage: 4.5, ratingCount: 10 }
  ];
  assert.equal(rankRestaurantMatches(typoCatalog, "paradaise restaurant")[0].restaurant._id, "paradise");
  assert.equal(rankRestaurantMatches(typoCatalog, "burgr king")[0].restaurant._id, "burger-king");
  assert.equal(rankRestaurantMatches(typoCatalog, "al faham restaurant")[0].restaurant._id, "alfaham");
});

test("confidence bands use the documented inclusive thresholds", () => {
  assert.deepEqual(confidenceBand(100), { confidenceScore: 100, confidenceBand: "EXACT_MATCH" });
  assert.deepEqual(confidenceBand(90), { confidenceScore: 90, confidenceBand: "EXACT_MATCH" });
  assert.deepEqual(confidenceBand(70), { confidenceScore: 70, confidenceBand: "STRONG_MATCH" });
  assert.deepEqual(confidenceBand(69), { confidenceScore: 69, confidenceBand: "POSSIBLE_MATCH" });
  assert.deepEqual(confidenceBand(50), { confidenceScore: 50, confidenceBand: "POSSIBLE_MATCH" });
  assert.deepEqual(confidenceBand(49), { confidenceScore: 49, confidenceBand: "NO_MATCH" });
});

test("weighted restaurant entity resolution prioritizes name, hotel, alias, then keyword", () => {
  const catalog = [
    { _id: "keyword", name: "Other Place", searchKeywords: ["Paradise Restaurant"] },
    { _id: "alias", name: "Other Kitchen", searchAliases: ["Paradise Restaurant"] },
    { _id: "hotel", name: "Other Hotel", hotelName: "Paradise Restaurant" },
    { _id: "name", name: "Paradise Restaurant" }
  ];
  assert.deepEqual(
    resolveRestaurantEntity(catalog, "Search for Paradise Restaurant").map(({ restaurant }) => restaurant._id),
    ["name", "hotel", "alias", "keyword"]
  );
  const aliasMatch = resolveRestaurantEntity(catalog.slice(1, 2), "Paradise Restaurant")[0];
  assert.equal(aliasMatch.score, 90);
  assert.equal(aliasMatch.confidenceBand, "EXACT_MATCH");
  assert.ok(aliasMatch.reasons[0].includes("restaurant alias"));
});

test("lunch ranking excludes beverage and breakfast false positives and repairs category typos from item names", () => {
  const intent = mergeSearchIntent("lunch");
  const results = lunchItems
    .map((item) => ({
      item,
      rank: relevanceScore({ item, restaurant, intent, query: "lunch" })
    }))
    .filter((entry) => entry.rank)
    .sort((left, right) => right.rank.score - left.rank.score);

  assert.deepEqual(results.map(({ item }) => item._id), ["biryani", "butter-chicken", "fried-rice", "grill", "soup"]);
  assert.equal(results.some(({ item }) => ["lassi", "dosa"].includes(item._id)), false);
  assert.equal(results.find(({ item }) => item._id === "grill").rank.score, 66);
  assert.ok(results.find(({ item }) => item._id === "biryani").rank.score >
    results.find(({ item }) => item._id === "soup").rank.score);
  assert.equal(classifyFoodItem(lunchItems[3], restaurant).foodCategory, "SOUP");
  assert.ok(classifyFoodItem(lunchItems[6], restaurant).mealTypes.includes("LUNCH"));
  assert.ok(classifyFoodItem({ name: "Chicken Shawarma" }, restaurant).mealTypes.includes("DINNER"));
});

test("semantic tags are derived from item and restaurant evidence", () => {
  const biryani = classifyFoodItem({ name: "Chicken Biryani", category: "Biryani" }, {
    ...restaurant,
    cuisine: ["Indian"]
  });
  for (const tag of ["rice", "indian", "maincourse", "lunch", "dinner", "protein"]) {
    assert.ok(biryani.semanticTags.includes(tag), `Chicken Biryani should have the ${tag} tag`);
  }
  const grill = classifyFoodItem({ name: "Arabic Mixed Grill", category: "Grill" }, {
    ...restaurant,
    cuisine: ["Arabic"]
  });
  for (const tag of ["grill", "protein", "arabic", "dinner", "lunch"]) {
    assert.ok(grill.semanticTags.includes(tag), `Arabic Mixed Grill should have the ${tag} tag`);
  }
  const lassi = classifyFoodItem({ name: "Mango Lassi", category: "Beverage" }, restaurant);
  assert.ok(["drink", "beverage", "sweet"].every((tag) => lassi.semanticTags.includes(tag)));
});

test("opt-in meal filters exclude mislabeled drinks and desserts while preserving explicit requests", () => {
  const lunch = mergeSearchIntent("lunch");
  const mislabeledDrink = { name: "Mango Lassi", category: "Lunch", price: 12 };
  const mislabeledDessert = { name: "Chocolate Cake", category: "Lunch", price: 15 };
  assert.ok(relevanceScore({
    item: mislabeledDrink, restaurant, intent: lunch, query: "lunch"
  }));
  assert.equal(relevanceScore({
    item: mislabeledDrink, restaurant, intent: lunch, query: "lunch", qualityFeaturesEnabled: true
  }), null);
  assert.equal(relevanceScore({
    item: mislabeledDessert, restaurant, intent: lunch, query: "lunch", qualityFeaturesEnabled: true
  }), null);
  const explicitDessert = mergeSearchIntent("lunch dessert");
  assert.ok(relevanceScore({
    item: mislabeledDessert, restaurant, intent: explicitDessert, query: "lunch dessert", qualityFeaturesEnabled: true
  }));
});

test("taxonomy uses item evidence, restaurant cuisine, popularity, and explicit time windows", () => {
  const vegetarianDosa = classifyFoodItem({ name: "Masala Dosa", category: "Breakfast" }, restaurant);
  assert.equal(vegetarianDosa.foodCategory, "BREAKFAST");
  assert.ok(vegetarianDosa.dietTypes.includes("VEGETARIAN"));
  assert.equal(vegetarianDosa.dietTypes.includes("VEGAN"), false);
  assert.equal(vegetarianDosa.cuisine.includes("Indian"), true);

  const overnight = classifyFoodItem({
    name: "Chicken Wrap",
    category: "Wrap",
    availabilityWindows: [{ start: "20:00", end: "02:00" }],
    bestSeller: true
  }, restaurant);
  assert.ok(overnight.mealTypes.includes("LATE_NIGHT"));
  assert.equal(overnight.popularity, "BEST_SELLER");
  assert.deepEqual(overnight.timeAvailability, [{ start: "20:00", end: "02:00" }]);
});

test("diet, budget, cuisine, location, and availability constraints remove incompatible items", () => {
  const vegetarian = mergeSearchIntent("vegetarian");
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25 },
    restaurant,
    intent: vegetarian,
    query: "vegetarian"
  }), null);

  const underTwenty = mergeSearchIntent("food under 20 QAR");
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25, discountPrice: 18 },
    restaurant,
    intent: underTwenty,
    query: "food under 20 QAR"
  }).itemPrice, 18);

  const lusail = mergeSearchIntent("Restaurants near Lusail");
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25 },
    restaurant,
    intent: lusail,
    query: "Restaurants near Lusail"
  }).score > 0, true);
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25 },
    restaurant: { ...restaurant, address: "Doha, Qatar" },
    intent: lusail,
    query: "Restaurants near Lusail"
  }), null);
  const southIndian = mergeSearchIntent("South Indian");
  assert.ok(relevanceScore({
    item: { name: "Masala Dosa", category: "Breakfast", price: 18 },
    restaurant,
    intent: southIndian,
    query: "South Indian"
  }));
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25 },
    restaurant,
    intent: southIndian,
    query: "South Indian"
  }), null);
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25 },
    restaurant,
    intent: underTwenty,
    query: "food under 20",
    availableNow: false
  }), null);
});

test("sweet, spicy, and popular searches require matching catalog evidence", () => {
  const sweet = mergeSearchIntent("sweet food");
  assert.equal(relevanceScore({
    item: { name: "Sweet Corn Soup - Veg", category: "Soup", price: 12 },
    restaurant,
    intent: sweet,
    query: "sweet food"
  }), null);
  assert.ok(relevanceScore({
    item: { name: "Chocolate Cake", category: "Desserts", price: 15 },
    restaurant,
    intent: sweet,
    query: "sweet food"
  }));

  const spicy = mergeSearchIntent("spicy food");
  assert.equal(relevanceScore({
    item: { name: "Hot & Sour Soup - Veg", category: "Soup", price: 8 },
    restaurant,
    intent: spicy,
    query: "spicy food"
  }), null);

  const popular = mergeSearchIntent("popular food");
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25 },
    restaurant,
    intent: popular,
    query: "popular food"
  }), null);
  assert.ok(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25, bestSeller: true },
    restaurant,
    intent: popular,
    query: "popular food"
  }));

  const family = mergeSearchIntent("family meal");
  assert.equal(relevanceScore({
    item: { name: "Chicken Biryani", category: "Biryani", price: 25 },
    restaurant,
    intent: family,
    query: "family meal"
  }), null);
  assert.ok(relevanceScore({
    item: { name: "Mixed Grill for Two", category: "Sharing Platter", price: 55 },
    restaurant,
    intent: family,
    query: "family meal"
  }));
});

test("unsupported nutrition and serving claims are explicitly disclosed", () => {
  const limitations = buildSearchLimitations(mergeSearchIntent("healthy dinner for 4"));
  assert.ok(limitations.some((item) => item.includes("Nutrition and allergen data")));
  assert.ok(limitations.some((item) => item.includes("Serving sizes")));

  const flavorLimitations = buildSearchLimitations(mergeSearchIntent("less spicy"));
  assert.ok(flavorLimitations.some((item) => item.includes("Flavor preferences")));
});

test("negated preferences do not become positive filters", () => {
  const intent = mergeSearchIntent("not spicy chicken");
  assert.equal(intent.dietaryTerms.includes("SPICY"), false);
  assert.deepEqual(intent.excludedDietaryTerms, ["SPICY"]);
  assert.deepEqual(intent.keywords, ["chicken"]);
});

test("AI may clarify unknown dish words but cannot replace deterministic filters", () => {
  const intent = mergeSearchIntent("mango lassi under 20 QAR", {
    keywords: ["mango lassi"],
    cuisines: ["Indian"],
    maxPrice: 40
  });
  assert.deepEqual(intent.keywords, ["lassi", "mango lassi"]);
  assert.equal(intent.maxPrice, 20);
});
