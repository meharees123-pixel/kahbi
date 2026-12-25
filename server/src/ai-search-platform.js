const crypto = require("crypto");
const { normalizeSearchQuery } = require("./ai-search-intelligence");

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeTerm(value) {
  return normalizeSearchQuery(value).slice(0, 120);
}

function buildAutocompleteEntries({ events = [], menuItems = [], restaurants = [], promotions = [] } = {}) {
  const entries = new Map();
  const add = (term, type, language, popularity = 1, catalogId = "") => {
    const normalizedTerm = normalizeTerm(term);
    if (!normalizedTerm || normalizedTerm.length < 2) return;
    const key = `${language}:${type}:${normalizedTerm}`;
    const current = entries.get(key);
    entries.set(key, {
      term: String(term).trim().slice(0, 120),
      normalizedTerm,
      type,
      language,
      popularity: (current?.popularity || 0) + popularity,
      catalogId
    });
  };
  for (const event of events) {
    const language = ["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"].includes(event.language) ? event.language : "en";
    for (const keyword of event.keywords || []) add(keyword, "FOOD", language, 2);
    for (const cuisine of event.cuisines || []) add(cuisine, "CUISINE", language, 2);
    for (const location of event.entities?.locations || []) add(location, "AREA", language, 2);
    if (event.queryKey) add(event.queryKey, "POPULAR_SEARCH", language, 3);
  }
  for (const item of menuItems) add(item.name, "FOOD", "en", 1, String(item._id || ""));
  for (const restaurant of restaurants) add(restaurant.name, "RESTAURANT", "en", 1, String(restaurant._id || ""));
  for (const promotion of promotions) add(promotion.title, "OFFER", "en", 1, String(promotion._id || ""));
  return [...entries.values()];
}

function buildDailyAnalytics(events = [], dateKey = "") {
  const terms = new Map();
  const cuisines = new Map();
  const areas = new Map();
  const intents = new Map();
  let noResults = 0;
  let searchCount = 0;
  let resultClicks = 0;
  let orders = 0;
  let latencyTotal = 0;
  let latencyCount = 0;
  for (const event of events) {
    searchCount += 1;
    if (event.qualitySignal === "NO_RESULTS") noResults += 1;
    if (event.clickedAt) resultClicks += 1;
    orders += Number(event.convertedOrderCount || 0);
    if (Number.isFinite(event.searchDurationMs)) {
      latencyTotal += event.searchDurationMs;
      latencyCount += 1;
    }
    const add = (map, value, increment = 1) => {
      const key = String(value || "").trim();
      if (key) map.set(key, (map.get(key) || 0) + increment);
    };
    for (const keyword of event.keywords || []) add(terms, keyword);
    for (const cuisine of event.cuisines || []) add(cuisines, cuisine);
    for (const area of event.entities?.locations || []) add(areas, area);
    add(intents, event.detectedIntent);
  }
  const sorted = (map) => [...map.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 20)
    .map(([term, searches]) => ({ term, searches }));
  return {
    dateKey,
    searchCount,
    noResultCount: noResults,
    resultClickCount: resultClicks,
    orderCount: orders,
    averageLatencyMs: latencyCount ? latencyTotal / latencyCount : null,
    topSearches: sorted(terms),
    topCuisines: sorted(cuisines),
    topAreas: sorted(areas),
    intentBreakdown: sorted(intents)
  };
}

function rankPersonalizedCandidates({
  menuItems = [],
  restaurants = [],
  orderMenuItemIds = [],
  orderRestaurantIds = [],
  favoriteRestaurantIds = [],
  recentSearchTerms = [],
  budget = null,
  location = "",
  timeOfDay = ""
} = {}) {
  const restaurantById = new Map(restaurants.map((restaurant) => [String(restaurant._id), restaurant]));
  const orderedItems = new Set(orderMenuItemIds.map(String));
  const orderedRestaurants = new Set(orderRestaurantIds.map(String));
  const favoriteRestaurants = new Set(favoriteRestaurantIds.map(String));
  const searchTerms = recentSearchTerms.map(normalizeTerm).filter(Boolean);
  const locationTerm = normalizeTerm(location);
  return menuItems
    .map((item) => {
      const restaurant = restaurantById.get(String(item.restaurantId));
      if (!restaurant) return null;
      let score = 10;
      if (orderedItems.has(String(item._id))) score += 100;
      if (orderedRestaurants.has(String(item.restaurantId))) score += 50;
      if (favoriteRestaurants.has(String(item.restaurantId))) score += 35;
      const itemText = normalizeTerm(`${item.name} ${item.category}`);
      if (searchTerms.some((term) => itemText.includes(term))) score += 25;
      if (locationTerm && normalizeTerm(restaurant.address).includes(locationTerm)) score += 20;
      if (timeOfDay === "morning" && /\b(breakfast|coffee|tea|juice)\b/.test(itemText)) score += 15;
      if (timeOfDay === "afternoon" && /\b(lunch|rice|combo|meal)\b/.test(itemText)) score += 15;
      if (timeOfDay === "evening" && /\b(dinner|grill|curry|biryani)\b/.test(itemText)) score += 15;
      if (timeOfDay === "late-night" && /\b(snack|sandwich|burger|fries)\b/.test(itemText)) score += 15;
      const price = Number(item.discountPrice ?? item.price);
      if (budget && Number.isFinite(price) && price <= budget) score += 15;
      return { item, restaurant, score };
    })
    .filter(Boolean)
    .sort((left, right) => right.score - left.score || String(left.item.name).localeCompare(String(right.item.name)));
}

function createAiSearchPlatform({
  models,
  embeddingSync,
  logger = console
}) {
  const {
    AiSearchEvent,
    AiSearchAutocomplete,
    AiSearchDailyAnalytics,
    AiSearchRecommendationProfile,
    AiSearchJobRun,
    AiSearchTrainingRecord,
    AuditLog,
    MenuItem,
    Restaurant,
    Promotion,
    Order,
    AnalyticsEvent
  } = models;

  async function getAutocomplete(query, { language = "en", limit = 8, actorId = null } = {}) {
    const normalizedTerm = normalizeTerm(query);
    const boundedLimit = Number.isInteger(limit) ? Math.max(1, Math.min(20, limit)) : 8;
    if (!normalizedTerm) return [];
    const [rows, recentEvents] = await Promise.all([
      AiSearchAutocomplete.find({
        normalizedTerm: { $regex: `^${escapeRegex(normalizedTerm)}` },
        language: { $in: [language, "en"] },
        active: true
      }).sort({ popularity: -1, lastUsedAt: -1 }).limit(boundedLimit).lean(),
      actorId ? AiSearchEvent.find({
        actorId,
        normalizedQuery: { $regex: `^${escapeRegex(normalizedTerm)}` }
      }).sort({ createdAt: -1 }).limit(5).select("language keywords cuisines entities queryKey").lean() : []
    ]);
    const recentRows = buildAutocompleteEntries({ events: recentEvents });
    if (rows.length + recentRows.length >= boundedLimit) return [...recentRows, ...rows].slice(0, boundedLimit);
    const escaped = escapeRegex(normalizedTerm);
    const [items, restaurants, promotions] = await Promise.all([
      MenuItem.find({ name: { $regex: escaped, $options: "i" }, active: true }).select("_id name category").limit(boundedLimit).lean(),
      Restaurant.find({ name: { $regex: escaped, $options: "i" }, status: "APPROVED" }).select("_id name").limit(boundedLimit).lean(),
      Promotion.find({ title: { $regex: escaped, $options: "i" }, active: true }).select("_id title").limit(boundedLimit).lean()
    ]);
    const catalogRows = buildAutocompleteEntries({ menuItems: items, restaurants, promotions })
      .slice(0, boundedLimit);
    const seen = new Set(rows.map((row) => `${row.type}:${row.normalizedTerm}`));
    return [
      ...recentRows,
      ...rows,
      ...catalogRows.filter((row) => !seen.has(`${row.type}:${row.normalizedTerm}`))
    ].slice(0, boundedLimit);
  }

  async function getPersonalizedRecommendations({
    actorId,
    language = "en",
    budget = null,
    location = "",
    timeOfDay = "",
    limit = 12
  } = {}) {
    const boundedLimit = Number.isInteger(limit) ? Math.max(1, Math.min(30, limit)) : 12;
    const [orders, searches, favorites] = await Promise.all([
      actorId ? Order.find({ customerId: actorId }).sort({ createdAt: -1 }).limit(5)
        .select("restaurantId items.menuItemId").lean() : [],
      actorId ? AiSearchEvent.find({ actorId }).sort({ createdAt: -1 }).limit(20)
        .select("keywords entities").lean() : [],
      actorId ? AnalyticsEvent.find({ userId: actorId, eventType: "restaurant_favorited" })
        .sort({ timestamp: -1 }).limit(20).select("metadata.restaurantId").lean() : []
    ]);
    const orderMenuItemIds = orders.flatMap((order) => (order.items || []).map((item) => item.menuItemId)).filter(Boolean);
    const orderRestaurantIds = orders.map((order) => order.restaurantId).filter(Boolean);
    const favoriteRestaurantIds = favorites.map((entry) => entry.metadata?.restaurantId).filter(Boolean);
    const recentSearchTerms = searches.flatMap((entry) => entry.keywords || []);
    const [menuItems, restaurants] = await Promise.all([
      MenuItem.find({ active: true, $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }] })
        .select("_id restaurantId name category price discountPrice").limit(300).lean(),
      Restaurant.find({ status: "APPROVED", availability: "OPEN" })
        .select("_id name address cuisine").limit(300).lean()
    ]);
    const ranked = rankPersonalizedCandidates({
      menuItems,
      restaurants,
      orderMenuItemIds,
      orderRestaurantIds,
      favoriteRestaurantIds,
      recentSearchTerms,
      budget,
      location,
      timeOfDay
    });
    const recommendations = ranked.slice(0, boundedLimit).map(({ item, restaurant, score }) => ({
      item: { _id: String(item._id), name: item.name, category: item.category, price: item.discountPrice ?? item.price },
      restaurant: { _id: String(restaurant._id), name: restaurant.name, cuisine: restaurant.cuisine || [] },
      score,
      language
    }));
    if (actorId) {
      await AiSearchRecommendationProfile.updateOne(
        { actorId },
        {
          $set: {
            preferredLanguage: language,
            preferredBudget: budget,
            preferredLocation: location,
            preferredTime: timeOfDay,
            orderMenuItemIds,
            orderRestaurantIds,
            favoriteRestaurantIds,
            recentSearchTerms,
            recommendations: recommendations.map((entry) => ({
              menuItemId: entry.item._id,
              restaurantId: entry.restaurant._id,
              score: entry.score
            }))
          }
        },
        { upsert: true }
      );
    }
    return recommendations;
  }

  async function getDashboard({ periodDays = 30 } = {}) {
    const boundedPeriod = Number.isInteger(periodDays) ? Math.max(7, Math.min(90, periodDays)) : 30;
    const now = new Date();
    const since = new Date(now.getTime() - boundedPeriod * 24 * 60 * 60 * 1000);
    const recentSince = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const baseMatch = { createdAt: { $gte: since } };
    const [
      searches,
      noResults,
      clicks,
      topFoods,
      topCuisines,
      topAreas,
      popularQueries,
      noResultQueries,
      intentBreakdown,
      topRestaurants,
      topDishes,
      trendingCuisines,
      trendingAreas,
      quality,
      dailyRows,
      autocompleteUsage
    ] = await Promise.all([
      AiSearchEvent.countDocuments(baseMatch),
      AiSearchEvent.countDocuments({ ...baseMatch, qualitySignal: "NO_RESULTS" }),
      AiSearchEvent.countDocuments({ ...baseMatch, clickedAt: { $ne: null } }),
      AiSearchEvent.aggregate([{ $match: baseMatch }, { $unwind: "$keywords" }, { $group: { _id: "$keywords", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: baseMatch }, { $unwind: "$cuisines" }, { $group: { _id: "$cuisines", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: baseMatch }, { $unwind: "$entities.locations" }, { $group: { _id: "$entities.locations", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: { ...baseMatch, queryKey: { $ne: "" } } }, { $group: { _id: "$queryKey", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: { ...baseMatch, qualitySignal: "NO_RESULTS", queryKey: { $ne: "" } } }, { $group: { _id: "$queryKey", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: baseMatch }, { $group: { _id: "$detectedIntent", searches: { $sum: 1 }, averageConfidence: { $avg: "$detectedIntentConfidence" } } }, { $sort: { searches: -1, _id: 1 } }]),
      AiSearchEvent.aggregate([{ $match: baseMatch }, { $unwind: "$restaurantIds" }, { $group: { _id: "$restaurantIds", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: baseMatch }, { $unwind: "$menuItemIds" }, { $group: { _id: "$menuItemIds", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: { ...baseMatch, createdAt: { $gte: recentSince } } }, { $unwind: "$cuisines" }, { $group: { _id: "$cuisines", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: { ...baseMatch, createdAt: { $gte: recentSince } } }, { $unwind: "$entities.locations" }, { $group: { _id: "$entities.locations", searches: { $sum: 1 } } }, { $sort: { searches: -1, _id: 1 } }, { $limit: 10 }]),
      AiSearchEvent.aggregate([{ $match: baseMatch }, { $group: { _id: null, averageLatencyMs: { $avg: "$searchDurationMs" }, averageResultCount: { $avg: "$itemCount" } } }]),
      AiSearchDailyAnalytics.find({ dateKey: { $gte: since.toISOString().slice(0, 10) } }).sort({ dateKey: 1 }).lean(),
      AiSearchAutocomplete.aggregate([{ $match: { active: true } }, { $group: { _id: null, usage: { $sum: "$popularity" } } }])
    ]);
    const [restaurants, dishes] = await Promise.all([
      Restaurant.find({ _id: { $in: topRestaurants.map((entry) => entry._id) } }).select("_id name").lean(),
      MenuItem.find({ _id: { $in: topDishes.map((entry) => entry._id) } }).select("_id name").lean()
    ]);
    const restaurantNames = new Map(restaurants.map((entry) => [String(entry._id), entry.name]));
    const dishNames = new Map(dishes.map((entry) => [String(entry._id), entry.name]));
    const mapTerms = (rows) => rows.map((entry) => ({ term: entry._id || "Unspecified", searches: entry.searches }));
    const dailySearchVolume = dailyRows.map((row) => ({ date: row.dateKey, searches: row.searchCount }));
    const weeklySearchVolume = dailyRows.slice(-7).reduce((sum, row) => sum + row.searchCount, 0);
    const monthlySearchVolume = dailyRows.reduce((sum, row) => sum + row.searchCount, 0);
    return {
      periodDays: boundedPeriod,
      summary: {
        searches,
        noResultSearches: noResults,
        searchSuccessRate: searches ? (searches - noResults) / searches : null,
        resultClicks: clicks,
        recommendationClickRate: searches ? clicks / searches : null,
        autocompleteUsage: autocompleteUsage[0]?.usage || 0,
        averageLatencyMs: quality[0]?.averageLatencyMs ?? null,
        averageResultCount: quality[0]?.averageResultCount ?? null,
        dailySearchVolume,
        weeklySearchVolume,
        monthlySearchVolume
      },
      topFoods: mapTerms(topFoods),
      topCuisines: mapTerms(topCuisines),
      topAreas: mapTerms(topAreas),
      popularQueries: mapTerms(popularQueries),
      noResultQueries: mapTerms(noResultQueries),
      trendingCuisines: mapTerms(trendingCuisines),
      trendingAreas: mapTerms(trendingAreas),
      topRestaurants: topRestaurants.map((entry) => ({
        term: restaurantNames.get(String(entry._id)) || "Restaurant",
        searches: entry.searches
      })),
      topDishes: topDishes.map((entry) => ({
        term: dishNames.get(String(entry._id)) || "Dish",
        searches: entry.searches
      })),
      intentBreakdown: intentBreakdown.map((entry) => ({
        intent: entry._id || "UNKNOWN",
        searches: entry.searches,
        averageConfidence: entry.averageConfidence ?? null
      }))
    };
  }

  async function runDailyPipeline({ now = new Date(), embeddingSyncImpl = embeddingSync } = {}) {
    const qatarNow = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    qatarNow.setUTCHours(0, 0, 0, 0);
    qatarNow.setUTCDate(qatarNow.getUTCDate() - 1);
    const dateKey = qatarNow.toISOString().slice(0, 10);
    const jobKey = `ai-search-daily:${dateKey}`;
    try {
      await AiSearchJobRun.create({ jobKey, jobName: "AI_SEARCH_DAILY_PIPELINE", status: "RUNNING" });
    } catch (error) {
      if (error?.code === 11000) return { skipped: true, reason: "ALREADY_RUN", dateKey };
      throw error;
    }
    try {
      const start = new Date(qatarNow.getTime() - 3 * 60 * 60 * 1000);
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
      const events = await AiSearchEvent.find({ createdAt: { $gte: start, $lt: end } }).lean();
      const analytics = buildDailyAnalytics(events, dateKey);
      await AiSearchDailyAnalytics.updateOne(
        { dateKey },
        { $set: analytics },
        { upsert: true }
      );
      const noResultRecords = events.filter((event) => event.qualitySignal === "NO_RESULTS").map((event) => {
        const query = event.originalQuery || event.normalizedQuery || "";
        const normalizedQuery = normalizeSearchQuery(query);
        const recordHash = crypto.createHash("sha256")
          .update(`live\0${event.language}\0${normalizedQuery}\0${event.detectedIntent}`)
          .digest("hex");
        return {
          recordHash,
          datasetVersion: "live",
          query: query.slice(0, 500),
          normalizedQuery: normalizedQuery.slice(0, 500),
          intent: event.detectedIntent,
          confidence: event.detectedIntentConfidence,
          language: event.language,
          source: "LIVE_NO_RESULT",
          queryStyle: event.source,
          reviewStatus: "NEEDS_REVIEW",
          entities: event.entities || {}
        };
      });
      if (noResultRecords.length) {
        await AiSearchTrainingRecord.bulkWrite(noResultRecords.map((record) => ({
          updateOne: {
            filter: { recordHash: record.recordHash },
            update: { $setOnInsert: record },
            upsert: true
          }
        })), { ordered: false });
      }
      const autocompleteEntries = buildAutocompleteEntries({ events });
      if (autocompleteEntries.length) {
        await AiSearchAutocomplete.bulkWrite(autocompleteEntries.map((entry) => ({
          updateOne: {
            filter: { language: entry.language, type: entry.type, normalizedTerm: entry.normalizedTerm },
            update: {
              $set: { term: entry.term, active: true, lastUsedAt: end },
              $inc: { popularity: entry.popularity }
            },
            upsert: true
          }
        })), { ordered: false });
      }
      let embeddingResult = null;
      if (embeddingSyncImpl) embeddingResult = await embeddingSyncImpl();
      await AiSearchJobRun.updateOne(
        { jobKey },
        { $set: { status: "SUCCEEDED", completedAt: new Date(), metrics: { ...analytics, embeddings: embeddingResult } } }
      );
      await AuditLog.create({
        action: "AI_SEARCH_DAILY_PIPELINE_SUCCEEDED",
        actionType: "AI_SEARCH_DAILY_PIPELINE_SUCCEEDED",
        module: "ai-search",
        entity: "AiSearchJobRun",
        entityId: jobKey,
        description: "AI search daily pipeline completed.",
        details: { dateKey, searchCount: analytics.searchCount, noResultCount: analytics.noResultCount },
        status: "SUCCESS"
      });
      return { dateKey, analytics, embeddingResult };
    } catch (error) {
      await AiSearchJobRun.updateOne(
        { jobKey },
        { $set: { status: "FAILED", completedAt: new Date(), error: error.message?.slice(0, 1000) } }
      );
      try {
        await AuditLog.create({
          action: "AI_SEARCH_DAILY_PIPELINE_FAILED",
          actionType: "AI_SEARCH_DAILY_PIPELINE_FAILED",
          module: "ai-search",
          entity: "AiSearchJobRun",
          entityId: jobKey,
          description: "AI search daily pipeline failed.",
          details: { dateKey, error: error.message?.slice(0, 1000) },
          status: "FAILED",
          severity: "WARNING"
        });
      } catch (auditError) {
        logger.error("AI search pipeline audit logging failed.", { dateKey, error: auditError.message });
      }
      logger.error("AI search daily pipeline failed.", { dateKey, error: error.message });
      throw error;
    }
  }

  return { getAutocomplete, getPersonalizedRecommendations, getDashboard, runDailyPipeline, buildDailyAnalytics };
}

module.exports = {
  buildAutocompleteEntries,
  buildDailyAnalytics,
  rankPersonalizedCandidates,
  createAiSearchPlatform
};
