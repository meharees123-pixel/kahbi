const { normalizeAssistantQuery } = require("./assistant-search");

const MEAL_TYPES = ["BREAKFAST", "LUNCH", "DINNER", "SNACK", "LATE_NIGHT"];
const DIETARY_TERMS = [
  "VEGETARIAN",
  "VEGAN",
  "NON_VEGETARIAN",
  "SPICY",
  "HEALTHY",
  "LOW_CALORIE",
  "LOW_CARB",
  "HIGH_PROTEIN",
  "GLUTEN_FREE",
  "MILD",
  "SOUR",
  "HOT"
];
const GROUP_TYPES = ["FAMILY", "KIDS", "OFFICE", "PARTY"];
const SEARCH_INTENTS = [
  "RESTAURANT_SEARCH",
  "MENU_ITEM_SEARCH",
  "CUISINE_SEARCH",
  "MEAL_SEARCH",
  "PROMOTION_SEARCH",
  "LOCATION_SEARCH",
  "FUZZY_SEARCH",
  "GENERAL_DISCOVERY"
];

const STOP_WORDS = new Set([
  "a", "an", "and", "am", "are", "at", "best", "by", "can", "cheap", "closest", "deal", "deals",
  "delivered", "delivery", "discount", "discounted", "do", "for", "food", "give", "good", "hungry",
  "i", "in", "is", "it", "late", "me", "meal", "meals", "near", "nearby", "need", "of", "offers",
  "on", "open", "now", "currently", "options", "or", "order", "people", "person", "please", "popular", "promotion", "promotions",
  "quick", "recommend", "restaurant", "restaurants", "show", "should", "something", "suggest", "today", "list",
  "want", "what", "with", "under", "up", "to", "qar", "the", "eat", "my", "your", "near", "value", "dish", "dishes",
  "highest", "rating", "ratings", "rated", "star", "stars", "top", "free", "coupon", "coupons", "promo", "code", "codes",
  "budget", "friendly", "affordable", "low", "cost", "expensive", "very", "less", "mild", "sour", "hot",
  "description", "contains", "contain", "including", "include", "ingredient", "ingredients", "made", "using",
  "fresh", "freshly"
]);

const FOOD_ALIASES = [
  ["biryani", ["biryani", "biriyani", "biriani"]],
  ["burger", ["burger", "burgers", "hamburger", "hamburgers", "cheeseburger", "cheeseburgers"]],
  ["pizza", ["pizza", "pizzas", "pizzeria"]],
  ["dosa", ["dosa", "dosai"]],
  ["shawarma", ["shawarma", "shawerma"]],
  ["alfaham", ["alfaham", "al faham"]],
  ["rice", ["rice", "fried rice"]],
  ["chicken", ["chicken"]],
  ["soup", ["soup", "soups"]],
  ["juice", ["juice", "juices"]],
  ["lassi", ["lassi", "lassis"]],
  ["coffee", ["coffee", "latte", "espresso", "cappuccino"]],
  ["tea", ["tea", "chai"]],
  ["seafood", ["seafood", "sea foods", "fish", "fishes", "prawn", "prawns", "shrimp", "shrimps", "crab"]],
  ["grill", ["grill", "grills", "grilled", "bbq", "barbecue", "kebab", "kebabs", "kofta", "tandoor", "tandoori", "shish", "tikka", "charcoal grilled"]],
  ["noodles", ["noodle", "noodles", "chow mein"]],
  ["pasta", ["pasta", "spaghetti", "macaroni"]],
  ["combo", ["combo", "combos", "meal combo", "meal combos", "combo meal", "combo meals"]],
  ["sandwich", ["sandwich", "sandwiches", "toast", "wrap", "wraps"]],
  ["salad", ["salad", "salads"]],
  ["fries", ["fries", "french fries"]],
  ["dessert", ["dessert", "desserts", "cake", "sweets"]],
  ["bread", ["bread", "naan", "paratha", "roti"]],
  ["paneer", ["paneer"]],
  ["beef", ["beef"]],
  ["mutton", ["mutton", "lamb"]],
  ["egg", ["egg", "eggs", "omelette", "omelet"]],
  ["dumplings", ["dumpling", "dumplings"]],
  ["hummus", ["hummus"]],
  ["shakshuka", ["shakshuka"]],
  ["sushi", ["sushi"]]
];

const CUISINE_ALIASES = [
  ["South Indian", ["south indian"]],
  ["Indian", ["indian", "india"]],
  ["Arabic", ["arabic", "arab"]],
  ["Chinese", ["chinese"]],
  ["Italian", ["italian"]],
  ["Pakistani", ["pakistani"]],
  ["Cafe", ["cafe", "coffee shop"]],
  ["Grill", ["grill", "grilled", "bbq", "barbecue"]],
  ["Seafood", ["seafood"]]
];

const LOCATION_NAMES = [
  "Lusail", "Doha", "West Bay", "The Pearl", "Al Wakrah", "Al Rayyan", "Msheireb",
  "Al Sadd", "Old Airport", "Education City", "Katara", "The Pearl Qatar"
];

function normalizeFoodText(value) {
  return normalizeAssistantQuery(value)
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function hasPhrase(text, phrase) {
  const normalizedText = ` ${normalizeFoodText(text)} `;
  const normalizedPhrase = ` ${normalizeFoodText(phrase)} `;
  return normalizedPhrase.length > 2 && normalizedText.includes(normalizedPhrase);
}

function editDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = previous[0];
    previous[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const above = previous[rightIndex];
      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
      );
      diagonal = above;
    }
  }
  return previous[right.length];
}

function aliasMatchesText(text, alias) {
  if (hasPhrase(text, alias)) return true;
  const normalizedAlias = normalizeFoodText(alias);
  if (!normalizedAlias || normalizedAlias.includes(" ")) return false;
  const maxDistance = normalizedAlias.length === 5 ? 1 : normalizedAlias.length >= 6 && normalizedAlias.length <= 9 ? 2 : 0;
  if (normalizedAlias === "sweets") {
    const words = normalizeFoodText(text).split(" ");
    if (words.includes("sweet")) return false;
  }
  if (!maxDistance) return false;
  return normalizeFoodText(text).split(" ").some((word) =>
    word.length >= 4 && !STOP_WORDS.has(word) &&
    Math.abs(word.length - normalizedAlias.length) <= maxDistance &&
    editDistance(word, normalizedAlias) <= maxDistance
  );
}

function matchedAliases(text, definitions) {
  return definitions
    .filter(([, aliases]) => aliases.some((alias) => aliasMatchesText(text, alias)))
    .map(([canonical]) => canonical);
}

function detectMealTime(text) {
  if (/\b(late night|midnight|after midnight|overnight)\b/.test(text)) return "LATE_NIGHT";
  if (/\b(breakfast|morning|brunch)\b/.test(text)) return "BREAKFAST";
  if (/\b(lunch|midday|lunch time|afternoon)\b/.test(text)) return "LUNCH";
  if (/\b(dinner|supper|evening)\b/.test(text)) return "DINNER";
  if (/\b(snack|snacks|quick bite|bite sized|quick snack)\b/.test(text)) return "SNACK";
  return null;
}

function detectGroupType(text) {
  if (/\b(kids?|children|child)\b/.test(text)) return "KIDS";
  if (/\b(family|families)\b/.test(text)) return "FAMILY";
  if (/\b(office|workplace|team lunch)\b/.test(text)) return "OFFICE";
  if (/\b(party|celebration|event order)\b/.test(text)) return "PARTY";
  return null;
}

function detectDietaryTerms(text) {
  const terms = [];
  if (/\b(non vegetarian|non veg|non vegetarian food)\b/.test(text)) terms.push("NON_VEGETARIAN");
  else if (/\b(vegetarian|veggie|veg food)\b/.test(text) && !/\b(not|no|without|avoid)\s+vegetarian\b/.test(text)) {
    terms.push("VEGETARIAN");
  }
  if (/\b(vegan)\b/.test(text) && !/\b(not|no|without|avoid)\s+vegan\b/.test(text)) terms.push("VEGAN");
  if (/\b(less|mild|lightly)\s+spicy\b/.test(text)) terms.push("MILD");
  else if (/\b(spicy|spice|hot food)\b/.test(text) &&
      !/\b(not|no|without|avoid)\s+(?:very\s+)?spicy\b/.test(text)) terms.push("SPICY");
  if (/\b(sour|tangy|tart)\b/.test(text)) terms.push("SOUR");
  if (/\b(hot)\b/.test(text) && !/\b(hot food)\b/.test(text)) terms.push("HOT");
  if (/\b(healthy|healthier|healthy food)\b/.test(text) && !/\b(not|no|without|avoid)\s+healthy\b/.test(text)) terms.push("HEALTHY");
  if (/\b(low calorie|low calorie food)\b/.test(text)) terms.push("LOW_CALORIE");
  if (/\b(low carb|low carbohydrate)\b/.test(text)) terms.push("LOW_CARB");
  if (/\b(high protein|protein rich)\b/.test(text)) terms.push("HIGH_PROTEIN");
  if (/\b(gluten free|gluten free food)\b/.test(text)) terms.push("GLUTEN_FREE");
  return [...new Set(terms)];
}

function detectExcludedDietaryTerms(text) {
  const excluded = [];
  if (/\b(not|no|without|avoid)\s+(?:very\s+)?spicy\b/.test(text)) excluded.push("SPICY");
  if (/\b(not|no|without|avoid)\s+vegan\b/.test(text)) excluded.push("VEGAN");
  if (/\b(not|no|without|avoid)\s+vegetarian\b/.test(text)) excluded.push("VEGETARIAN");
  return excluded;
}

function parseBudget(text) {
  const rangeMatch = text.match(/\bbetween\s*(?:qar\s*)?(\d{1,5})\s*(?:and|to)\s*(?:qar\s*)?(\d{1,5})(?:\s*qar)?\b/);
  const maxMatch = text.match(/\b(?:under|below|less than|up to|upto|within|max(?:imum)?)\s*(?:qar\s*)?(\d{1,5})(?:\s*qar)?\b/);
  const minMatch = text.match(/\b(?:over|above|more than|from)\s*(?:qar\s*)?(\d{1,5})(?:\s*qar)?\b/);
  return {
    minPrice: rangeMatch ? Number(rangeMatch[1]) : minMatch ? Number(minMatch[1]) : null,
    maxPrice: rangeMatch ? Number(rangeMatch[2]) : maxMatch ? Number(maxMatch[1]) : null
  };
}

function parsePeopleCount(text) {
  const numberWords = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const match = text.match(/\bfor\s+(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})\s*(?:people|persons|person|people)?\b/);
  if (!match) return null;
  const count = Number(match[1]) || numberWords[match[1]];
  return Number.isInteger(count) && count > 0 ? Math.min(count, 50) : null;
}

function extractIngredientTerms(text) {
  const normalized = normalizeFoodText(text);
  const patterns = [
    /\b(?:contains?|includes?|has|with|made with|using|ingredient(?:s)?(?: of)?)\s+(.+)$/,
    /^(.+?)\s+(?:in|from)\s+(?:the\s+)?description$/,
    /^(.+?)\s+(?:ingredient|ingredients)$/
  ];
  const candidates = patterns
    .map((pattern) => normalized.match(pattern)?.[1])
    .filter(Boolean)
    .flatMap((candidate) => candidate.split(/\s*(?:,|;|\band\b|\bor\b)\s*/));
  const excludedTerms = new Set(["mild", "sour", "hot", "spicy", "very", "less"]);
  return [...new Set(candidates
    .map((candidate) => normalizeFoodText(candidate)
      .split(" ")
      .filter((term) => term && !STOP_WORDS.has(term) && !excludedTerms.has(term))
      .join(" "))
    .filter(Boolean))];
}

function extractExcludedIngredientTerms(text) {
  const normalized = normalizeFoodText(text);
  const match = normalized.match(/\b(?:not|no|without|avoid)\s+(?:any\s+)?(.+)$/);
  if (!match) return [];
  return extractIngredientTerms(`contains ${match[1]}`);
}

function extractPreferenceTerms(text) {
  const match = normalizeFoodText(text).match(
    /\b(?:best|top|cheap|cheapest|cheaper|affordable|value)\s+(?:and\s+)?(.+)$/
  );
  if (!match) return [];
  const knownTerms = new Set([
    ...STOP_WORDS,
    ...FOOD_ALIASES.flatMap(([, aliases]) => aliases.flatMap((alias) => normalizeFoodText(alias).split(" "))),
    ...CUISINE_ALIASES.flatMap(([, aliases]) => aliases.flatMap((alias) => normalizeFoodText(alias).split(" "))),
    ...LOCATION_NAMES.flatMap((location) => normalizeFoodText(location).split(" "))
  ]);
  return match[1].split(" ")
    .filter((term) => term && !/^\d+$/.test(term) &&
      !knownTerms.has(term) &&
      !["best", "top", "cheap", "cheapest", "cheaper", "affordable", "value"].includes(term));
}

function canonicalizeKeyword(term) {
  const normalized = normalizeFoodText(term);
  for (const [canonical, aliases] of FOOD_ALIASES) {
    if (aliases.some((alias) => normalizeFoodText(alias) === normalized)) return canonical;
  }
  return normalized;
}

function buildMongoTextSearch(keywords) {
  const expanded = (keywords || []).flatMap((term) => {
    const canonical = canonicalizeKeyword(term);
    return FOOD_ALIASES.find(([value]) => value === canonical)?.[1] || [canonical];
  });
  return [...new Set(expanded.map(normalizeFoodText).filter(Boolean))].join(" ");
}

async function findMenuCandidatesWithFallback({ initialQuery, fallbackQuery, search, rank }) {
  let items = await search(initialQuery);
  let matches = rank(items);
  if (!matches.length && initialQuery.$text) {
    items = await search(fallbackQuery);
    matches = rank(items);
  }
  return { items, matches };
}

function parseRuleBasedIntent(query) {
  const containsNonAsciiText = /[^\x00-\x7F]/.test(String(query ?? ""));
  const text = normalizeFoodText(query);
  const ingredientTerms = extractIngredientTerms(text);
  const preferenceTerms = extractPreferenceTerms(text);
  const keywords = [...new Set([
    ...matchedAliases(text, FOOD_ALIASES),
    ...ingredientTerms.map(canonicalizeKeyword),
    ...preferenceTerms.map(canonicalizeKeyword)
  ])].slice(0, 6);
  if ((text === "sweet" || /\b(something sweet|sweet food|sweet dish|sweet dishes)\b/.test(text)) &&
      !keywords.includes("dessert")) {
    keywords.push("dessert");
  }
  const cuisines = matchedAliases(text, CUISINE_ALIASES)
    .filter((cuisine) => cuisine !== "Indian" || !hasPhrase(text, "south indian"))
    .slice(0, 4);
  const locations = LOCATION_NAMES
    .filter((location) => hasPhrase(text, location))
    .concat(/\bpearl(?:\s+qatar)?\b/.test(text) ? ["The Pearl"] : [])
    .filter((location, index, matches) => matches.indexOf(location) === index)
    .sort((left, right) => right.length - left.length);
  const budget = parseBudget(text);
  const dietaryTerms = detectDietaryTerms(text).slice(0, 9);
  const excludedDietaryTerms = detectExcludedDietaryTerms(text);
  const excludedKeywords = [...new Set([
    ...FOOD_ALIASES
      .filter(([, aliases]) => aliases.some((alias) =>
        ["no", "without", "avoid", "not"].some((negation) =>
          hasPhrase(text, `${negation} ${alias}`) || hasPhrase(text, `${negation} any ${alias}`)
        )))
      .map(([canonical]) => canonical),
    ...extractExcludedIngredientTerms(text).map(canonicalizeKeyword)
  ])];
  const excludedIngredientTerms = extractExcludedIngredientTerms(text);
  const mealTime = detectMealTime(text);
  const groupType = detectGroupType(text);
  const promotionSearch = /\b(deal|deals|discount|discounted|offer|offers|promotion|promotions|coupons?|promo(?:\s+codes?)?|free delivery)\b/.test(text);
  const popularity = /\b(popular|popularity|trending|best|top|highest rated|highest rating|highest ratings)\b/.test(text);
  const valueMode = /\b(cheap|cheapest|cheaper|affordable|best value|value for money|lowest price|lowest cost|least expensive|less expensive|lower cost|lower price)\b/.test(text)
    ? "VALUE"
    : null;
  const openNow = /\b(?:open now|currently open|open restaurants)\b/.test(text);
  const closest = /\b(closest|nearest|nearest to me|nearby|near me)\b/.test(text);
  const genericQuery = !text ||
    /\b(i am hungry|what should i eat|what should i have|what (?:(?:will|can) i|i (?:will|can)) (?:eat|have)|what is popular nearby|nearby restaurants|best food|popular food|what to eat)\b/.test(text);
  const hasBeverageKeyword = keywords.some((term) => ["juice", "coffee", "tea"].includes(term));
  const foodOnly = !hasBeverageKeyword && (
    /\b(food|meal|dish|dishes)\b/.test(text) || genericQueryText(text) ||
    Boolean(mealTime || dietaryTerms.length || groupType || budget.minPrice !== null || budget.maxPrice !== null)
  );
  const knownPhrases = [
    ...STOP_WORDS,
    ...MEAL_TYPES.map((value) => value.toLowerCase().replace("_", " ")),
    ...DIETARY_TERMS.map((value) => value.toLowerCase().replace("_", " ")),
    ...GROUP_TYPES.map((value) => value.toLowerCase()),
    ...FOOD_ALIASES.flatMap(([, aliases]) => aliases),
    ...CUISINE_ALIASES.flatMap(([, aliases]) => aliases),
    ...LOCATION_NAMES,
    "morning", "afternoon", "evening", "brunch", "midday", "supper", "midnight",
    "looking", "will", "foods", "qatar",
    "family", "families", "kids", "kid", "children", "child", "office", "team",
    "party", "celebration", "today", "spicy", "sweet", "something", "what", "hungry",
    "people", "person", "two", "three", "four", "five", "six", "one", "seven", "eight",
    "nine", "ten", "less", "than", "above", "over", "more", "from", "maximum", "max",
    "highest", "rating", "ratings", "rated", "top", "free",
    "near", "nearby", "lusail", "doha", "west", "bay", "the", "pearl", "al", "wakrah",
    "now", "open", "currently",
    "rayyan", "msheireb", "sadd", "old", "airport", "education", "city", "katara",
    "deals", "deal", "discount", "discounted", "offer", "offers", "promotion", "promotions",
    "under", "below", "up", "to", "within", "qar", "best", "value", "cheap", "cheapest", "cheaper",
    "lowest", "price", "prices", "least", "expensive", "cost", "costs", "lower", "less",
    "affordable", "popular", "popularity", "trending", "top", "rated", "closest", "nearest",
    "healthy", "healthier", "low", "calorie", "carb", "carbohydrate", "high", "protein",
    "rich", "gluten", "free", "non", "vegetarian", "vegan", "veg", "food", "for", "give",
    "suggest", "recommend", "show", "want", "need", "what", "should", "eat", "i", "am",
    "you", "me", "my", "your", "is", "are", "a", "an", "the", "and", "with", "some",
    "quick", "bite", "snack", "snacks", "quick snack", "food for", "restaurants near", "time", "dishes",
    "lunch", "breakfast", "dinner", "snack", "late", "night", "midnight", "between", "and",
    "not", "no", "without", "avoid", "very", "sour", "hot", "mild", "description",
    "contains", "contain", "including", "include", "ingredient", "ingredients", "made", "using"
  ];
  const knownTokens = new Set(knownPhrases.flatMap((phrase) => normalizeFoodText(phrase).split(" ")));
  const ingredientTokens = new Set([
    ...ingredientTerms,
    ...excludedIngredientTerms,
    ...preferenceTerms
  ].flatMap((term) => normalizeFoodText(term).split(" ")));
  const unknownTokens = text.split(" ").filter((token) =>
    token && !/^\d+$/.test(token) &&
    !knownTokens.has(token) && !ingredientTokens.has(token)
  );
  const hasDeterministicFacet = Boolean(
    keywords.length || cuisines.length || locations.length || mealTime || groupType ||
    dietaryTerms.length || budget.minPrice !== null || budget.maxPrice !== null ||
    promotionSearch || popularity || valueMode || closest || openNow || parsePeopleCount(text) ||
    excludedKeywords.length
  );
  return {
    keywords,
    cuisines,
    ...budget,
    dietaryTerms,
    excludedDietaryTerms,
    excludedKeywords,
    mealTime,
    locationQuery: locations[0] || "",
    peopleCount: parsePeopleCount(text),
    groupType,
    promotionSearch,
    popularity,
    valueMode,
    closest,
    foodOnly,
    genericQuery,
    needsAi: containsNonAsciiText || (!hasDeterministicFacet && !genericQuery) || (!promotionSearch && unknownTokens.length > 0)
  };
}

function stripSearchCommand(query) {
  return String(query ?? "")
    .trim()
    .replace(/^(?:(?:please\s+)?(?:search(?:\s+for)?|find|look\s+for|show\s+me|open)\s+)/i, "")
    .replace(/[?!]+$/, "")
    .trim();
}

function extractRestaurantSearchTerm(query) {
  return normalizeFoodText(stripSearchCommand(query)
    .replace(/\b(?:near|around|in)\s+(?:me|near me|lusail|doha|west bay|the pearl(?: qatar)?|al wakrah|al rayyan|msheireb|al sadd|old airport|education city|katara)\b.*$/i, "")
    .replace(/\b(?:restaurants?|hotels?|kitchens?|branches?|caf[eé]s?|eateries|places?)\b/gi, " "))
    .split(" ")
    .filter((term) => term && !STOP_WORDS.has(term))
    .join(" ");
}

function looksLikeRestaurantEntity(query, intent) {
  const cleanedQuery = stripSearchCommand(query);
  const entityTerm = extractRestaurantSearchTerm(query);
  const specificRestaurantMarker = /\b(?:restaurant|hotel|kitchen|branch|cafe|caf[eé]|eatery)\b/i.test(cleanedQuery);
  const meaningfulEntityTerm = entityTerm.split(" ").filter((term) =>
    term && !STOP_WORDS.has(term) && !LOCATION_NAMES.some((location) => normalizeFoodText(location) === term)
  );
  const cuisineTokens = new Set(CUISINE_ALIASES.flatMap(([, aliases]) =>
    aliases.flatMap((alias) => normalizeFoodText(alias).split(" "))
  ));
  const hasFoodFacet = intent.keywords.length > 0 ||
    intent.cuisines.length > 0 ||
    Boolean(intent.mealTime) ||
    intent.promotionSearch;
  if (hasFoodFacet) return false;
  if (intent.cuisines.length && meaningfulEntityTerm.every((term) => cuisineTokens.has(term))) return false;
  if (specificRestaurantMarker) return meaningfulEntityTerm.length > 0;

  const compact = cleanedQuery.replace(/['’.-]/g, "");
  if (/^[A-Z0-9]{2,6}$/.test(compact) || /^[A-Z][a-z]+(?:[A-Z][a-z0-9]+)+$/.test(compact)) {
    return true;
  }
  const titleCaseTerms = cleanedQuery.match(/\b[A-Z][a-z]{2,}\b/g) || [];
  return titleCaseTerms.length >= 2 && meaningfulEntityTerm.length >= 2;
}

function classifySearchIntent(query, intent = parseRuleBasedIntent(query), aiUsed = false) {
  const normalizedQuery = normalizeFoodText(query);
  const restaurantMarker = /\b(?:restaurants?|hotels?|kitchens?|branches?|caf[eé]s?|eateries|places?)\b/i.test(stripSearchCommand(query));
  const confidence = (ruleBased, aiAssisted = 0.72) => aiUsed ? aiAssisted : ruleBased;

  if (intent.promotionSearch) {
    return { type: "PROMOTION_SEARCH", confidence: confidence(0.98), entity: "", source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED" };
  }
  if (looksLikeRestaurantEntity(query, intent)) {
    return {
      type: "RESTAURANT_SEARCH",
      confidence: confidence(0.97),
      entity: extractRestaurantSearchTerm(query),
      source: "RULE_BASED"
    };
  }
  if (intent.keywords.length) {
    return { type: "MENU_ITEM_SEARCH", confidence: confidence(0.97), entity: "", source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED" };
  }
  if (intent.mealTime || intent.groupType) {
    return { type: "MEAL_SEARCH", confidence: confidence(0.94), entity: "", source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED" };
  }
  if (intent.locationQuery || intent.closest) {
    return { type: "LOCATION_SEARCH", confidence: confidence(0.92), entity: "", source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED" };
  }
  if (intent.cuisines.length) {
    return { type: "CUISINE_SEARCH", confidence: confidence(0.95), entity: "", source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED" };
  }
  if (intent.dietaryTerms.length || intent.minPrice !== null || intent.maxPrice !== null || intent.valueMode) {
    return { type: "MENU_ITEM_SEARCH", confidence: confidence(0.88), entity: "", source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED" };
  }
  if (restaurantMarker) {
    return { type: "RESTAURANT_SEARCH", confidence: confidence(0.9), entity: "", source: "RULE_BASED" };
  }
  if (intent.genericQuery || intent.popularity) {
    return { type: "GENERAL_DISCOVERY", confidence: confidence(0.86), entity: "", source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED" };
  }
  return {
    type: "FUZZY_SEARCH",
    confidence: aiUsed ? 0.42 : 0.35,
    entity: normalizedQuery,
    source: aiUsed ? "OPENAI_FILTERS" : "RULE_BASED"
  };
}

function searchIntentAllowsMenuResults(intentType) {
  return !["RESTAURANT_SEARCH", "CUISINE_SEARCH", "LOCATION_SEARCH", "FUZZY_SEARCH"].includes(intentType);
}

function shouldUseFoodIntentAi(ruleIntent, searchIntent, query) {
  const queryWordCount = String(query ?? "").trim().split(/\s+/).filter(Boolean).length;
  const containsNonAsciiText = /[^\x00-\x7F]/.test(String(query ?? ""));
  return Boolean(ruleIntent.needsAi) &&
    (searchIntent.type !== "RESTAURANT_SEARCH" || containsNonAsciiText) &&
    (searchIntent.type !== "FUZZY_SEARCH" || queryWordCount >= 3 || containsNonAsciiText);
}

function rankRestaurantMatches(restaurants, query, limit = 5) {
  const searchTerm = extractRestaurantSearchTerm(query);
  const exactQuery = normalizeFoodText(stripSearchCommand(query));
  if (!searchTerm) {
    return [...restaurants]
      .sort((left, right) =>
        (right.ratingAverage || 0) - (left.ratingAverage || 0) ||
        (right.ratingCount || 0) - (left.ratingCount || 0) ||
        String(left.name || "").localeCompare(String(right.name || ""))
      )
      .slice(0, limit)
      .map((restaurant) => ({ restaurant, score: 100, matchType: "CATALOG" }));
  }

  const searchWords = searchTerm.split(" ").filter(Boolean);
  return restaurants.map((restaurant) => {
    const primaryFields = [
      restaurant.name,
      restaurant.hotelName,
      ...(Array.isArray(restaurant.searchAliases) ? restaurant.searchAliases : [])
    ].map(normalizeFoodText).filter(Boolean);
    const keywordFields = (Array.isArray(restaurant.searchKeywords) ? restaurant.searchKeywords : [])
      .map(normalizeFoodText).filter(Boolean);
    const primaryText = primaryFields.join(" ");
    const allText = [...primaryFields, ...keywordFields].join(" ");
    const allWordsMatchPrimary = searchWords.every((word) => primaryText.split(" ").includes(word));
    const allWordsMatchCatalog = searchWords.every((word) => allText.split(" ").includes(word));
    const compactSearchTerm = searchTerm.replace(/\s+/g, "");
    const exactPhrase = primaryFields.some((field) =>
      field === exactQuery || field === searchTerm || field.replace(/\s+/g, "") === compactSearchTerm
    );
    const phraseMatch = primaryFields.some((field) =>
      field.includes(searchTerm) || field.replace(/\s+/g, "").includes(compactSearchTerm)
    );
    let score = exactPhrase ? 100 : phraseMatch ? 92 : allWordsMatchPrimary ? 84 : allWordsMatchCatalog ? 70 : 0;

    if (!score) {
      const candidateWords = primaryText.split(" ").filter(Boolean);
      const wordSimilarities = searchWords.map((searchWord) => {
        const similarity = candidateWords.reduce((best, word) => {
          if (searchWord === word) return 1;
          if (searchWord.length < 4 || word.length < 4) return best;
          const distance = editDistance(searchWord, word);
          return Math.max(best, 1 - distance / Math.max(searchWord.length, word.length));
        }, 0);
        return similarity >= 0.72 ? similarity : 0;
      });
      if (wordSimilarities.length && wordSimilarities.every(Boolean)) {
        score = Math.round(wordSimilarities.reduce((total, similarity) => total + similarity, 0) / wordSimilarities.length * 68);
      }
    }
    return { restaurant, score, matchType: score === 100 ? "EXACT" : score >= 70 ? "PARTIAL" : score >= 49 ? "FUZZY" : "NONE" };
  })
    .filter((match) => match.score >= 49)
    .sort((left, right) =>
      right.score - left.score ||
      (right.restaurant.ratingAverage || 0) - (left.restaurant.ratingAverage || 0) ||
      (right.restaurant.ratingCount || 0) - (left.restaurant.ratingCount || 0) ||
      String(left.restaurant.name || "").localeCompare(String(right.restaurant.name || ""))
    )
    .slice(0, limit);
}

function confidenceBand(score) {
  const confidenceScore = Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  return {
    confidenceScore,
    confidenceBand: confidenceScore >= 90
      ? "EXACT_MATCH"
      : confidenceScore >= 70
        ? "STRONG_MATCH"
        : confidenceScore >= 50
          ? "POSSIBLE_MATCH"
          : "NO_MATCH"
  };
}

function resolveRestaurantEntity(restaurants, query, limit = 5) {
  const searchTerm = extractRestaurantSearchTerm(query);
  const normalizedQuery = normalizeFoodText(stripSearchCommand(query));
  if (!searchTerm) {
    return rankRestaurantMatches(restaurants, query, limit).map((match) => ({
      ...match,
      ...confidenceBand(match.score),
      matchField: null,
      reasons: ["Catalog restaurant result"]
    }));
  }

  const fields = [
    ["name", 100, "restaurant name"],
    ["hotelName", 95, "hotel name"],
    ["searchAliases", 90, "restaurant alias"],
    ["searchKeywords", 80, "restaurant keyword"]
  ];
  return restaurants.map((restaurant) => {
    let best = { score: 0, field: null, label: null };
    for (const [field, weight, label] of fields) {
      const values = Array.isArray(restaurant[field]) ? restaurant[field] : [restaurant[field]];
      for (const value of values) {
        const normalized = normalizeFoodText(value);
        if (!normalized) continue;
        const score = normalized === normalizedQuery || normalized === searchTerm
          ? weight
          : normalized.includes(searchTerm)
            ? Math.max(0, weight - 8)
            : searchTerm.split(" ").every((word) => normalized.split(" ").includes(word))
              ? Math.max(0, weight - 15)
              : 0;
        if (score > best.score) best = { score, field, label };
      }
    }

    if (!best.score) {
      const fuzzy = rankRestaurantMatches([restaurant], query, 1)[0];
      if (fuzzy && fuzzy.score >= 50) best = { score: fuzzy.score, field: "fuzzy", label: "similar restaurant name" };
    }
    const confidence = confidenceBand(best.score);
    return {
      restaurant,
      score: confidence.confidenceScore,
      ...confidence,
      matchType: confidence.confidenceScore >= 90
        ? "EXACT"
        : confidence.confidenceScore >= 70
          ? "PARTIAL"
          : confidence.confidenceScore >= 50
            ? "FUZZY"
            : "NONE",
      matchField: best.field,
      reasons: best.score
        ? [`${confidence.confidenceBand.replaceAll("_", " ").toLowerCase()} via ${best.label}`]
        : []
    };
  })
    .filter((match) => match.confidenceScore >= 50)
    .sort((left, right) =>
      right.score - left.score ||
      (right.restaurant.ratingAverage || 0) - (left.restaurant.ratingAverage || 0) ||
      String(left.restaurant.name || "").localeCompare(String(right.restaurant.name || ""))
    )
    .slice(0, limit);
}

function genericQueryText(text) {
  return !text || /\b(i am hungry|what should i eat|what should i have|what (?:(?:will|can) i|i (?:will|can)) (?:eat|have)|what to eat)\b/.test(text);
}

function mergeSearchIntent(query, aiIntent = {}) {
  const parsed = parseRuleBasedIntent(query);
  const rawKeywords = Array.isArray(aiIntent.keywords) ? aiIntent.keywords : [];
  const rawCuisines = Array.isArray(aiIntent.cuisines) ? aiIntent.cuisines : [];
  const rawDietaryTerms = Array.isArray(aiIntent.dietaryTerms) ? aiIntent.dietaryTerms : [];
  const excludedDietaryTerms = parsed.excludedDietaryTerms;
  const excludedKeywords = parsed.excludedKeywords;
  const keywords = [...new Set([
    ...parsed.keywords,
    ...rawKeywords
      .filter((term) => typeof term === "string")
      .map(canonicalizeKeyword)
      .filter((term) => term && term.length <= 80 && !excludedKeywords.includes(term))
  ])].slice(0, 6);
  const cuisines = parsed.cuisines.length
    ? parsed.cuisines
    : rawCuisines.filter((value) => typeof value === "string").map((value) => value.trim()).filter(Boolean).slice(0, 4);
  const dietaryTerms = [...new Set([
    ...rawDietaryTerms.filter((value) => DIETARY_TERMS.includes(value)),
    ...parsed.dietaryTerms
  ])].filter((value) => !excludedDietaryTerms.includes(value));
  const budget = {
    minPrice: parsed.minPrice ?? (Number.isFinite(aiIntent.minPrice) && aiIntent.minPrice >= 0 ? Math.min(aiIntent.minPrice, 10000) : null),
    maxPrice: parsed.maxPrice ?? (Number.isFinite(aiIntent.maxPrice) && aiIntent.maxPrice >= 0 ? Math.min(aiIntent.maxPrice, 10000) : null)
  };
  return {
    keywords,
    cuisines,
    ...budget,
    dietaryTerms,
    excludedDietaryTerms,
    excludedKeywords,
    mealTime: parsed.mealTime || (MEAL_TYPES.includes(aiIntent.mealTime) ? aiIntent.mealTime : null),
    locationQuery: parsed.locationQuery || (typeof aiIntent.locationQuery === "string" ? aiIntent.locationQuery.trim().slice(0, 80) : ""),
    peopleCount: parsed.peopleCount ?? (Number.isInteger(aiIntent.peopleCount) && aiIntent.peopleCount > 0 ? Math.min(aiIntent.peopleCount, 50) : null),
    groupType: parsed.groupType,
    promotionSearch: parsed.promotionSearch,
    popularity: parsed.popularity,
    valueMode: parsed.valueMode,
    closest: parsed.closest,
    foodOnly: parsed.foodOnly,
    genericQuery: parsed.genericQuery,
    needsAi: parsed.needsAi
  };
}

function classifyFoodItem(item = {}, restaurant = {}) {
  const name = normalizeFoodText(item.name);
  const category = normalizeFoodText(item.category);
  const text = normalizeFoodText([
    name,
    category,
    item.subcategory,
    item.description,
    ...(Array.isArray(item.ingredients) ? item.ingredients : []),
    ...(Array.isArray(item.tags) ? item.tags : [])
  ].join(" "));
  const categorySource = normalizeFoodText([
    name,
    category,
    item.subcategory,
    ...(Array.isArray(item.ingredients) ? item.ingredients : []),
    ...(Array.isArray(item.tags) ? item.tags : [])
  ].join(" "));

  let foodCategory = "OTHER";
  if (/\b(juice|tea|chai|coffee|latte|espresso|cappuccino|lassi|drink|beverage|soda|water|shake|smoothie)\b/.test(text)) {
    foodCategory = "BEVERAGE";
  } else if (/\b(soup|broth|shorba)\b/.test(text)) {
    foodCategory = "SOUP";
  } else if (/\b(cake|dessert|sweet|ice cream|pudding|pastry|brownie)\b/.test(text)) {
    foodCategory = "DESSERT";
  } else if (/\b(breakfast|dosa|dosai|idli|omelette|omelet|pancake|waffle|shakshuka|poha|upma)\b/.test(categorySource)) {
    foodCategory = "BREAKFAST";
  } else if (/\b(rice|biryani|biriyani|biriani|pulao|pilaf)\b/.test(categorySource)) {
    foodCategory = "RICE";
  } else if (/\b(grill|grilled|bbq|barbecue|kebab|kofta|tawook|tandoor|tandoori|shish|tikka|charcoal)\b/.test(categorySource)) {
    foodCategory = "GRILL";
  } else if (/\b(seafood|fish|prawn|prawns|shrimp|crab|lobster|squid|calamari)\b/.test(categorySource)) {
    foodCategory = "SEAFOOD";
  } else if (/\b(burger|hamburger)\b/.test(categorySource)) {
    foodCategory = "BURGER";
  } else if (/\b(pizza)\b/.test(categorySource)) {
    foodCategory = "PIZZA";
  } else if (/\b(noodle|chow mein|pasta|spaghetti|macaroni)\b/.test(categorySource)) {
    foodCategory = "NOODLES_PASTA";
  } else if (/\b(starter|appetizer|dumpling|samosa|spring roll|fries|snack)\b/.test(categorySource)) {
    foodCategory = "STARTER";
  } else if (/\b(main course|curry|masala|nihari|stew|shawarma|wrap|sandwich|chicken|beef|mutton|lamb|fish|seafood)\b/.test(categorySource)) {
    foodCategory = "MAIN";
  } else if (/\b(bread|naan|paratha|roti|toast)\b/.test(categorySource)) {
    foodCategory = "BREAD";
  }

  let mealTypes = [];
  if (foodCategory === "BEVERAGE") {
    if (/\b(tea|chai|coffee|latte|espresso|cappuccino)\b/.test(text)) mealTypes.push("BREAKFAST");
    mealTypes.push("SNACK");
  } else if (foodCategory === "BREAKFAST") {
    mealTypes.push("BREAKFAST", "SNACK");
  } else if (["RICE", "GRILL", "SEAFOOD", "BURGER", "PIZZA", "NOODLES_PASTA", "MAIN"].includes(foodCategory)) {
    mealTypes.push("LUNCH", "DINNER");
  } else if (foodCategory === "SOUP") {
    mealTypes.push("LUNCH", "DINNER");
  } else if (foodCategory === "STARTER") {
    mealTypes.push("SNACK", "LUNCH", "DINNER");
  } else if (foodCategory === "DESSERT") {
    mealTypes.push("SNACK", "DINNER");
  } else if (foodCategory === "BREAD") {
    mealTypes.push("BREAKFAST", "LUNCH", "DINNER", "SNACK");
  } else if (/\b(lunch|launch)\b/.test(categorySource)) {
    mealTypes.push("LUNCH");
  }

  const windows = Array.isArray(item.availabilityWindows) && item.availabilityWindows.length
    ? item.availabilityWindows
    : item.availabilityStart || item.availabilityEnd
      ? [{ start: item.availabilityStart || "", end: item.availabilityEnd || "" }]
      : [];
  const hasOvernightWindow = windows.some(({ start = "", end = "" }) =>
    /^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end) && start > end
  );
  if (hasOvernightWindow || /\b(late night|midnight|overnight)\b/.test(text)) mealTypes.push("LATE_NIGHT");
  if (/\b(lunch|launch)\b/.test(categorySource)) mealTypes.push("LUNCH");

  const groupTypes = [];
  if (/\b(family|for two|for 2|family pack|sharing platter)\b/.test(text)) groupTypes.push("FAMILY");
  if (/\b(kids|kid|children|child)\b/.test(text)) groupTypes.push("KIDS");
  if (/\b(office|corporate|team lunch)\b/.test(text)) groupTypes.push("OFFICE");
  if (/\b(party|celebration|event pack)\b/.test(text)) groupTypes.push("PARTY");

  const foodType = String(item.foodType || "").toUpperCase();
  const dietTypes = [];
  const meatEvidence = foodType === "NON_VEGETARIAN" ||
    /\b(chicken|beef|mutton|lamb|fish|prawn|prawns|shrimp|seafood|meat)\b/.test(name);
  const vegetarianEvidence = foodType === "VEGETARIAN" || foodType === "VEGAN" ||
    /\b(veg|vegetarian|vegetable|dosa|dosai|paneer|hummus|falafel)\b/.test(name);
  if (!meatEvidence && vegetarianEvidence) {
    dietTypes.push("VEGETARIAN");
  }
  if (foodType === "VEGAN") dietTypes.push("VEGAN");
  if (meatEvidence) {
    dietTypes.push("NON_VEGETARIAN");
  }
  const popularity = item.bestSeller
    ? "BEST_SELLER"
    : item.chefRecommended
      ? "CHEF_RECOMMENDED"
      : "UNRATED";
  const cuisines = [...new Set((Array.isArray(restaurant.cuisine) ? restaurant.cuisine : [])
    .map((value) => {
      const normalized = normalizeFoodText(value);
      return normalized === "india" ? "Indian" : String(value).trim();
    })
    .filter(Boolean))];
  const confidence = foodCategory === "OTHER" ? 0.25 : foodCategory === "MAIN" || foodCategory === "STARTER" ? 0.75 : 0.95;
  const semanticTags = new Set([
    foodCategory === "RICE" ? "rice" : "",
    ["MAIN", "RICE", "GRILL", "SEAFOOD", "BURGER", "PIZZA", "NOODLES_PASTA"].includes(foodCategory) ? "maincourse" : "",
    foodCategory === "GRILL" ? "grill" : "",
    foodCategory === "SEAFOOD" ? "seafood" : "",
    foodCategory === "BEVERAGE" ? "drink" : "",
    foodCategory === "BEVERAGE" ? "beverage" : "",
    meatEvidence || (foodCategory === "GRILL" && /\bmixed grill\b/.test(name)) ? "protein" : "",
    /\b(spicy|chili|chilli)\b/.test(text) ? "spicy" : "",
    (/\b(sweet|dessert|cake|sugar)\b/.test(text) || /\bmango lassi\b/.test(name)) ? "sweet" : "",
    ...mealTypes.map((mealType) => mealType.toLowerCase()),
    ...cuisines.map((cuisineName) => normalizeFoodText(cuisineName))
  ].filter(Boolean));

  return {
    mealTypes: [...new Set(mealTypes)],
    groupTypes: [...new Set(groupTypes)],
    cuisine: cuisines,
    foodCategory,
    dietTypes: [...new Set(dietTypes)],
    popularity,
    semanticTags: [...semanticTags],
    timeAvailability: windows,
    confidence
  };
}

function phraseMatches(text, phrase) {
  return hasPhrase(text, phrase);
}

function cuisineMatches(queryCuisine, taxonomy, item, restaurant) {
  const query = normalizeFoodText(queryCuisine);
  const source = normalizeFoodText([
    ...(taxonomy.cuisine || []),
    item.category,
    item.name,
    restaurant.category,
    restaurant.name
  ].join(" "));
  if (query === "indian" && (hasPhrase(source, "indian") || hasPhrase(source, "india"))) return true;
  if (query === "south indian") {
    return hasPhrase(source, "south indian") ||
      hasPhrase(source, "indian") && taxonomy.foodCategory === "BREAKFAST";
  }
  if (query === "grill" && taxonomy.foodCategory === "GRILL") return true;
  if (query === "seafood" && taxonomy.foodCategory === "SEAFOOD") return true;
  return aliasMatchesText(source, query);
}

function dietMatches(term, taxonomy, item, text) {
  if (term === "VEGETARIAN" || term === "VEGAN" || term === "NON_VEGETARIAN") {
    return taxonomy.dietTypes.includes(term);
  }
  const phrases = {
    SPICY: ["spicy", "chili", "chilli", "extra hot"],
    HEALTHY: ["healthy"],
    LOW_CALORIE: ["low calorie"],
    LOW_CARB: ["low carb"],
    HIGH_PROTEIN: ["high protein", "protein rich"],
    GLUTEN_FREE: ["gluten free"],
    MILD: ["mild", "less spicy", "not very spicy", "lightly spicy"],
    SOUR: ["sour", "tangy", "tart"],
    HOT: ["hot", "spicy", "chili", "chilli", "extra hot"]
  };
  return (phrases[term] || [term.toLowerCase()]).some((phrase) => phraseMatches(text, phrase));
}

function relevanceScore({
  item,
  restaurant,
  intent,
  query,
  availableNow = true,
  localMealTime = null,
  qualityFeaturesEnabled = false
}) {
  if (!availableNow) return null;
  const taxonomy = classifyFoodItem(item, restaurant);
  const itemText = normalizeFoodText([
    item.name,
    item.category,
    item.subcategory,
    item.description,
    ...(Array.isArray(item.ingredients) ? item.ingredients : []),
    ...(Array.isArray(item.tags) ? item.tags : [])
  ].join(" "));
  const restaurantText = normalizeFoodText([
    restaurant.name,
    restaurant.address,
    restaurant.category,
    ...(restaurant.cuisine || [])
  ].join(" "));
  const allText = `${itemText} ${restaurantText}`;
  const reasons = [];
  let score = 0;
  let matchedKeywords = [];

  if (intent.locationQuery && !hasPhrase(normalizeFoodText(restaurant.address), intent.locationQuery)) return null;
  if (intent.cuisines?.length && !intent.cuisines.some((cuisine) => cuisineMatches(cuisine, taxonomy, item, restaurant))) return null;
  if (intent.mealTime) {
    if (!taxonomy.mealTypes.includes(intent.mealTime)) return null;
    score += intent.mealTime === "LUNCH" || intent.mealTime === "DINNER" ? 42 : 48;
    if (["RICE", "GRILL", "SEAFOOD", "BURGER", "PIZZA", "NOODLES_PASTA", "MAIN"].includes(taxonomy.foodCategory)) score += 24;
    else if (taxonomy.foodCategory === "SOUP") score += 10;
    else if (taxonomy.foodCategory === "STARTER") score += 6;
    if (intent.mealTime === "LUNCH" && /\bmain course\b/.test(normalizeFoodText(item.category))) score += 2;
    if (intent.mealTime === "LUNCH" && /\blaunch\b/.test(normalizeFoodText(item.category))) score += 1;
    reasons.push(`${intent.mealTime.replace("_", " ").toLowerCase()} suitable`);
  }
  if (intent.groupType && !taxonomy.groupTypes.includes(intent.groupType)) return null;

  const terms = (intent.keywords || []).map(canonicalizeKeyword).filter(Boolean);
  if ((intent.excludedKeywords || []).some((term) => {
    const aliases = FOOD_ALIASES.find(([canonical]) => canonical === term)?.[1] || [term];
    return aliases.some((alias) => phraseMatches(itemText, alias));
  })) return null;
  const explicitCategoryRequest = terms.some((term) => {
    const aliases = FOOD_ALIASES.find(([canonical]) => canonical === term)?.[1] || [term];
    return aliases.some((alias) => aliasMatchesText(itemText, alias));
  }) || /\b(drink|beverage|dessert|sweet|grill|main course)\b/.test(normalizeFoodText(query));
  if (qualityFeaturesEnabled && !explicitCategoryRequest && intent.mealTime === "LUNCH" &&
      ["BEVERAGE", "DESSERT"].includes(taxonomy.foodCategory)) return null;
  if (qualityFeaturesEnabled && !explicitCategoryRequest && intent.mealTime === "BREAKFAST" &&
      ["MAIN", "GRILL"].includes(taxonomy.foodCategory)) return null;
  const hasBeverageTerm = terms.some((term) => ["juice", "coffee", "tea"].includes(term));
  if (intent.foodOnly && !intent.mealTime && !hasBeverageTerm && taxonomy.foodCategory === "BEVERAGE") return null;
  if (terms.length) {
    matchedKeywords = terms.filter((term) => {
      const aliases = FOOD_ALIASES.find(([canonical]) => canonical === term)?.[1] || [term];
      return aliases.some((alias) => aliasMatchesText(itemText, alias));
    });
    if (matchedKeywords.length !== terms.length) return null;
    const exactNameMatch = matchedKeywords.every((term) =>
      (FOOD_ALIASES.find(([canonical]) => canonical === term)?.[1] || [term])
        .some((alias) => aliasMatchesText(normalizeFoodText(item.name), alias))
    );
    score += exactNameMatch ? 42 : 28;
    reasons.push(`matches ${matchedKeywords[0]}`);
  }
  if (intent.cuisines?.length) {
    score += 16;
    reasons.push(`${intent.cuisines[0]} cuisine`);
  }

  const itemPrice = item.discountPrice !== null && item.discountPrice !== undefined ? item.discountPrice : item.price;
  if (intent.minPrice !== null && intent.minPrice !== undefined && itemPrice < intent.minPrice) return null;
  if (intent.maxPrice !== null && intent.maxPrice !== undefined && itemPrice > intent.maxPrice) return null;
  if (intent.minPrice !== null || intent.maxPrice !== null) {
    score += 12;
    reasons.push(`within ${intent.maxPrice !== null && intent.maxPrice !== undefined ? `QAR ${intent.maxPrice}` : `above QAR ${intent.minPrice}`}`);
  }

  for (const term of intent.dietaryTerms || []) {
    if (!dietMatches(term, taxonomy, item, allText)) return null;
    score += ["VEGAN", "VEGETARIAN", "NON_VEGETARIAN"].includes(term) ? 18 : 10;
    reasons.push(`${term.toLowerCase().replace("_", " ")} match`);
  }
  if ((intent.excludedDietaryTerms || []).some((term) => dietMatches(term, taxonomy, item, allText))) return null;

  if (intent.popularity) {
    if (item.bestSeller) {
      score += 8;
      reasons.push("restaurant-marked bestseller");
    } else if (item.chefRecommended) {
      score += 6;
      reasons.push("chef-recommended");
    }
    const ratingAverage = Number(restaurant.ratingAverage);
    const ratingCount = Number(restaurant.ratingCount);
    if (ratingCount > 0 && Number.isFinite(ratingAverage) && ratingAverage > 0) {
      const confidence = Math.min(1, Math.log10(ratingCount + 1) / 2);
      score += Math.round(Math.min(5, ratingAverage) * confidence * 2);
      reasons.push("restaurant customer rating");
    }
  } else if (item.bestSeller) {
    score += 5;
    reasons.push("bestseller");
  } else if (item.chefRecommended) {
    score += 3;
    reasons.push("chef-recommended");
  }

  if (intent.valueMode) {
    score += 25 + (terms.length || intent.cuisines?.length ? 0 : 25) +
      (item.discountPrice !== null && item.discountPrice !== undefined ? 8 : 4);
    reasons.push("price-sorted option");
    reasons.push(item.discountPrice !== null && item.discountPrice !== undefined ? "discounted price" : "lower-priced option");
  }
  if (intent.closest && Number.isFinite(restaurant.distanceKm)) {
    score += Math.max(0, 10 - Math.min(restaurant.distanceKm, 10));
    reasons.push("nearby");
  }
  if (intent.peopleCount) {
    score += 5;
    reasons.push("group size noted; portion size not verified");
  }
  if (intent.groupType) {
    score += taxonomy.groupTypes.includes(intent.groupType) ? 10 : 2;
    reasons.push(taxonomy.groupTypes.includes(intent.groupType)
      ? `${intent.groupType.toLowerCase()} option`
      : "group suitability not verified");
  }
  if (!intent.mealTime && localMealTime && taxonomy.mealTypes.includes(localMealTime)) {
    score += 5;
    reasons.push(`suits ${localMealTime.toLowerCase()}`);
  }
  if (!score && (intent.genericQuery && !intent.popularity || intent.groupType || intent.peopleCount)) {
    score = item.bestSeller ? 35 : item.chefRecommended ? 30 : taxonomy.confidence >= 0.75 ? 20 : 0;
    if (item.bestSeller) reasons.push("bestseller");
    if (item.chefRecommended) reasons.push("chef-recommended");
  }
  if (!score && !intent.popularity && !terms.length && !intent.mealTime && !intent.cuisines?.length && !intent.groupType && !intent.peopleCount) {
    score = taxonomy.confidence >= 0.75 ? 15 : 0;
  }
  if (!score) return null;
  if (!reasons.length) reasons.push("Available catalog item");
  return {
    score: Math.min(100, Math.round(score)),
    reasons: [...new Set(reasons)],
    taxonomy,
    matchedKeywords,
    itemPrice
  };
}

function foodDiscoverySuggestions(intent = {}, recommendations = []) {
  const cuisineCategory = (intent.cuisines || []).find((value) =>
    ["Grill", "Seafood"].includes(value)
  );
  const resultCategories = recommendations
    .map(({ item }) => String(item?.category || "").trim())
    .filter(Boolean);
  const categoryCounts = new Map();
  for (const value of resultCategories) {
    categoryCounts.set(value, (categoryCounts.get(value) || 0) + 1);
  }
  const catalogCategory = [...categoryCounts.entries()]
    .sort((left, right) => right[1] - left[1])[0]?.[0];
  const requestedCategory = cuisineCategory || catalogCategory || (intent.keywords || []).find(Boolean) || "";
  const category = requestedCategory.charAt(0).toUpperCase() + requestedCategory.slice(1);
  if (!category) {
    return ["Show more dishes", "Show cheaper options", "Popular restaurants", "Current offers"];
  }
  const pluralCategory = category.endsWith("s") ? category : `${category}s`;
  return [
    `Chicken ${pluralCategory}`,
    `Seafood ${pluralCategory}`,
    `Mixed ${category} platters`,
    `Affordable ${pluralCategory}`,
    `Show more ${pluralCategory}`,
    "Compare these dishes"
  ];
}

function buildSearchLimitations(intent) {
  const limitations = [];
  if (intent.dietaryTerms?.some((term) => ["HEALTHY", "LOW_CALORIE", "LOW_CARB", "HIGH_PROTEIN", "GLUTEN_FREE"].includes(term))) {
    limitations.push("Nutrition and allergen data is not available for all menu items; these preferences are only matched against explicit menu text.");
  }
  if (intent.dietaryTerms?.includes("SPICY")) {
    limitations.push("Spice level is not standardized; matches use explicit menu wording and should be confirmed with the restaurant.");
  }
  if (intent.dietaryTerms?.some((term) => ["MILD", "SOUR", "HOT"].includes(term))) {
    limitations.push("Flavor preferences are matched against explicit menu wording and descriptions; taste intensity is not standardized.");
  }
  if (intent.groupType || intent.peopleCount) {
    limitations.push("Serving sizes and group-meal capacity are not verified; group size guides relevance only.");
  }
  if (intent.groupType) {
    limitations.push("Group suitability is not explicitly catalogued for every menu item; verify portions with the restaurant.");
  }
  if (intent.popularity) {
    limitations.push("Top picks use menu relevance, available restaurant ratings, and catalog bestseller or chef-recommended labels; live item-level order trends are not available.");
  }
  if (intent.closest && !intent.locationProvided) {
    limitations.push("Set a delivery location to rank restaurants by distance.");
  }
  if (intent.locationQuery && !intent.locationProvided) {
    limitations.push("Area matching uses restaurant address text. Set a delivery pin to verify service coverage.");
  }
  if (intent.mealTime === "LATE_NIGHT") {
    limitations.push("Late-night suitability is only verified where menu hours explicitly cross midnight; restaurant hours are current, not future availability.");
  }
  if (intent.promotionSearch) {
    limitations.push("Only active promotions currently stored in KABHI are shown; confirm offer terms before ordering.");
  }
  return limitations;
}

module.exports = {
  MEAL_TYPES,
  DIETARY_TERMS,
  GROUP_TYPES,
  SEARCH_INTENTS,
  FOOD_ALIASES,
  normalizeFoodText,
  canonicalizeKeyword,
  buildMongoTextSearch,
  findMenuCandidatesWithFallback,
  parseRuleBasedIntent,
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
  foodDiscoverySuggestions,
  buildSearchLimitations
};
