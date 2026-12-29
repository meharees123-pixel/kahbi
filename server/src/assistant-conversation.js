const crypto = require("crypto");
const { normalizeAssistantQuery, isCheapestFollowUpQuery } = require("./assistant-search");

function createConversationId() {
  return crypto.randomBytes(32).toString("hex");
}

function canAccessConversation(conversation, customerId) {
  const savedCustomerId = conversation?.customerId ? String(conversation.customerId) : null;
  const currentCustomerId = customerId ? String(customerId) : null;
  return savedCustomerId === currentCustomerId;
}

function idList(values = []) {
  return [...new Set((Array.isArray(values) ? values : []).map(String).filter(Boolean))];
}

function contextualRestaurantQuery(filters = {}) {
  const cuisines = Array.isArray(filters.cuisines) ? filters.cuisines.filter(Boolean) : [];
  const location = typeof filters.locationQuery === "string" ? filters.locationQuery.trim() : "";
  const details = [cuisines.join(" "), location].filter(Boolean).join(" ");
  return details ? `Restaurants ${details}` : "Popular restaurants";
}

function contextualMenuQuery(filters = {}, prefix = "") {
  const keywords = Array.isArray(filters.keywords) ? filters.keywords.filter(Boolean) : [];
  const cuisines = Array.isArray(filters.cuisines) ? filters.cuisines.filter(Boolean) : [];
  const location = typeof filters.locationQuery === "string" ? filters.locationQuery.trim() : "";
  return [prefix, ...keywords, ...cuisines, location].filter(Boolean).join(" ") || "Popular dishes";
}

function resolveConversationTurn(message, context = {}, explicitRestaurantId = null, assistantIntent = null) {
  const text = String(message || "").trim();
  const normalized = normalizeAssistantQuery(text);
  const lastResults = context.lastResults || {};
  const resultType = lastResults.type || "";
  const priorRestaurantContext = Array.isArray(context.contextHistory)
    ? [...context.contextHistory].reverse().find((entry) => entry?.lastResults?.type === "RESTAURANT")
    : null;
  const resultRestaurantIds = idList(lastResults.restaurantIds);
  const resultMenuItemIds = idList(lastResults.menuItemIds);
  const selectedRestaurantId = explicitRestaurantId || context.selectedRestaurantId || null;
  const asksAlternatives = /\b(other|more|different|another|alternative|alternatives)\b.*\b(restaurants?|options?)\b|\b(restaurants?|options?)\b.*\b(other|more|different|another|alternative|alternatives)\b/.test(normalized);
  const asksMore = /\b(show|find|give|see)?\s*(me\s*)?more\b|\btry again\b|\bsomething similar\b/.test(normalized);
  const asksBest = /\b(which|what|who)\b.{0,30}\b(best|top|highest|rated)\b|\b(best|top|highest rated)\b/.test(normalized);
  const asksCheapestResult = isCheapestFollowUpQuery(normalized) ||
    (assistantIntent?.uses_previous_results === true &&
      assistantIntent?.sort_by === "price_ascending" &&
      !assistantIntent.food_item && !assistantIntent.cuisine &&
      !assistantIntent.location && !assistantIntent.restaurant);
  const asksCheaper = /\b(cheaper|less expensive|lower price|lower cost|more affordable)\b/.test(normalized);
  const asksMenu = /\b(menu|their food|its food)\b/.test(normalized);
  const directMenuRequest = /^(show|view|open)( me)?( the)? menu$/.test(normalized);
  const asksOffers = /\b(offer|offers|promotion|promotions|deal|deals|discount|discounts)\b/.test(normalized);
  const refersToRestaurant = /\b(its|their|that|this|there|previous|selected)\b/.test(normalized);
  const startsNewRestaurantSearch = /\brestaurants?\b/.test(normalized) && !refersToRestaurant && !asksAlternatives;
  let query = text;
  let action = "SEARCH";
  let restaurantContextId = selectedRestaurantId;
  let restaurantIdsFilter = [];
  let menuItemIdsFilter = [];
  let excludedRestaurantIds = idList(context.excludedRestaurantIds);
  let excludedMenuItemIds = idList(context.excludedMenuItemIds);
  let clarification = "";
  let clearRestaurantSelection = false;

  if ((asksAlternatives || (asksMore && resultType === "RESTAURANT")) &&
      (resultType === "RESTAURANT" || /\brestaurants?\b/.test(normalized))) {
    const source = resultType === "RESTAURANT" ? context : priorRestaurantContext;
    const sourceResults = source?.lastResults || lastResults;
    const sourceRestaurantIds = idList(sourceResults.restaurantIds);
    action = "RESTAURANT_ALTERNATIVES";
    query = contextualRestaurantQuery(source?.filters || context.filters);
    excludedRestaurantIds = idList([
      ...excludedRestaurantIds,
      ...(source?.excludedRestaurantIds || []),
      ...sourceRestaurantIds
    ]);
    restaurantContextId = null;
  } else if (asksBest && resultType === "RESTAURANT") {
    action = "RESTAURANT_COMPARISON";
    query = "Show restaurants with highest ratings";
    restaurantIdsFilter = resultRestaurantIds;
    restaurantContextId = null;
  } else if (asksMenu && (refersToRestaurant || restaurantContextId || ["RESTAURANT", "PROMOTION"].includes(resultType) || directMenuRequest)) {
    const candidateRestaurantId = restaurantContextId ||
      (["RESTAURANT", "PROMOTION", "MENU_ITEM"].includes(resultType) && resultRestaurantIds.length === 1 ? resultRestaurantIds[0] : null);
    if (candidateRestaurantId) {
      action = "RESTAURANT_MENU";
      restaurantContextId = candidateRestaurantId;
      query = "Popular dishes";
    } else if (["RESTAURANT", "PROMOTION", "MENU_ITEM"].includes(resultType) && resultRestaurantIds.length > 1) {
      clarification = "Which restaurant would you like to see the menu for? Select one of the restaurants above.";
    } else if (directMenuRequest) {
      clarification = "Which restaurant would you like to see the menu for?";
    }

  } else if (asksOffers && (refersToRestaurant || restaurantContextId || resultRestaurantIds.length)) {
    action = "PROMOTION_DISCOVERY";
    restaurantContextId = restaurantContextId ||
      (resultRestaurantIds.length === 1 ? resultRestaurantIds[0] : null);
    restaurantIdsFilter = restaurantContextId ? [] : resultRestaurantIds;
    query = "Current offers";
  } else if (asksCheapestResult && resultType === "RESTAURANT" && /\brestaurants?\b/.test(normalized)) {
    action = "RESTAURANT_CHEAPEST_COMPARISON";
    query = contextualMenuQuery(context.filters, "cheapest");
    restaurantIdsFilter = resultRestaurantIds;
    restaurantContextId = null;
  } else if (asksCheapestResult && resultType === "MENU_ITEM") {
    action = "MENU_ITEM_COMPARISON";
    query = contextualMenuQuery(context.filters);
    restaurantIdsFilter = idList(lastResults.restaurantIds);
    menuItemIdsFilter = resultMenuItemIds;
    restaurantContextId = null;
  } else if (asksCheaper && resultType === "RESTAURANT") {
    action = "MENU_ITEM_SEARCH";
    query = contextualMenuQuery(context.filters, "cheap");
    restaurantIdsFilter = resultRestaurantIds;
    restaurantContextId = null;
  } else if (resultType === "MENU_ITEM" && /\b(compare|which.*cheaper|cheapest among|price difference)\b/.test(normalized)) {
    action = "MENU_ITEM_COMPARISON";
    query = contextualMenuQuery(context.filters);
    restaurantIdsFilter = idList(lastResults.restaurantIds);
    menuItemIdsFilter = resultMenuItemIds;
    restaurantContextId = null;
  } else if ((asksMore || asksCheaper) && resultType === "MENU_ITEM") {
    action = "MENU_ITEM_ALTERNATIVES";
    query = contextualMenuQuery(context.filters, asksCheaper ? "cheap" : "");
    excludedMenuItemIds = idList([...excludedMenuItemIds, ...resultMenuItemIds]);
    restaurantIdsFilter = idList(lastResults.restaurantIds);
    restaurantContextId = null;
  }

  if (startsNewRestaurantSearch && action === "SEARCH") {
    restaurantContextId = null;
    clearRestaurantSelection = true;
  }

  return {
    action,
    query,
    restaurantContextId,
    restaurantIdsFilter,
    menuItemIdsFilter,
    excludedRestaurantIds,
    excludedMenuItemIds,
    clearRestaurantSelection,
    clarification,
    contextualized: action !== "SEARCH" || Boolean(clarification)
  };
}

function requiresDeliveryLocation(query, intent = {}, searchIntent = {}) {
  const text = String(query || "").trim();
  const normalized = normalizeAssistantQuery(text);
  const generalFoodQuestion = /^(?:what|which|how|why|tell me|explain|describe|define|list the ingredients|how do you make|what are the ingredients|how many calories)/i.test(normalized);
  const recommendationRequest = /\b(?:show|find|search|recommend|suggest|looking for|want|need|order|buy|nearby|available|affordable|cheap|cheapest|offer|offers|deal|deals|delivery|should i eat)\b/i.test(normalized);
  const hasStructuredSearch = Boolean(
    intent.keywords?.length ||
    intent.cuisines?.length ||
    intent.mealTime ||
    intent.promotionSearch ||
    intent.valueMode ||
    intent.minPrice !== null ||
    intent.maxPrice !== null
  );
  if (generalFoodQuestion && !recommendationRequest) return false;
  return recommendationRequest || hasStructuredSearch ||
    ["RESTAURANT_SEARCH", "MENU_ITEM_SEARCH", "MEAL_SEARCH", "PROMOTION_SEARCH", "LOCATION_SEARCH", "CUISINE_SEARCH", "GENERAL_DISCOVERY"].includes(searchIntent.type);
}

function buildPendingLocationSearch(intent = {}, searchIntent = {}) {
  return {
    searchIntentType: searchIntent.type || "FUZZY_SEARCH",
    filters: {
      keywords: Array.isArray(intent.keywords) ? intent.keywords.slice(0, 12) : [],
      cuisines: Array.isArray(intent.cuisines) ? intent.cuisines.slice(0, 8) : [],
      minPrice: intent.minPrice ?? null,
      maxPrice: intent.maxPrice ?? null,
      dietaryTerms: Array.isArray(intent.dietaryTerms) ? intent.dietaryTerms.slice(0, 8) : [],
      mealTime: intent.mealTime || null,
      locationQuery: intent.locationQuery || null
    },
    pricePreference: intent.valueMode ? "AFFORDABLE" : null,
    sortBy: intent.valueMode ? "price_ascending" : null
  };
}

function conversationTtlDays(value = process.env.AI_CONVERSATION_TTL_DAYS) {
  const days = Number(value);
  return Number.isInteger(days) && days >= 1 && days <= 90 ? days : 30;
}

module.exports = {
  createConversationId,
  canAccessConversation,
  resolveConversationTurn,
  requiresDeliveryLocation,
  buildPendingLocationSearch,
  conversationTtlDays
};
