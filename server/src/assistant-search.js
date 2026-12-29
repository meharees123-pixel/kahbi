const ASSISTANT_INTENTS = new Set([
  "search_food",
  "cheapest_result",
  "sort_results",
  "filter_results",
  "clarification"
]);
const SORT_OPTIONS = new Set(["price_ascending", "price_descending", null]);
const ASSISTANT_INTENT_KEYS = [
  "intent",
  "food_item",
  "cuisine",
  "location",
  "restaurant",
  "sort_by",
  "uses_previous_results",
  "confidence"
];
const RESTAURANT_SEARCH_KEYS = [
  "food_item",
  "cuisine",
  "location",
  "restaurant",
  "open_now",
  "currency",
  "limit"
];

function normalizeAssistantQuery(value) {
  let normalized = String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bi['’]m\b/g, "i am")
    .replace(/\bwhat['’]s\b/g, "what is")
    .replace(/&/g, " and ")
    .replace(/\bi m\b/g, "i am")
    .replace(/\bwhat s\b/g, "what is")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
  const corrections = [
    [/\bbudget\s+friendly\b/g, "affordable"],
    [/\blow\s+cost\b/g, "affordable"],
    [/\bnot\s+expensive\b/g, "affordable"],
    [/\bcheepest\b/g, "cheapest"],
    [/\bcheeper\b/g, "cheaper"],
    [/\bcheep\b/g, "cheap"],
    [/\bofr\b/g, "for"],
    [/\bresturant(s)?\b/g, "restaurant$1"],
    [/\brestraunt(s)?\b/g, "restaurant$1"],
    [/\brestuarant(s)?\b/g, "restaurant$1"],
    [/\bmost\s+cheapest\b/g, "cheapest"],
    [/\bmost\s+lowest\b/g, "lowest"],
    [/\bmost\s+least\b/g, "least"]
  ];
  for (const [pattern, replacement] of corrections) normalized = normalized.replace(pattern, replacement);
  return normalized;
}

function isCheapestQuery(value) {
  const normalized = normalizeAssistantQuery(value);
  return /\b(cheapest|cheaper|lowest price|lowest cost|least expensive|less expensive|lower cost|lower price)\b/.test(normalized);
}

function isCheapestFollowUpQuery(value) {
  const normalized = normalizeAssistantQuery(value);
  const sortTerms = new Set([
    "cheapest", "cheaper", "lowest", "price", "cost", "least", "expensive", "less",
    "lower", "affordable", "which", "what", "who", "one", "ones", "option", "options", "is", "are", "the",
    "a", "an", "most", "restaurant", "restaurants", "dish", "dishes", "among", "these",
    "those", "them", "options", "results", "shown", "previous", "list", "find", "show",
    "me", "of", "in", "for", "do", "you", "have"
  ]);
  return isCheapestQuery(normalized) &&
    normalized.split(" ").every((term) => !term || sortTerms.has(term));
}

function redactAssistantQuery(value) {
  return String(value ?? "")
    .slice(0, 500)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
    .replace(/\b(password|passcode|otp|one[- ]time code|verification code|cvv|security code|iban)\b(?:\s*(?:is|:|=))?\s*[^\s,;]+/gi, "$1 [REDACTED_SECRET]")
    .replace(/\+?\d(?:[\s().-]*\d){7,}/g, "[REDACTED_NUMBER]");
}

function validateAssistantIntent(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (Object.keys(value).length !== ASSISTANT_INTENT_KEYS.length ||
      ASSISTANT_INTENT_KEYS.some((key) => !Object.hasOwn(value, key)) ||
      !ASSISTANT_INTENTS.has(value.intent) ||
      !SORT_OPTIONS.has(value.sort_by) ||
      typeof value.uses_previous_results !== "boolean" ||
      typeof value.confidence !== "number" ||
      !Number.isFinite(value.confidence) ||
      value.confidence < 0 || value.confidence > 1) return null;
  const nullableText = (text) => text === null ||
    (typeof text === "string" && text.length <= 120);
  if (!["food_item", "cuisine", "location", "restaurant"].every((key) => nullableText(value[key]))) return null;
  return {
    intent: value.intent,
    food_item: value.food_item?.trim() || null,
    cuisine: value.cuisine?.trim() || null,
    location: value.location?.trim() || null,
    restaurant: value.restaurant?.trim() || null,
    sort_by: value.sort_by,
    uses_previous_results: value.uses_previous_results,
    confidence: value.confidence
  };
}

function validateRestaurantSearchArguments(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).length !== RESTAURANT_SEARCH_KEYS.length ||
      RESTAURANT_SEARCH_KEYS.some((key) => !Object.hasOwn(value, key))) return null;
  const nullableText = (text) => text === null ||
    (typeof text === "string" && text.length <= 120);
  if (!["food_item", "cuisine", "location", "restaurant"].every((key) => nullableText(value[key])) ||
      typeof value.open_now !== "boolean" ||
      value.currency !== "QAR" ||
      !Number.isInteger(value.limit) || value.limit < 1 || value.limit > 50) return null;
  return {
    food_item: value.food_item?.trim() || null,
    cuisine: value.cuisine?.trim() || null,
    location: value.location?.trim() || null,
    restaurant: value.restaurant?.trim() || null,
    open_now: value.open_now,
    currency: value.currency,
    limit: value.limit
  };
}

function buildRestaurantSearchArguments(assistantIntent, query, filters = {}) {
  return validateRestaurantSearchArguments({
    food_item: assistantIntent?.food_item || filters.foodItem || null,
    cuisine: assistantIntent?.cuisine || filters.cuisine || null,
    location: assistantIntent?.location || filters.location || null,
    restaurant: assistantIntent?.restaurant || filters.restaurant || null,
    open_now: filters.openNow === true || /\b(open now|currently open)\b/.test(normalizeAssistantQuery(query)),
    currency: "QAR",
    limit: 50
  });
}

function numericPrice(result) {
  const price = Number(result?.price);
  return Number.isFinite(price) && price >= 0 ? price : null;
}

function sortPriceResults(results, direction = "price_ascending") {
  const multiplier = direction === "price_descending" ? -1 : 1;
  return (Array.isArray(results) ? results : [])
    .map((result, index) => ({ result, index, price: numericPrice(result) }))
    .filter((entry) => entry.price !== null)
    .sort((left, right) =>
      (left.price - right.price) * multiplier ||
      String(left.result.restaurantName || "").localeCompare(String(right.result.restaurantName || "")) ||
      String(left.result.dishName || "").localeCompare(String(right.result.dishName || "")) ||
      left.index - right.index
    )
    .map(({ result }) => result);
}

function describeCheapestResults(results, query, { restaurantMode = false, contextTerms = [] } = {}) {
  const sorted = sortPriceResults(results);
  if (!sorted.length) {
    return restaurantMode
      ? "I couldn't compare those restaurants because no current menu prices are available."
      : "I couldn't compare the earlier dishes because they are no longer available.";
  }
  const cheapest = sorted[0];
  const price = numericPrice(cheapest);
  const currency = cheapest.currency || "QAR";
  const cuisine = Array.isArray(cheapest.cuisine) ? cheapest.cuisine[0] : cheapest.cuisine;
  const category = cheapest.category || "";
  const ignoredTerms = new Set([
    "cheapest", "cheaper", "lowest", "price", "cost", "least", "expensive", "less",
    "lower", "find", "search", "show", "me", "the", "a", "an", "which", "what",
    "is", "are", "one", "most", "restaurant", "restaurants", "dish", "dishes"
  ]);
  const queryDescriptor = normalizeAssistantQuery(query)
    .split(" ")
    .filter((term) => term && !ignoredTerms.has(term))
    .join(" ");
  const fallbackTerms = Array.isArray(contextTerms) && contextTerms.length
    ? contextTerms
    : [cuisine, category];
  const qualifier = (queryDescriptor || fallbackTerms.filter(Boolean).join(" ").trim())
    .replace(/^./, (first) => first.toUpperCase());
  const onlyResult = sorted.length === 1;
  const heading = restaurantMode
    ? "The cheapest matching restaurant option is:"
    : "The cheapest matching option is:";
  const itemName = cheapest.dishName || cheapest.restaurantName || "Available option";
  const formattedPrice = Number(price.toFixed(2)).toString();
  const resultLine = `${itemName} — ${cheapest.restaurantName || "Restaurant"} — ${currency} ${formattedPrice}.`;
  const explanation = onlyResult
    ? "This is the only matching option currently available."
    : `This is the lowest-priced${qualifier ? ` ${qualifier}` : ""} result currently available.`;
  return `${heading}\n${resultLine}\n${explanation}`;
}

module.exports = {
  ASSISTANT_INTENT_KEYS,
  RESTAURANT_SEARCH_KEYS,
  normalizeAssistantQuery,
  isCheapestQuery,
  isCheapestFollowUpQuery,
  redactAssistantQuery,
  validateAssistantIntent,
  validateRestaurantSearchArguments,
  buildRestaurantSearchArguments,
  sortPriceResults,
  describeCheapestResults
};
