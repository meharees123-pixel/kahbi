const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseRuleBasedIntent,
  mergeSearchIntent,
  classifyFoodItem,
  relevanceScore,
  buildSearchLimitations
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
  ["Closest breakfast", { closest: true, mealTime: "BREAKFAST" }],
  ["Nearby restaurants", { closest: true }],
  ["I am hungry", { genericQuery: true }],
  ["I'm hungry", { genericQuery: true }],
  ["What should I eat?", { genericQuery: true }],
  ["Popular today", { popularity: true }],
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
  ["Best deals", { promotionSearch: true, popularity: true }],
  ["Offers today", { promotionSearch: true }],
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
