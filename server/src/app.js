const path = require("path");
const dotenv = require("dotenv");
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const crypto = require("crypto");
const multer = require("multer");
const {
  User, Restaurant, MenuItem, CustomerCart, Order, Promotion, Rating, Feedback, AuditLog, MessageLog, BillingTransaction,
  Advertisement, AdvertisementEvent, Banner, PhoneAuthChallenge, RestaurantRegistration, PlatformSetting, AiUsageLog, AiSearchEvent,
  AiFoodSearchEmbedding, AiConversation, MarketplaceLead, PrivacyRequest, AnalyticsEvent, PromotionEvent,
  AiSearchTrainingRecord, AiSearchDailyAnalytics, AiSearchAutocomplete,
  AiSearchRecommendationProfile, AiSearchJobRun, AiSearchContent
} = require("./models");
const {
  normalizeAnalyticsConfig,
  normalizeAnalyticsEvent,
  hashAnalyticsUserId,
  classifyDevice
} = require("./analytics");
const { buildSearchTelemetry, detectLanguage } = require("./ai-search-intelligence");
const { createEmbeddingService } = require("./food-search-embeddings");
const { syncCatalogEmbeddings } = require("./index-food-search-embeddings");
const { createAiSearchPlatform } = require("./ai-search-platform");
const { canTransition, haversineKm, isValidCoordinate, isValidServiceRadius, isWithinServiceArea } = require("./rules");
const { validateImageDataUrl } = require("./images");
const foodSearchEmbeddingService = createEmbeddingService({ embeddingModel: AiFoodSearchEmbedding });
const aiSearchPlatform = createAiSearchPlatform({
  models: {
    AiSearchEvent,
    AiSearchTrainingRecord,
    AiSearchDailyAnalytics,
    AiSearchAutocomplete,
    AiSearchRecommendationProfile,
    AiSearchJobRun,
    AuditLog,
    MenuItem,
    Restaurant,
    Promotion,
    Order,
    AnalyticsEvent
  },
  embeddingSync: () => process.env.OPENAI_API_KEY
    ? syncCatalogEmbeddings({ connect: false, disconnect: false })
    : null,
  logger: console
});
function foodSearchVectorMinimumScore() {
  const score = Number(process.env.AI_FOOD_VECTOR_MIN_SCORE || 0.55);
  if (!Number.isFinite(score) || score < 0 || score > 1) {
    throw new RangeError("AI_FOOD_VECTOR_MIN_SCORE must be a number from 0 to 1.");
  }
  return score;
}
const { validateFeedbackSubmission, buildFeedbackSummary, attachFeedbackToOrders } = require("./feedback");
const { buildRestaurantRatingSummary } = require("./ratings");
const {
  readCustomerTerms,
  updateCustomerTerms,
  customerNeedsTermsAcceptance,
  validateOrderTermsAcknowledgement
} = require("./customer-terms");
const { writeAudit, changeOrderStatus, restaurantAcceptanceSlaMs } = require("./services");
const { deviceType, createHistoryMiddleware } = require("./history-logging");
const { registerAdminHistory } = require("./admin-history");
const { emailNotifications } = require("./email-notifications");
const { currentRequestContext, runWithRequestContext } = require("./request-context");
const { PAYMENT_METHODS, validatePartnerRegistration } = require("./partner-registration");
const {
  MENU_HEADERS, parseMenuFile, parseImageArchive, validateMenuRows,
  validateAvailabilityWindows, isMenuItemWithinAvailability, rowsToCsv
} = require("./bulk-menu");
const {
  normalizeWhatsappPhone,
  customerPhoneQuery
} = require("./whatsapp");
const { createWhatsAppOtpService } = require("./whatsapp-otp");
const {
  verifyWebhookSignature,
  webhookVerification,
  processWebhookPayload
} = require("./whatsapp-webhooks");
const { recoveryOtpTtlMs, validNewPassword, restaurantRecoveryStatus } = require("./restaurant-recovery");
const { verifyFirebasePhoneToken } = require("./firebase-auth");
const { registerAdminOperations } = require("./admin-operations");
const {
  SUPPORTED_LANGUAGES,
  UI_TEXTS,
  createGoogleTranslationService,
  createSearchTranslationService
} = require("./translation-service");
const {
  customerAuthMethodAllowed,
  createCustomerPhoneBypassService,
  customerOtpConfiguration
} = require("./customer-auth");
const { createMenuExtractor } = require("./menu-extractor");
const { createAiService, AiServiceError } = require("./ai-service");
const { createRestaurantSearchTool } = require("./restaurant-search-tool");
const { createMarketplaceSupport, normalizeChatMessages, validateMarketplaceLead } = require("./marketplace-support");
const { validatePrivacyRequest } = require("./privacy-request");
const {
  normalizeAssistantQuery,
  isCheapestQuery,
  validateAssistantIntent,
  validateRestaurantSearchArguments,
  buildRestaurantSearchArguments,
  sortPriceResults,
  describeCheapestResults,
  redactAssistantQuery
} = require("./assistant-search");
const {
  createConversationId,
  canAccessConversation,
  resolveConversationTurn,
  requiresDeliveryLocation,
  buildPendingLocationSearch,
  conversationTtlDays
} = require("./assistant-conversation");
const {
  MEAL_TYPES,
  DIETARY_TERMS,
  parseRuleBasedIntent,
  classifySearchIntent,
  searchIntentAllowsMenuResults,
  shouldUseFoodIntentAi,
  extractRestaurantSearchTerm,
  rankRestaurantMatches,
  resolveRestaurantEntity,
  confidenceBand,
  mergeSearchIntent,
  buildMongoTextSearch,
  findMenuCandidatesWithFallback,
  normalizeFoodText,
  relevanceScore,
  foodDiscoverySuggestions,
  buildSearchLimitations
} = require("./food-search");
const {
  normalizeFoodPreferences,
  serializeCustomerProfile,
  isPreviousOrderQuery,
  findPreviousOrder,
  buildReorderPreview
} = require("./customer-experience");
const {
  normalizeSchedulingSettings,
  validateScheduleSlot,
  validateScheduleDelivery,
  validateScheduledMenu,
  reserveScheduledCapacity,
  scheduledCapacityAvailable,
  releaseScheduledCapacity,
  scheduleIdempotencyKey
} = require("./scheduled-order");
const { normalizeBannerPayload } = require("./banner-validation");
const { publishOrderStatusEvent, subscribeToOrderStatus } = require("./order-status-events");
const {
  createRestaurantOrderOutboxEntry,
  createScheduleOutboxEntry,
  notificationService
} = require("./notifications");
const {
  createWhatsAppOrderOutboxEntries,
  createWhatsAppNotificationService
} = require("./whatsapp-notifications");
const { aggregateOrderReport, buildOrderReportOptions, OrderReportValidationError } = require("./order-reporting");
const { validatePromotionInput, isPromotionActive, calculatePromotionDiscount } = require("./promotion-engine");
const {
  whatsappConfiguration,
  whatsappOtpEnabled,
  whatsappProviderMode,
  whatsappNotificationsEnabled,
  requireWhatsAppEnabled,
  getPhoneNumberSetup,
  registerPhoneNumber,
  buildTestMessagePayload,
  sendTestMessage
} = require("./whatsapp-cloud");

const app = express();
const whatsappNotificationService = createWhatsAppNotificationService({
  OrderModel: Order,
  MessageLogModel: MessageLog,
  RestaurantModel: Restaurant,
  UserModel: User,
  logger: console
});
const whatsappOtpService = createWhatsAppOtpService({
  PhoneAuthChallengeModel: PhoneAuthChallenge,
  UserModel: User,
  issueToken,
  writeAudit,
  logger: console
});
app.use((_req, res, next) => {
  res.locals.requestId = crypto.randomUUID();
  res.setHeader("X-Request-ID", res.locals.requestId);
  next();
});
app.use((req, res, next) => {
  runWithRequestContext({
    ipAddress: req.ip || req.socket.remoteAddress || "",
    requestId: res.locals.requestId,
    requestMethod: req.method,
    requestUrl: req.originalUrl,
    userAgent: req.get("user-agent") || "",
    deviceType: deviceType(req.get("user-agent") || "")
  }, next);
});
const searchRestaurantsTool = createRestaurantSearchTool({
  RestaurantModel: Restaurant,
  MenuItemModel: MenuItem
});
const secret = process.env.JWT_SECRET;
const TEMPORARY_OTP_BYPASS_CODE = "143286";
const currency = process.env.CURRENCY || "QAR";
const apiOrigin = process.env.CLIENT_ORIGIN || "http://localhost:4200";
const partnerTermsVersion = "2026-10-v1";
const MAX_BANNERS = 20;
const restaurantRoles = ["RESTAURANT_OWNER", "RESTAURANT_MANAGER", "RESTAURANT_STAFF"];
const searchQualityV2Enabled = process.env.KABHI_SEARCH_QUALITY_V2 === "true";
const searchOrderAttributionEnabled = process.env.KABHI_SEARCH_ORDER_ATTRIBUTION === "true";
const adminNotificationEmail = () => process.env.ADMIN_NOTIFICATION_EMAIL || "kabhioffical92@gmail.com";

const RESTAURANT_FIELD_LABELS = {
  name: "Restaurant name",
  hotelName: "Hotel name",
  searchAliases: "Search aliases",
  searchKeywords: "Search keywords",
  cuisine: "Cuisine",
  description: "Description",
  address: "Address",
  latitude: "Latitude",
  longitude: "Longitude",
  serviceRadiusKm: "Delivery radius (km)",
  phone: "Phone number",
  whatsapp: "WhatsApp number",
  email: "Email address",
  preparationMinutes: "Preparation time (mins)",
  minOrder: "Minimum order (QAR)",
  maxOrder: "Maximum order (QAR)",
  category: "Category",
  paymentMethods: "Payment methods",
  availability: "Availability",
  availabilityWindows: "Availability windows",
  status: "Status",
  imageData: "Restaurant image"
};

const MENU_FIELD_LABELS = {
  name: "Item name",
  category: "Category",
  subcategory: "Subcategory",
  tags: "Food tags",
  ingredients: "Ingredients",
  description: "Description",
  price: "Price (QAR)",
  availability: "Availability",
  imageData: "Menu item photo",
  approvalStatus: "Approval status",
  active: "Active status",
  customizationOptions: "Customization options"
};

function validateMenuSearchMetadata(body) {
  const updates = {};
  if (Object.hasOwn(body, "subcategory")) {
    if (typeof body.subcategory !== "string" || body.subcategory.trim().length > 100) {
      return { error: "Subcategory must be 100 characters or fewer." };
    }
    updates.subcategory = body.subcategory.trim();
  }
  for (const [field, maxItems, maxLength] of [["tags", 20, 60], ["ingredients", 50, 100]]) {
    if (!Object.hasOwn(body, field)) continue;
    const values = Array.isArray(body[field])
      ? body[field]
      : typeof body[field] === "string"
        ? body[field].split(",")
        : null;
    if (!values || values.length > maxItems ||
        values.some((value) => typeof value !== "string" || value.trim().length > maxLength)) {
      return { error: `${field === "tags" ? "Food tags" : "Ingredients"} must contain up to ${maxItems} text values of ${maxLength} characters or fewer.` };
    }
    updates[field] = [...new Set(values.map((value) => value.trim()).filter(Boolean))];
  }
  return { updates };
}

app.use(helmet());
app.use(cors({ exposedHeaders: ["X-Request-ID"] }));
app.use(createHistoryMiddleware({
  ErrorLog: require("./models").ErrorLog,
  SecurityLog: require("./models").SecurityLog,
  UserActivity: require("./models").UserActivity,
  AIChatHistory: require("./models").AIChatHistory
}));
app.use(express.json({
  limit: "4mb",
  verify: (req, _res, buffer) => {
    req.rawBody = buffer;
  }
}));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false }));
const customerPhoneAuthRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const customerWhatsAppOtpRequestRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const customerWhatsAppOtpVerifyRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const restaurantRecoveryRequestRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const restaurantRecoveryVerifyRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const partnerRegistrationRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const orderQuoteRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
const menuImportRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false });
const menuFileUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
const menuExtractionUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
const menuImageArchiveUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
const whatsappSetupRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const whatsappTestMessageRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const whatsappRegistrationRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 3, standardHeaders: true, legacyHeaders: false });
const aiAssistantRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const aiSearchSuggestionRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false });
const aiContentRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false });
const marketplaceChatRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const marketplaceLeadRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const privacyRequestRateLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const analyticsEventRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false });
const translationRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const googleTranslationService = createGoogleTranslationService();
const searchTranslationService = createSearchTranslationService();
const extractMenu = createMenuExtractor();
const aiService = createAiService();
const marketplaceSupport = createMarketplaceSupport();
const loginCustomerWithPhoneOnly = createCustomerPhoneBypassService({
  UserModel: User,
  issueToken,
  writeAudit
});

async function currentCustomerTerms() {
  const setting = await PlatformSetting.findOne({ key: "customerTerms" }).select("value").lean();
  return readCustomerTerms(setting?.value || "");
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

async function runTrackedAiTask(req, feature, task, input, options = {}) {
  const startedAt = Date.now();
  const actor = req.user || null;
  const baseLog = {
    actorId: actor?._id || null,
    actorRole: actor?.role || "GUEST",
    restaurantId: actor?.restaurantId || null,
    feature,
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini"
  };
  try {
    const result = await aiService.runTask(task, input, options);
    await AiUsageLog.create({
      ...baseLog,
      model: result.model,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      estimatedCostUsd: result.usage.estimatedCostUsd,
      durationMs: result.durationMs,
      status: "SUCCEEDED"
    });
    req.aiTokensUsed = (req.aiTokensUsed || 0) +
      Math.max(0, Number(result.usage.inputTokens) || 0) +
      Math.max(0, Number(result.usage.outputTokens) || 0);
    return result;
  } catch (error) {
    if (!(error instanceof AiServiceError)) throw error;
    await AiUsageLog.create({
      ...baseLog,
      durationMs: Math.max(0, Date.now() - startedAt),
      status: "FAILED",
      errorCode: error.code
    });
    throw error;
  }
}

async function persistAiConversation({
  conversationId,
  customerId,
  context,
  latestNormalizedQuery,
  openAiResponseId
}) {
  const expiresAt = new Date(Date.now() + conversationTtlDays() * 24 * 60 * 60 * 1000);
  const updates = { customerId: customerId || null, context, expiresAt };
  if (typeof latestNormalizedQuery === "string") updates.latestNormalizedQuery = latestNormalizedQuery.slice(0, 500);
  if (typeof openAiResponseId === "string" && openAiResponseId) updates.openAiResponseId = openAiResponseId;
  await AiConversation.updateOne(
    { conversationId },
    { $set: updates },
    { upsert: true }
  );
}

function buildAiConversationContext({
  previousContext,
  turn,
  searchIntent,
  intent,
  restaurantListingIntent,
  restaurants,
  recommendations,
  promotions
}) {
  const previous = previousContext || {};
  const resultType = restaurantListingIntent
    ? "RESTAURANT"
    : intent.promotionSearch && !recommendations.length
      ? "PROMOTION"
      : recommendations.length
        ? "MENU_ITEM"
        : promotions.length
          ? "PROMOTION"
          : "";
  const restaurantIds = restaurants.slice(0, 50).map((restaurant) => restaurant._id);
  const menuItemIds = recommendations.slice(0, 50).map(({ item }) => item._id);
  const promotionIds = promotions.slice(0, 50).map((promotion) => promotion._id);
  const results = recommendations.length
    ? recommendations.slice(0, 50).map(({ item, restaurant }) => ({
      menuItemId: String(item._id),
      dishName: item.name || "",
      restaurantId: String(restaurant._id),
      restaurantName: restaurant.name || "",
      cuisine: Array.isArray(restaurant.cuisine) ? restaurant.cuisine.slice(0, 8) : [],
      category: item.category || "",
      price: Number.isFinite(Number(item.price)) ? Number(item.price) : null,
      currency: item.currency || "QAR",
      location: restaurant.address || ""
    }))
    : restaurants.slice(0, 50).map((restaurant) => ({
      menuItemId: "",
      dishName: "",
      restaurantId: String(restaurant._id),
      restaurantName: restaurant.name || "",
      cuisine: Array.isArray(restaurant.cuisine) ? restaurant.cuisine.slice(0, 8) : [],
      category: restaurant.category || "",
      price: null,
      currency: "QAR",
      location: restaurant.address || ""
    }));
  const excludedRestaurantIds = turn.action === "RESTAURANT_ALTERNATIVES"
    ? [...new Set([...(turn.excludedRestaurantIds || []), ...restaurantIds].map(String))].slice(0, 100)
    : [];
  const excludedMenuItemIds = turn.action === "MENU_ITEM_ALTERNATIVES"
    ? [...new Set([...(turn.excludedMenuItemIds || []), ...menuItemIds].map(String))].slice(0, 100)
    : [];
  const contextHistory = [
    ...(Array.isArray(previous.contextHistory) ? previous.contextHistory : []),
    ...(previous.lastResults?.type
      ? [{
        currentIntent: previous.currentIntent || "",
        filters: previous.filters || {},
        lastResults: previous.lastResults,
        excludedRestaurantIds: previous.excludedRestaurantIds || []
      }]
      : [])
  ].slice(-5);
  return {
    currentIntent: searchIntent.type,
    previousIntent: previous.currentIntent || "",
    filters: {
      keywords: intent.keywords.slice(0, 12),
      cuisines: intent.cuisines.slice(0, 8),
      minPrice: intent.minPrice,
      maxPrice: intent.maxPrice,
      dietaryTerms: intent.dietaryTerms.slice(0, 8),
      mealTime: intent.mealTime,
      locationQuery: intent.locationQuery || ""
    },
    lastResults: { type: resultType, restaurantIds, menuItemIds, promotionIds, results },
    excludedRestaurantIds,
    excludedMenuItemIds,
    contextHistory,
    selectedRestaurantId: turn.clearRestaurantSelection
      ? null
      : turn.restaurantContextId || previous.selectedRestaurantId || null,
    selectedMenuItemId: previous.selectedMenuItemId || null,
    pendingLocationSearch: null
  };
}

async function loadPreviousPriceResults({ context, action, latitude, longitude }) {
  const lastResults = context?.lastResults || {};
  const storedResults = Array.isArray(lastResults.results) ? lastResults.results : [];
  const menuItemIds = [...new Set([
    ...(lastResults.menuItemIds || []).map(String),
    ...storedResults.map((result) => result.menuItemId).filter(Boolean)
  ])].filter(mongoose.isValidObjectId);
  const restaurantIds = [...new Set([
    ...(lastResults.restaurantIds || []).map(String),
    ...storedResults.map((result) => result.restaurantId).filter(Boolean)
  ])].filter(mongoose.isValidObjectId);
  if (!menuItemIds.length && !restaurantIds.length) return [];

  const filterDeliveryCoverage = (restaurant) => latitude === null ||
    (restaurant.latitude != null && restaurant.longitude != null &&
      isValidServiceRadius(restaurant.serviceRadiusKm) &&
      isWithinServiceArea(latitude, longitude, restaurant.latitude, restaurant.longitude, restaurant.serviceRadiusKm));
  const restaurants = restaurantIds.length
    ? await Restaurant.find({
      _id: { $in: restaurantIds },
      status: "APPROVED",
      availability: "OPEN"
    })
      .select("name cuisine address category status availability latitude longitude serviceRadiusKm preparationMinutes ratingAverage ratingCount")
      .lean()
    : [];
  const eligibleRestaurants = restaurants.filter(filterDeliveryCoverage);
  const eligibleRestaurantIds = eligibleRestaurants.map((restaurant) => restaurant._id);
  const query = {
    active: true,
    availability: "AVAILABLE",
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  };
  if (action === "RESTAURANT_CHEAPEST_COMPARISON") {
    query.restaurantId = { $in: eligibleRestaurantIds };
  } else {
    query._id = { $in: menuItemIds };
    if (eligibleRestaurantIds.length) query.restaurantId = { $in: eligibleRestaurantIds };
  }
  const items = (await MenuItem.find(query)
    .select("restaurantId name category description price discountPrice currency imageUrl availabilityWindows availabilityStart availabilityEnd")
    .limit(2000)
    .lean())
    .filter(isMenuItemWithinAvailability);
  const restaurantById = new Map(eligibleRestaurants.map((restaurant) => [String(restaurant._id), restaurant]));
  const snapshotsByMenuId = new Map(storedResults
    .filter((result) => result.menuItemId)
    .map((result) => [String(result.menuItemId), result]));
  const candidates = items.map((item) => {
    const restaurant = restaurantById.get(String(item.restaurantId));
    const snapshot = snapshotsByMenuId.get(String(item._id));
    if (!restaurant) return null;
    return {
      item,
      restaurant,
      record: {
        menuItemId: String(item._id),
        dishName: item.name || snapshot?.dishName || "",
        restaurantId: String(restaurant._id),
        restaurantName: restaurant.name || snapshot?.restaurantName || "",
        cuisine: restaurant.cuisine || snapshot?.cuisine || [],
        category: item.category || snapshot?.category || "",
        price: item.discountPrice !== null && item.discountPrice !== undefined ? item.discountPrice : item.price,
        currency: item.currency || snapshot?.currency || "QAR",
        location: restaurant.address || snapshot?.location || ""
      }
    };
  }).filter(Boolean);

  if (action !== "RESTAURANT_CHEAPEST_COMPARISON") {
    return sortPriceResults(candidates, "price_ascending")
      .map((record) => candidates.find((candidate) => candidate.record === record))
      .filter(Boolean);
  }
  const cheapestByRestaurant = new Map();
  for (const candidate of candidates) {
    const key = candidate.record.restaurantId;
    const current = cheapestByRestaurant.get(key);
    if (!current || Number(candidate.record.price) < Number(current.record.price)) {
      cheapestByRestaurant.set(key, candidate);
    }
  }
  return sortPriceResults([...cheapestByRestaurant.values()].map(({ record }) => record))
    .map((record) => [...cheapestByRestaurant.values()].find((candidate) => candidate.record === record))
    .filter(Boolean);
}

function addAiUsage(total, result) {
  total.inputTokens += result.usage.inputTokens || 0;
  total.outputTokens += result.usage.outputTokens || 0;
  if (total.estimatedCostUsd !== null) {
    total.estimatedCostUsd = result.usage.estimatedCostUsd === null
      ? null
      : total.estimatedCostUsd + result.usage.estimatedCostUsd;
  }
}

function logFoodAssistantSearch({
  originalQuery,
  normalizedQuery,
  assistantIntent,
  usedPreviousResults,
  filters,
  selectedResult
}) {
  const safeText = (value) => value ? redactAssistantQuery(value) : null;
  console.info("food_assistant_search", JSON.stringify({
    originalText: redactAssistantQuery(originalQuery),
    normalizedText: redactAssistantQuery(normalizedQuery),
    extractedIntent: assistantIntent ? {
      ...assistantIntent,
      food_item: safeText(assistantIntent.food_item),
      cuisine: safeText(assistantIntent.cuisine),
      location: safeText(assistantIntent.location),
      restaurant: safeText(assistantIntent.restaurant)
    } : null,
    previousStateUsed: usedPreviousResults,
    filters: {
      foodItem: safeText(filters.foodItem),
      cuisine: safeText(filters.cuisine),
      location: safeText(filters.location),
      restaurant: safeText(filters.restaurant),
      sortBy: filters.sortBy || null,
      openNow: filters.openNow === true,
      currency: "QAR"
    },
    selectedResult: selectedResult ? {
      dishName: safeText(selectedResult.dishName),
      restaurantName: safeText(selectedResult.restaurantName),
      price: selectedResult.price,
      currency: selectedResult.currency || "QAR"
    } : null
  }));
}

async function recordMenuExtractionUsage(req, restaurantId, usage) {
  const inputRate = process.env.OPENAI_INPUT_COST_PER_MILLION_USD?.trim()
    ? Number(process.env.OPENAI_INPUT_COST_PER_MILLION_USD)
    : null;
  const outputRate = process.env.OPENAI_OUTPUT_COST_PER_MILLION_USD?.trim()
    ? Number(process.env.OPENAI_OUTPUT_COST_PER_MILLION_USD)
    : null;
  const hasRates = inputRate !== null && outputRate !== null &&
    Number.isFinite(inputRate) && inputRate >= 0 &&
    Number.isFinite(outputRate) && outputRate >= 0;
  const estimatedCostUsd = hasRates && usage.inputTokens !== null && usage.outputTokens !== null
    ? (usage.inputTokens * inputRate + usage.outputTokens * outputRate) / 1_000_000
    : null;
  await AiUsageLog.create({
    actorId: req.user?._id || null,
    actorRole: req.user?.role || "SYSTEM",
    restaurantId,
    feature: "menu_extraction",
    model: usage.model,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    estimatedCostUsd,
    durationMs: usage.durationMs,
    status: "SUCCEEDED"
  });
}

function aiUsageSummaryPipeline(match) {
  return [
    { $match: match },
    {
      $group: {
        _id: null,
        requests: { $sum: 1 },
        succeeded: { $sum: { $cond: [{ $eq: ["$status", "SUCCEEDED"] }, 1, 0] } },
        failed: { $sum: { $cond: [{ $eq: ["$status", "FAILED"] }, 1, 0] } },
        inputTokens: { $sum: { $ifNull: ["$inputTokens", 0] } },
        outputTokens: { $sum: { $ifNull: ["$outputTokens", 0] } },
        estimatedCostUsd: { $sum: { $ifNull: ["$estimatedCostUsd", 0] } },
        averageResponseTimeMs: { $avg: "$durationMs" },
        pricedRequests: { $sum: { $cond: [{ $ne: ["$estimatedCostUsd", null] }, 1, 0] } }
      }
    }
  ];
}

function emailValue(value) {
  if (value === undefined || value === null) return null;
  if (Array.isArray(value)) return value.map(emailValue);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && typeof value.toObject === "function") return emailValue(value.toObject());
  if (typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, emailValue(entry)]));
  return value;
}

function changedEmailFields(before, after, fields, labels = {}) {
  return fields.flatMap((field) => {
    const previous = emailValue(before[field]);
    const next = emailValue(after[field]);
    return JSON.stringify(previous) === JSON.stringify(next)
      ? []
      : [{ label: labels[field] || field, previous, next }];
  });
}

function emailEventKey(eventType, entityId, timestamp, data) {
  const digest = crypto.createHash("sha256")
    .update(JSON.stringify({ eventType, entityId: String(entityId), timestamp: emailValue(timestamp), data }))
    .digest("hex");
  return `${eventType}:${entityId}:${digest}`;
}

function queueRestaurantEmail({ eventType, eventId, timestamp, restaurantId, recipient, data }) {
  return emailNotifications.enqueue({
    eventKey: emailEventKey(eventType, eventId, timestamp, data),
    eventType,
    restaurantId,
    recipient,
    data
  });
}

function auth(required = true) {
  return asyncRoute(async (req, res, next) => {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) {
      if (required) return res.status(401).json({ error: "Sign in to continue." });
      return next();
    }
    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (_) {
      return res.status(401).json({ error: "Your session is invalid or expired. Sign in again." });
    }
    const user = await User.findById(decoded.sub);
    if (!user || user.status !== "ACTIVE") return res.status(401).json({ error: "This account is unavailable." });
    Object.assign(currentRequestContext(), {
      userName: user.name,
      userEmail: user.email,
      userPhone: user.phone || ""
    });
    if (user.passwordChangedAt && decoded.pwd !== user.passwordChangedAt.getTime()) {
      return res.status(401).json({ error: "Your session is invalid or expired. Sign in again." });
    }
    if (user.role === "CUSTOMER" && !customerAuthMethodAllowed(decoded.amr)) {
      return res.status(401).json({ error: "Customer sessions must be verified with phone authentication. Sign in again." });
    }
    req.user = user;
    req.authMethod = decoded.amr || "password";
    if (user.role.startsWith("RESTAURANT_") && user.restaurantId) {
      const restaurant = await Restaurant.findById(user.restaurantId).select("status");
      if (!restaurant || restaurant.status === "SUSPENDED") {
        return res.status(403).json({ error: "This restaurant account is suspended or unavailable." });
      }
    }
    next();
  });
}

function roles(...allowed) {
  return asyncRoute(async (req, res, next) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      if (req.user && allowed.some((role) => ["ADMIN", "SUPER_ADMIN"].includes(role))) {
        await writeAudit({
          user: req.user,
          action: "ADMIN_PERMISSION_DENIED",
          entity: "AdminEndpoint",
          entityId: req.path,
          details: { method: req.method, requiredRoles: allowed }
        });
      }
      return res.status(403).json({ error: "You do not have permission to do that." });
    }
    next();
  });
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.role === "CUSTOMER" && user.name === "WhatsApp customer" ? user.phone : user.name,
    email: String(user.email || "").endsWith("@customer.kahbi.invalid") ? "" : user.email,
    phone: user.phone,
    role: user.role,
    preferredLanguage: user.preferredLanguage || "en",
    demo: user.demo,
    primaryAddressId: user.primaryAddressId || null
  };
}

function normalizeCustomerAddressInput(raw = {}, existing = null) {
  const data = raw && typeof raw === "object" ? raw : {};
  const invalidAddress = (message) => {
    const error = new Error(message);
    error.status = 400;
    error.expose = true;
    return error;
  };
  const labelType = ["HOME", "OFFICE", "OTHER"].includes(String(data.labelType || "HOME").toUpperCase())
    ? String(data.labelType || "HOME").toUpperCase()
    : "HOME";
  const customLabel = String(data.customLabel || "").trim();
  if (labelType === "OTHER" && !customLabel) {
    throw invalidAddress("Please enter a custom label when the address type is Other.");
  }
  const latitude = data.latitude === undefined || data.latitude === null || data.latitude === "" ? null : Number(data.latitude);
  const longitude = data.longitude === undefined || data.longitude === null || data.longitude === "" ? null : Number(data.longitude);
  const hasLatitude = latitude !== null;
  const hasLongitude = longitude !== null;
  if (hasLatitude !== hasLongitude ||
      (hasLatitude && (!isValidCoordinate(latitude, -90, 90) || !isValidCoordinate(longitude, -180, 180)))) {
    throw invalidAddress("Enter a valid latitude and longitude, or leave both location fields empty.");
  }
  const hasGps = isValidCoordinate(latitude, -90, 90) && isValidCoordinate(longitude, -180, 180);
  const hasBuildingOrStreet = !!String(data.buildingNumber || "").trim() ||
    !!String(data.streetNumber || "").trim() ||
    !!String(data.streetName || "").trim();
  const hasZoneOrArea = !!String(data.zone || "").trim() ||
    !!String(data.area || "").trim() ||
    !!String(data.city || "").trim();
  if (!hasGps && (!hasBuildingOrStreet || !hasZoneOrArea)) {
    throw invalidAddress("Without GPS, provide a building or street and a zone or area.");
  }
  const address = {
    labelType,
    customLabel: labelType === "OTHER" ? customLabel : "",
    floorNumber: String(data.floorNumber || "").trim(),
    roomNumber: String(data.roomNumber || "").trim(),
    buildingNumber: String(data.buildingNumber || "").trim(),
    streetNumber: String(data.streetNumber || "").trim(),
    streetName: String(data.streetName || "").trim(),
    zone: String(data.zone || "").trim(),
    area: String(data.area || "").trim(),
    city: String(data.city || "").trim(),
    country: String(data.country || "").trim(),
    recipientName: String(data.recipientName || "").trim(),
    landmark: String(data.landmark || "").trim(),
    deliveryInstructions: String(data.deliveryInstructions || "").trim(),
    latitude: hasGps ? latitude : null,
    longitude: hasGps ? longitude : null,
    isPrimary: Boolean(data.isPrimary || existing?.isPrimary)
  };
  address.updatedAt = new Date();
  return address;
}

function serializeCustomerAddress(address) {
  const raw = address && typeof address.toObject === "function" ? address.toObject() : address || {};
  return {
    id: String(raw._id || raw.id || ""),
    labelType: raw.labelType || "HOME",
    customLabel: raw.customLabel || "",
    floorNumber: raw.floorNumber || "",
    roomNumber: raw.roomNumber || "",
    buildingNumber: raw.buildingNumber || "",
    streetNumber: raw.streetNumber || "",
    streetName: raw.streetName || "",
    zone: raw.zone || "",
    area: raw.area || "",
    city: raw.city || "",
    country: raw.country || "",
    recipientName: raw.recipientName || "",
    landmark: raw.landmark || "",
    deliveryInstructions: raw.deliveryInstructions || "",
    latitude: raw.latitude ?? null,
    longitude: raw.longitude ?? null,
    isPrimary: !!raw.isPrimary,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString()
  };
}

function customerAddressSearchText(address) {
  return [
    address.labelType,
    address.customLabel,
    address.floorNumber,
    address.roomNumber,
    address.buildingNumber,
    address.streetNumber,
    address.streetName,
    address.zone,
    address.area,
    address.city,
    address.country,
    address.recipientName,
    address.landmark,
    address.deliveryInstructions
  ].filter(Boolean).join(" ").toLowerCase();
}

function maskPhone(phone) {
  const normalized = String(phone || "").trim();
  const digits = normalized.replace(/\D/g, "");
  if (!digits) return "";
  const countryCode = normalized.startsWith("+") ? `+${digits.slice(0, Math.min(3, digits.length - 2))}` : "";
  const nationalNumber = countryCode ? digits.slice(countryCode.length - 1) : digits;
  return `${countryCode}${countryCode ? " " : ""}${"•".repeat(Math.max(4, nationalNumber.length - 2))}${nationalNumber.slice(-2)}`;
}

async function ordersWithRestaurantDetails(orders) {
  if (!orders.length) return [];
  const restaurantIds = [...new Set(orders.map((order) => String(order.restaurantId)))];
  const [restaurants, registrations] = await Promise.all([
    Restaurant.find({ _id: { $in: restaurantIds } }).select("name address phone latitude longitude").lean(),
    RestaurantRegistration.find({ restaurantId: { $in: restaurantIds } }).select("restaurantId details").lean()
  ]);
  const restaurantById = new Map(restaurants.map((restaurant) => [String(restaurant._id), restaurant]));
  const registrationByRestaurantId = new Map(registrations.map((registration) => [String(registration.restaurantId), registration]));
  return orders.map((order) => {
    const restaurant = restaurantById.get(String(order.restaurantId));
    const registeredDetails = registrationByRestaurantId.get(String(order.restaurantId))?.details;
    const addressParts = restaurant ? [
      restaurant.address,
      registeredDetails?.streetBuilding,
      registeredDetails?.zoneNumber ? `Zone ${registeredDetails.zoneNumber}` : "",
      registeredDetails?.city,
      registeredDetails?.country
    ].filter(Boolean) : [];
    const completeAddress = [...new Map(addressParts.map((part) => [String(part).trim().toLowerCase(), String(part).trim()])).values()]
      .join(", ");
    const orderData = typeof order.toObject === "function" ? order.toObject() : { ...order };
    delete orderData.notificationOutbox;
    return {
      ...orderData,
      restaurant: restaurant ? {
        name: restaurant.name,
        address: completeAddress,
        phone: restaurant.phone,
        latitude: restaurant.latitude,
        longitude: restaurant.longitude
      } : null
    };
  });
}

async function orderWithRestaurantDetails(order) {
  return (await ordersWithRestaurantDetails([order]))[0];
}

function issueToken(user, authMethod = "password") {
  const claims = { sub: String(user._id), role: user.role, amr: authMethod };
  if (user.passwordChangedAt) claims.pwd = user.passwordChangedAt.getTime();
  return jwt.sign(claims, secret, { expiresIn: "8h", issuer: "kahbi-api" });
}

function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

async function respondWithOrderReport(req, res, restaurantId = null) {
  let options;
  try {
    options = buildOrderReportOptions(req.query);
  } catch (error) {
    if (error instanceof OrderReportValidationError) {
      return res.status(400).json({ error: error.message });
    }
    throw error;
  }

  const { rows, totals } = await aggregateOrderReport({
    OrderModel: Order,
    BillingTransactionModel: BillingTransaction,
    options,
    restaurantId
  });
  return res.json({
    period: options.period,
    year: options.year,
    month: options.period === "day" ? options.month : null,
    currency,
    rows,
    totals
  });
}

function effectiveMenuPrice(item) {
  return item.discountPrice !== null && item.discountPrice !== undefined
    ? Number(item.discountPrice)
    : Number(item.price);
}

function validatePhone(phone) {
  return typeof phone === "string" && /^\+?[0-9 ()-]{8,20}$/.test(phone.trim());
}

function hashSecret(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function secureTokenMatch(token, hash) {
  if (typeof token !== "string" || !hash) return false;
  const candidate = Buffer.from(hashSecret(token), "hex");
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

async function findRestaurantRecoveryAccount({ phone, identifier }) {
  let user = null;
  let restaurant = null;
  let registration = null;
  let ambiguous = false;
  if (phone) {
    const phonePattern = customerPhoneQuery(phone);
    const registrations = await RestaurantRegistration.find({ "details.whatsapp": phonePattern })
      .sort({ updatedAt: -1 })
      .limit(2);
    if (registrations.length > 1) {
      ambiguous = true;
    } else {
      registration = registrations[0] || null;
    }
    if (registration?.restaurantId) {
      restaurant = await Restaurant.findById(registration.restaurantId);
    } else if (!registration) {
      const restaurants = await Restaurant.find({ whatsapp: phonePattern }).limit(2);
      if (restaurants.length > 1) ambiguous = true;
      else restaurant = restaurants[0] || null;
      if (restaurant?.partnerRegistrationId) {
        registration = await RestaurantRegistration.findOne({ registrationId: restaurant.partnerRegistrationId });
      }
    }
    if (!user && restaurant) {
      user = await User.findOne({ restaurantId: restaurant._id, role: { $in: restaurantRoles } }).sort({ createdAt: 1 });
    }
    if (!user && !registration) {
      user = await User.findOne({ role: { $in: restaurantRoles }, phone: phonePattern }).sort({ createdAt: 1 });
      if (user?.restaurantId) restaurant = await Restaurant.findById(user.restaurantId);
    }
  } else {
    user = await User.findOne({ email: identifier.toLowerCase(), role: { $in: restaurantRoles } });
    if (user?.restaurantId) restaurant = await Restaurant.findById(user.restaurantId);
    if (restaurant?.partnerRegistrationId) {
      registration = await RestaurantRegistration.findOne({ registrationId: restaurant.partnerRegistrationId });
    }
    if (!registration && restaurant) {
      registration = await RestaurantRegistration.findOne({ restaurantId: restaurant._id }).sort({ updatedAt: -1 });
    }
  }
  const registeredPhone = registration?.details?.whatsapp || restaurant?.whatsapp || (ambiguous ? phone : "");
  return {
    user,
    restaurant,
    registration,
    ambiguous,
    phone: normalizeWhatsappPhone(registeredPhone)
  };
}

function publicRegistration(registration, includeDetails = false) {
  return {
    registrationId: registration.registrationId,
    status: registration.status,
    details: includeDetails ? registration.details : undefined,
    termsVersion: registration.termsVersion,
    termsAcceptedAt: registration.termsAcceptedAt,
    createdAt: registration.createdAt,
    updatedAt: registration.updatedAt,
    reviewedAt: registration.reviewedAt,
    reviewReason: registration.reviewReason,
    correctionAllowed: registration.correctionAllowed,
    restaurantId: registration.restaurantId,
    activatedAt: registration.activatedAt
  };
}

async function restaurantForUser(user) {
  if (!user.restaurantId) {
    const error = new Error("This account is not linked to a restaurant.");
    error.status = 403;
    throw error;
  }
  const restaurant = await Restaurant.findById(user.restaurantId);
  if (!restaurant) {
    const error = new Error("The restaurant account was not found.");
    error.status = 404;
    throw error;
  }
  return restaurant;
}

async function ordersWithFeedback(orders, restaurantId) {
  if (!orders.length) return attachFeedbackToOrders(orders, []);
  const orderIds = orders.map((order) => order._id);
  const [feedbackEntries, legacyRatings] = await Promise.all([
    Feedback.find({ restaurantId, orderId: { $in: orderIds } })
      .select("orderId restaurantId overallRating foodRating deliveryRating comment submittedAt").lean(),
    Rating.find({ restaurantId, orderId: { $in: orderIds } })
      .select("orderId restaurantId stars comment createdAt").lean()
  ]);
  const legacyFeedback = legacyRatings.map((rating) => ({
    orderId: rating.orderId,
    restaurantId: rating.restaurantId,
    overallRating: rating.stars,
    foodRating: null,
    deliveryRating: null,
    comment: rating.comment,
    submittedAt: rating.createdAt
  }));
  return attachFeedbackToOrders(orders, [...feedbackEntries, ...legacyFeedback]);
}

async function refreshRestaurantRating(restaurantId) {
  const summaries = await restaurantRatingSummaries([restaurantId]);
  const summary = summaries.get(String(restaurantId)) || { average: 0, count: 0 };
  await Restaurant.findByIdAndUpdate(restaurantId, {
    ratingAverage: summary.average,
    ratingCount: summary.count
  });
}

async function restaurantRatingSummaries(restaurantIds) {
  if (!restaurantIds.length) return new Map();
  const validRating = { restaurantId: { $in: restaurantIds }, orderId: { $ne: null } };
  const entries = await Feedback.aggregate([
    { $match: { ...validRating, overallRating: { $type: "number", $gte: 1, $lte: 5 } } },
    { $lookup: { from: Order.collection.name, localField: "orderId", foreignField: "_id", as: "order" } },
    { $unwind: "$order" },
    { $match: { $expr: { $eq: ["$restaurantId", "$order.restaurantId"] } } },
    { $project: { restaurantId: 1, orderId: 1, rating: "$overallRating", source: { $literal: 1 } } },
    {
      $unionWith: {
        coll: Rating.collection.name,
        pipeline: [
          { $match: { ...validRating, stars: { $type: "number", $gte: 1, $lte: 5 } } },
          { $lookup: { from: Order.collection.name, localField: "orderId", foreignField: "_id", as: "order" } },
          { $unwind: "$order" },
          { $match: { $expr: { $eq: ["$restaurantId", "$order.restaurantId"] } } },
          { $project: { restaurantId: 1, orderId: 1, rating: "$stars", source: { $literal: 0 } } }
        ]
      }
    },
    { $sort: { source: -1 } },
    { $group: { _id: { restaurantId: "$restaurantId", orderId: "$orderId" }, rating: { $first: "$rating" } } },
    { $project: { _id: 0, restaurantId: "$_id.restaurantId", orderId: "$_id.orderId", overallRating: "$rating" } }
  ]);
  const entriesByRestaurant = new Map();
  for (const entry of entries) {
    const key = String(entry.restaurantId);
    const restaurantEntries = entriesByRestaurant.get(key) || [];
    restaurantEntries.push(entry);
    entriesByRestaurant.set(key, restaurantEntries);
  }
  return new Map(restaurantIds.map((restaurantId) => {
    const key = String(restaurantId);
    return [key, buildRestaurantRatingSummary([], entriesByRestaurant.get(key) || [])];
  }));
}

function requestedPage(value) {
  const page = Number.parseInt(String(value || "1"), 10);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

async function notificationRecipient(user) {
  if (user.role === "CUSTOMER") {
    return { recipientRole: "CUSTOMER", recipientId: user._id };
  }
  if (restaurantRoles.includes(user.role)) {
    const restaurant = await restaurantForUser(user);
    return { recipientRole: "RESTAURANT", recipientId: restaurant._id };
  }
  const error = new Error("Notifications are available to customers and restaurant accounts.");
  error.status = 403;
  throw error;
}

async function notificationList(req, res) {
  const scope = await notificationRecipient(req.user);
  const page = requestedPage(req.query.page);
  const requestedLimit = Number.parseInt(String(req.query.limit || "20"), 10);
  const limit = Number.isInteger(requestedLimit) ? Math.min(50, Math.max(1, requestedLimit)) : 20;
  res.set("Cache-Control", "no-store");
  res.json(await notificationService.getUserNotifications({ ...scope, page, limit }));
}

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "kahbi-api", currency }));

const activeOrderStatusStreams = new Set();
let orderStatusHeartbeat = null;

function openOrderStatusStream(req, res, scope, id) {
  res.status(200).set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no"
  });
  res.flushHeaders();
  const unsubscribe = subscribeToOrderStatus(scope, id, (event) => {
    if (event.type === "SYNC_REQUIRED") return writeOrderStatusStream(res, "event: sync-required\ndata: {}\n\n");
    writeOrderStatusStream(res, `id: ${event.id}\nevent: order-status\ndata: ${JSON.stringify(event)}\n\n`);
  });
  activeOrderStatusStreams.add(res);
  if (!orderStatusHeartbeat) {
    orderStatusHeartbeat = setInterval(() => {
      for (const stream of activeOrderStatusStreams) {
        if (stream.writableEnded || stream.destroyed) continue;
        writeOrderStatusStream(stream, ": keep-alive\n\n");
      }
    }, 25_000);
    orderStatusHeartbeat.unref();
  }
  res.on("close", () => {
    activeOrderStatusStreams.delete(res);
    if (!activeOrderStatusStreams.size && orderStatusHeartbeat) {
      clearInterval(orderStatusHeartbeat);
      orderStatusHeartbeat = null;
    }
    unsubscribe();
  });
}

function writeOrderStatusStream(res, message) {
  if (!res.writableEnded && !res.destroyed && !res.write(message)) res.destroy();
}

app.get("/api/events/order-status", auth(), asyncRoute(async (req, res) => {
  if (req.user.role === "CUSTOMER") {
    return openOrderStatusStream(req, res, "customer", req.user._id);
  }
  if (req.user.role.startsWith("RESTAURANT_")) {
    const restaurant = await restaurantForUser(req.user);
    return openOrderStatusStream(req, res, "restaurant", restaurant._id);
  }
  return res.status(403).json({ error: "Order status updates are available to customers and restaurant accounts." });
}));

app.get("/api/config", (_req, res) => {
  res.set("Cache-Control", "no-store");
  const analyticsConfig = normalizeAnalyticsConfig({
    gaMeasurementId: process.env.GA_MEASUREMENT_ID,
    gtmContainerId: process.env.GTM_CONTAINER_ID
  });
  res.json({
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || "",
    customerOtpEnabled: customerOtpConfiguration().otpEnabled,
    whatsappOtpEnabled: whatsappOtpEnabled(),
    ...analyticsConfig,
    clarityProjectId: process.env.CLARITY_PROJECT_ID || ""
  });
});

app.post("/api/translations", translationRateLimit, auth(false), asyncRoute(async (req, res) => {
  const { language, texts } = req.body || {};
  if (!SUPPORTED_LANGUAGES.includes(language)) return res.status(400).json({ error: "Select a supported language." });
  if (!Array.isArray(texts) || texts.length > UI_TEXTS.length) {
    return res.status(400).json({ error: "Select interface text to translate." });
  }
  const translations = await googleTranslationService.translate(language, texts);
  res.set("Cache-Control", "private, max-age=3600");
  res.json({ language, translations });
}));

app.post(
  "/api/analytics/events",
  analyticsEventRateLimit,
  express.text({ type: "text/plain", limit: "64kb" }),
  (req, res, next) => {
    if (typeof req.body !== "string") return next();
    try {
      req.body = JSON.parse(req.body);
      next();
    } catch {
      return res.status(400).json({ error: "Analytics payload must be valid JSON." });
    }
  },
  auth(false),
  asyncRoute(async (req, res) => {
  const events = Array.isArray(req.body?.events) ? req.body.events : [];
  if (!events.length || events.length > 20) {
    return res.status(400).json({ error: "Provide up to 20 valid analytics events." });
  }
  const normalized = events.map(normalizeAnalyticsEvent);
  if (normalized.some((event) => !event)) {
    return res.status(400).json({ error: "Provide up to 20 valid analytics events." });
  }
  const device = classifyDevice(req.get("user-agent"));
  const userId = hashAnalyticsUserId(req.user?._id);
  await AnalyticsEvent.insertMany(normalized.map((event) => ({
    ...event,
    userId,
    ...device,
    timestamp: new Date()
  })), { ordered: false });
  res.status(202).json({ accepted: normalized.length });
  })
);

app.get("/api/customer-terms", auth(false), asyncRoute(async (req, res) => {
  const terms = await currentCustomerTerms();
  res.json({
    ...terms,
    acceptanceRequired: req.user?.role === "CUSTOMER" && customerNeedsTermsAcceptance(req.user, terms)
  });
}));

app.get("/api/brand", asyncRoute(async (_req, res) => {
  const setting = await PlatformSetting.findOne({ key: "brandLogo" }).select("value").lean();
  res.json({ logoData: setting?.value || "" });
}));

app.get("/api/banners", asyncRoute(async (_req, res) => {
  const now = new Date();
  const [banners, managedBannersExist] = await Promise.all([
    Banner.find({
      isActive: true,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: null }, { endDate: { $gte: now } }] }
      ]
    }).sort({ displayOrder: 1, createdAt: 1 }).limit(MAX_BANNERS).lean(),
    Banner.exists({})
  ]);
  res.set("Cache-Control", "no-store");
  const publicBanners = banners.map((banner) => {
    const version = new Date(banner.updatedAt || banner.createdAt || now).getTime();
    const imageUrl = (variant) => `/api/banners/${banner._id}/image?variant=${variant}&v=${version}`;
    return {
      ...banner,
      imageUrl: imageUrl("desktop"),
      tabletImageUrl: banner.tabletImageUrl ? imageUrl("tablet") : "",
      mobileImageUrl: banner.mobileImageUrl ? imageUrl("mobile") : ""
    };
  });
  res.json({ banners: publicBanners, hasManagedBanners: Boolean(managedBannersExist) });
}));

app.get("/api/banners/:id/image", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Banner image not found." });
  const imageFields = { desktop: "imageUrl", tablet: "tabletImageUrl", mobile: "mobileImageUrl" };
  const variant = typeof req.query.variant === "string" ? req.query.variant : "desktop";
  const imageField = Object.hasOwn(imageFields, variant) ? imageFields[variant] : null;
  if (!imageField) return res.status(400).json({ error: "Choose a valid banner image variant." });
  const banner = await Banner.findById(req.params.id).select(`imageUrl ${imageField}`).lean();
  if (!banner) return res.status(404).json({ error: "Banner image not found." });
  const imageValue = banner[imageField] || banner.imageUrl;
  const validatedImage = validateImageDataUrl(imageValue);
  if (!validatedImage?.imageData) {
    const error = new Error("The stored banner image is invalid.");
    error.status = 500;
    throw error;
  }
  const [, contentType, encoded] = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(imageValue);
  res.set({
    "Cache-Control": "public, max-age=31536000, immutable",
    "Content-Type": contentType,
    "Cross-Origin-Resource-Policy": "cross-origin",
    "X-Content-Type-Options": "nosniff"
  });
  res.send(Buffer.from(encoded, "base64"));
}));

app.post("/api/auth/register", asyncRoute(async (req, res) => {
  res.status(410).json({ error: "Customer accounts are created after Firebase phone verification. Sign in or verify your phone to continue." });
}));

app.post("/api/auth/register-restaurant", asyncRoute(async (req, res) => {
  res.status(410).json({ error: "Restaurant accounts are created after Admin approval. Submit a restaurant partner application instead." });
}));

app.post("/api/partner-registrations", partnerRegistrationRateLimit, asyncRoute(async (req, res) => {
  const requestId = String(req.get("Idempotency-Key") || "").trim();
  const accessToken = String(req.get("X-Registration-Token") || "");
  if (!/^[0-9a-f-]{36}$/i.test(requestId) || accessToken.length < 32 || accessToken.length > 100) {
    return res.status(400).json({ error: "A valid application request key is required." });
  }
  const previous = await RestaurantRegistration.findOne({ requestId }).select("+accessTokenHash");
  if (previous) {
    if (!secureTokenMatch(accessToken, previous.accessTokenHash)) return res.status(409).json({ error: "This application request key has already been used." });
    return res.status(200).json({ registration: publicRegistration(previous), duplicate: true });
  }
  const { details, errors } = validatePartnerRegistration(req.body);
  if (req.body.termsVersion !== partnerTermsVersion) errors.termsVersion = "Please review and accept the current partner terms.";
  for (const field of ["logoImageData", "coverImageData"]) {
    const image = validateImageDataUrl(details[field]);
    if (image?.error) errors[field] = image.error;
    else details[field] = image?.imageData || "";
  }
  if (Object.keys(errors).length) return res.status(400).json({ error: "Please correct the highlighted fields.", fields: errors });
  const year = new Date().getFullYear();
  let registrationId = "";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    registrationId = `KBR-${year}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    if (!await RestaurantRegistration.exists({ registrationId })) break;
    registrationId = "";
  }
  if (!registrationId) return res.status(503).json({ error: "Could not issue a registration ID. Please try again." });
  let registration;
  try {
    registration = await RestaurantRegistration.create({
      registrationId,
      requestId,
      details,
      termsVersion: partnerTermsVersion,
      termsAcceptedAt: new Date(),
      accessTokenHash: hashSecret(accessToken),
      status: "PENDING_VERIFICATION"
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const duplicate = await RestaurantRegistration.findOne({ requestId }).select("+accessTokenHash");
    if (!duplicate || !secureTokenMatch(accessToken, duplicate.accessTokenHash)) {
      return res.status(409).json({ error: "This application request key has already been used." });
    }
    return res.status(200).json({ registration: publicRegistration(duplicate), duplicate: true });
  }
  await writeAudit({
    action: "PARTNER_REGISTRATION_SUBMITTED",
    entity: "RestaurantRegistration",
    entityId: registration.registrationId,
    details: { status: registration.status, termsVersion: registration.termsVersion, termsAcceptedAt: registration.termsAcceptedAt }
  });
  await queueRestaurantEmail({
    eventType: "PARTNER_REGISTRATION_SUBMITTED",
    eventId: registration._id,
    timestamp: registration.createdAt,
    data: {
      restaurantName: details.restaurantName,
      ownerName: details.ownerName,
      email: details.email,
      phone: details.phone,
      date: registration.createdAt,
      status: registration.status,
      registrationId: registration.registrationId,
      dashboardUrl: apiOrigin
    },
    recipient: adminNotificationEmail()
  });
  res.status(201).json({ registration: publicRegistration(registration) });
}));

app.get("/api/partner-registrations/:registrationId", asyncRoute(async (req, res) => {
  const registration = await RestaurantRegistration.findOne({ registrationId: String(req.params.registrationId).toUpperCase() }).select("+accessTokenHash");
  if (!registration || !secureTokenMatch(req.get("X-Registration-Token"), registration.accessTokenHash)) {
    return res.status(404).json({ error: "Registration not found. Check the Registration ID and access link." });
  }
  res.json({ registration: publicRegistration(registration, true) });
}));

app.patch("/api/partner-registrations/:registrationId", asyncRoute(async (req, res) => {
  const registration = await RestaurantRegistration.findOne({ registrationId: String(req.params.registrationId).toUpperCase() }).select("+accessTokenHash");
  if (!registration || !secureTokenMatch(req.get("X-Registration-Token"), registration.accessTokenHash)) {
    return res.status(404).json({ error: "Registration not found. Check the Registration ID and access link." });
  }
  if (registration.status !== "PENDING_VERIFICATION" || !registration.correctionAllowed) {
    return res.status(409).json({ error: "This application is not currently authorized for corrections." });
  }
  const { details, errors } = validatePartnerRegistration(req.body);
  if (req.body.termsVersion !== partnerTermsVersion) errors.termsVersion = "Please review and accept the current partner terms.";
  for (const field of ["logoImageData", "coverImageData"]) {
    const image = validateImageDataUrl(details[field]);
    if (image?.error) errors[field] = image.error;
    else details[field] = image?.imageData || "";
  }
  if (Object.keys(errors).length) return res.status(400).json({ error: "Please correct the highlighted fields.", fields: errors });
  const changedFields = Object.keys(details).filter((field) =>
    JSON.stringify(details[field]) !== JSON.stringify(registration.details?.[field])
  );
  registration.details = details;
  registration.termsVersion = partnerTermsVersion;
  registration.termsAcceptedAt = new Date();
  registration.status = "PENDING_VERIFICATION";
  registration.correctionAllowed = false;
  registration.reviewReason = "";
  await registration.save();
  await writeAudit({
    action: "PARTNER_REGISTRATION_RESUBMITTED",
    entity: "RestaurantRegistration",
    entityId: registration.registrationId,
    details: { status: registration.status, termsVersion: registration.termsVersion, changedFields }
  });
  await queueRestaurantEmail({
    eventType: "PARTNER_REGISTRATION_SUBMITTED",
    eventId: registration._id,
    timestamp: registration.updatedAt || new Date(),
    data: {
      restaurantName: details.restaurantName,
      ownerName: details.ownerName,
      email: details.email,
      phone: details.phone,
      date: registration.updatedAt || new Date(),
      status: "RESUBMITTED",
      registrationId: registration.registrationId,
      dashboardUrl: apiOrigin
    },
    recipient: adminNotificationEmail()
  });
  res.json({ registration: publicRegistration(registration) });
}));

app.post("/api/auth/activate-restaurant", asyncRoute(async (req, res) => {
  const token = String(req.body.token || "");
  const password = req.body.password;
  const email = String(req.body.email || "").trim().toLowerCase();
  if (token.length < 32 || typeof password !== "string" || password.length < 10 || password.length > 200 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address, activation link, and password of at least 10 characters." });
  }
  const registration = await RestaurantRegistration.findOne({
    activationTokenHash: hashSecret(token),
    activationExpiresAt: { $gt: new Date() },
    activatedAt: null
  }).select("+activationTokenHash");
  if (!registration || registration.status !== "APPROVED" || !secureTokenMatch(token, registration.activationTokenHash)) {
    return res.status(400).json({ error: "This activation link is invalid, expired, or already used." });
  }
  if (await User.exists({ email })) return res.status(409).json({ error: "An account already uses this email address. Contact KABHI support." });
  const user = new User({
    name: registration.details.ownerName,
    email,
    phone: registration.details.phone,
    role: "RESTAURANT_OWNER",
    restaurantId: registration.restaurantId
  });
  await user.setPassword(password);
  await user.save();
  registration.activatedAt = new Date();
  registration.activationTokenHash = "";
  registration.activationExpiresAt = null;
  await registration.save();
  const restaurant = await Restaurant.findById(registration.restaurantId);
  if (restaurant) {
    restaurant.paymentMethods = Array.isArray(registration.details.paymentMethods) && registration.details.paymentMethods.length
      ? registration.details.paymentMethods
      : ["CASH_TO_RESTAURANT"];
    await restaurant.save();
  }
  await writeAudit({ user, action: "PARTNER_ACCOUNT_ACTIVATED", entity: "RestaurantRegistration", entityId: registration.registrationId });
  res.status(201).json({ token: issueToken(user), user: publicUser(user) });
}));

app.post(
  "/api/auth/customer-whatsapp/request",
  customerWhatsAppOtpRequestRateLimit,
  asyncRoute(async (req, res) => {
    const requestIpHash = crypto.createHash("sha256").update(req.ip || "").digest("hex");
    const result = await whatsappOtpService.request({
      phone: req.body?.phone,
      purpose: req.body?.purpose,
      requestIpHash
    });
    res.set("Cache-Control", "no-store");
    res.json({
      challengeId: result.challengeId,
      expiresAt: result.expiresAt,
      resendAt: result.resendAt,
      retryAfterSeconds: result.retryAfterSeconds,
      message: "If eligible, a WhatsApp code may arrive shortly. If it does not, continue with SMS."
    });
  })
);

app.post(
  "/api/auth/customer-whatsapp/verify",
  customerWhatsAppOtpVerifyRateLimit,
  asyncRoute(async (req, res) => {
    const result = await whatsappOtpService.verify({
      challengeId: req.body?.challengeId,
      code: req.body?.code,
      purpose: req.body?.purpose
    });
    res.set("Cache-Control", "no-store");
    res.json({
      token: result.token,
      user: publicUser(result.user),
      purpose: result.purpose
    });
  })
);

app.post("/api/auth/customer-phone/verify", customerPhoneAuthRateLimit, asyncRoute(async (req, res) => {
  const purpose = String(req.body.purpose || "LOGIN").toUpperCase();
  const otpConfiguration = customerOtpConfiguration();
  if (!["LOGIN", "ORDER"].includes(purpose)) return res.status(400).json({ error: "Choose a valid phone verification purpose." });
  if (String(req.body.bypassOtp || "") === TEMPORARY_OTP_BYPASS_CODE) {
    const phone = normalizeWhatsappPhone(req.body.phone);
    if (!phone) return res.status(401).json({ error: "Enter a valid phone number to use the temporary verification code." });
    let user = await User.findOne({ role: "CUSTOMER", phone: customerPhoneQuery(phone) });
    if (user && user.status !== "ACTIVE") return res.status(403).json({ error: "This customer account is unavailable." });
    if (!user) {
      const phoneDigits = phone.slice(1);
      user = new User({
        name: phone,
        email: `phone.${phoneDigits}@customer.kahbi.invalid`,
        phone,
        phoneVerifiedAt: new Date(),
        role: "CUSTOMER"
      });
      await user.setPassword(crypto.randomBytes(32).toString("hex"));
      try {
        await user.save();
      } catch (error) {
        if (error.code !== 11000) throw error;
        user = await User.findOne({ role: "CUSTOMER", phone: customerPhoneQuery(phone) });
        if (!user) throw error;
      }
      await writeAudit({ user, action: "CUSTOMER_REGISTERED_WITH_BYPASS_OTP", entity: "User", entityId: user._id });
    } else {
      if (user.name === "WhatsApp customer") user.name = phone;
      user.phone = phone;
      user.phoneVerifiedAt = new Date();
      await user.save();
    }
    await writeAudit({
      user,
      action: "CUSTOMER_BYPASS_OTP_LOGIN",
      entity: "User",
      entityId: user._id,
      details: { purpose }
    });
    return res.json({ token: issueToken(user, "firebase_phone"), user: publicUser(user), purpose });
  }
  if (purpose === "LOGIN" && !otpConfiguration.otpEnabled) {
    const phone = req.body.phone;
    const result = await loginCustomerWithPhoneOnly(phone);
    return res.json({
      token: result.token,
      user: publicUser(result.user),
      purpose
    });
  }

  const firebaseIdentity = await verifyFirebasePhoneToken(req.body.idToken);
  const phone = normalizeWhatsappPhone(firebaseIdentity.phone);
  if (!phone) return res.status(401).json({ error: "Firebase did not return a valid verified phone number." });
  if (firebaseIdentity.authTime * 1000 < Date.now() - 5 * 60 * 1000) {
    return res.status(401).json({ error: "Your Firebase phone verification has expired. Request a new SMS code." });
  }
  let user = await User.findOne({ role: "CUSTOMER", phone: customerPhoneQuery(phone) });
  if (user && user.status !== "ACTIVE") return res.status(403).json({ error: "This customer account is unavailable." });
  if (!user) {
    const phoneDigits = phone.slice(1);
    user = new User({
      name: phone,
      email: `phone.${phoneDigits}@customer.kahbi.invalid`,
      phone,
      phoneVerifiedAt: new Date(),
      role: "CUSTOMER"
    });
    await user.setPassword(crypto.randomBytes(32).toString("hex"));
    try {
      await user.save();
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await User.findOne({ role: "CUSTOMER", phone: customerPhoneQuery(phone) });
      if (!user) throw error;
    }
    await writeAudit({ user, action: "CUSTOMER_REGISTERED_WITH_FIREBASE_PHONE", entity: "User", entityId: user._id });
  } else {
    if (user.name === "WhatsApp customer") user.name = phone;
    user.phone = phone;
    user.phoneVerifiedAt = new Date();
    await user.save();
  }
  await writeAudit({ user, action: "CUSTOMER_FIREBASE_PHONE_LOGIN", entity: "User", entityId: user._id, details: { purpose } });
  res.json({ token: issueToken(user, "firebase_phone"), user: publicUser(user), purpose });
}));

async function requestRestaurantRecovery(req, res, purpose, submittedPhone) {
  const phone = normalizeWhatsappPhone(submittedPhone);
  if (!phone) return res.status(400).json({ error: "Enter the registered phone number in international format, including country code." });
  const expiresInMs = recoveryOtpTtlMs();
  const now = Date.now();
  const [latest, requestsThisHour] = await Promise.all([
    PhoneAuthChallenge.findOne({
      phone,
      purpose: { $in: ["RESTAURANT_LOGIN_ID_RECOVERY", "RESTAURANT_PASSWORD_RECOVERY"] }
    }).sort({ createdAt: -1 }).lean(),
    PhoneAuthChallenge.countDocuments({
      phone,
      purpose: { $in: ["RESTAURANT_LOGIN_ID_RECOVERY", "RESTAURANT_PASSWORD_RECOVERY"] },
      createdAt: { $gte: new Date(now - 60 * 60 * 1000) }
    })
  ]);
  if (latest && now - latest.createdAt.getTime() < 60 * 1000) {
    return res.status(429).json({ error: "Please wait one minute before requesting another verification SMS." });
  }
  if (requestsThisHour >= 5) {
    return res.status(429).json({ error: "Too many verification SMS requests for this number. Try again in an hour." });
  }
  const challenge = new PhoneAuthChallenge({
    phone,
    purpose,
    expiresAt: new Date(now + expiresInMs),
    deleteAt: new Date(now + 24 * 60 * 60 * 1000)
  });
  await challenge.save();
  await writeAudit({
    action: "RESTAURANT_RECOVERY_PHONE_VERIFICATION_REQUESTED",
    entity: "RestaurantAccountRecovery",
    entityId: challenge._id,
    details: { purpose }
  });
  res.json({
    challengeId: String(challenge._id),
    message: "Enter the Firebase verification code sent to your registered phone number.",
    expiresInMinutes: expiresInMs / (60 * 1000)
  });
}

app.post("/api/auth/restaurant-recovery/login-id/request", restaurantRecoveryRequestRateLimit, asyncRoute(async (req, res) => {
  const phone = normalizeWhatsappPhone(req.body.phone);
  if (!phone) return res.status(400).json({ error: "Enter a valid registered phone number in international format." });
  return requestRestaurantRecovery(req, res, "RESTAURANT_LOGIN_ID_RECOVERY", phone);
}));

app.post("/api/auth/restaurant-recovery/password/request", restaurantRecoveryRequestRateLimit, asyncRoute(async (req, res) => {
  const phone = String(req.body.phone || "").trim().slice(0, 30);
  if (!phone) return res.status(400).json({ error: "Enter your registered phone number." });
  return requestRestaurantRecovery(req, res, "RESTAURANT_PASSWORD_RECOVERY", phone);
}));

app.post("/api/auth/restaurant-recovery/verify", restaurantRecoveryVerifyRateLimit, asyncRoute(async (req, res) => {
  const challengeId = String(req.body.challengeId || "");
  const purpose = String(req.body.purpose || "");
  if (!mongoose.isValidObjectId(challengeId) ||
      !["RESTAURANT_LOGIN_ID_RECOVERY", "RESTAURANT_PASSWORD_RECOVERY"].includes(purpose)) {
    return res.status(400).json({ error: "That verification code is invalid or expired. Request a new code or contact KABHI Support." });
  }
  const genericOtpError = "That verification code is invalid or expired. Request a new code or contact KABHI Support.";
  const pendingChallenge = await PhoneAuthChallenge.findOne(
    {
      _id: challengeId,
      purpose,
      consumedAt: null,
      verifiedAt: null,
      expiresAt: { $gt: new Date() }
    }
  );
  if (!pendingChallenge) {
    await writeAudit({
      action: "RESTAURANT_RECOVERY_PHONE_VERIFICATION_FAILED",
      entity: "RestaurantAccountRecovery",
      entityId: challengeId
    });
    return res.status(400).json({ error: genericOtpError });
  }
  let verifiedPhone;
  const usesBypassOtp = String(req.body.bypassOtp || "") === TEMPORARY_OTP_BYPASS_CODE;
  if (usesBypassOtp) {
    verifiedPhone = pendingChallenge.phone;
    await writeAudit({
      action: "RESTAURANT_RECOVERY_BYPASS_OTP_VERIFIED",
      entity: "RestaurantAccountRecovery",
      entityId: challengeId,
      details: { purpose }
    });
  } else {
    const firebaseIdentity = await verifyFirebasePhoneToken(req.body.idToken);
    verifiedPhone = normalizeWhatsappPhone(firebaseIdentity.phone);
    if (!verifiedPhone ||
        pendingChallenge.phone !== verifiedPhone ||
        firebaseIdentity.authTime * 1000 + 1000 < pendingChallenge.createdAt.getTime()) {
      await writeAudit({
        action: "RESTAURANT_RECOVERY_PHONE_VERIFICATION_FAILED",
        entity: "RestaurantAccountRecovery",
        entityId: challengeId
      });
      return res.status(400).json({ error: genericOtpError });
    }
  }
  const challenge = await PhoneAuthChallenge.findOneAndUpdate(
    {
      _id: pendingChallenge._id,
      purpose,
      phone: verifiedPhone,
      consumedAt: null,
      verifiedAt: null,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: 5 }
    },
    { $inc: { attempts: 1 } },
    { new: true }
  );
  if (!challenge) return res.status(400).json({ error: genericOtpError });

  const account = await findRestaurantRecoveryAccount({ phone: challenge.phone });
  const status = restaurantRecoveryStatus(account);
  const now = new Date();
  if (status !== "ACTIVE") {
    await PhoneAuthChallenge.findOneAndUpdate(
      { _id: challenge._id, consumedAt: null, verifiedAt: null },
      { $set: { consumedAt: now } }
    );
    await writeAudit({
      user: account.user,
      action: "RESTAURANT_RECOVERY_STATUS_BLOCKED",
      entity: "RestaurantAccountRecovery",
      entityId: challenge._id,
      details: { status }
    });
    return res.json({
      status,
      message: status === "PENDING_APPROVAL"
        ? "Your restaurant account is pending approval or activation. Please contact KABHI Support if you need help."
        : "This restaurant account needs KABHI Admin assistance. Please contact KABHI Support."
    });
  }
  if (purpose === "RESTAURANT_LOGIN_ID_RECOVERY") {
    const consumedChallenge = await PhoneAuthChallenge.findOneAndUpdate(
      { _id: challenge._id, consumedAt: null, verifiedAt: null },
      { $set: { consumedAt: now } },
      { new: true }
    );
    if (!consumedChallenge) return res.status(400).json({ error: genericOtpError });
    await writeAudit({
      user: account.user,
      action: "RESTAURANT_LOGIN_ID_RECOVERED",
      entity: "User",
      entityId: account.user._id
    });
    return res.json({ status: "ACTIVE", loginId: account.user.email });
  }

  const recoveryToken = crypto.randomBytes(32).toString("base64url");
  const verifiedChallenge = await PhoneAuthChallenge.findOneAndUpdate(
    { _id: challenge._id, consumedAt: null, verifiedAt: null },
    { $set: { verifiedAt: now, recoveryTokenHash: hashSecret(recoveryToken) } },
    { new: true }
  );
  if (!verifiedChallenge) return res.status(400).json({ error: genericOtpError });
  await writeAudit({
    user: account.user,
    action: "RESTAURANT_RECOVERY_PHONE_VERIFIED",
    entity: "RestaurantAccountRecovery",
    entityId: challenge._id
  });
  return res.json({
    status: "ACTIVE",
    challengeId: String(challenge._id),
    recoveryToken
  });
}));

app.post("/api/auth/restaurant-recovery/password/reset", restaurantRecoveryVerifyRateLimit, asyncRoute(async (req, res) => {
  const challengeId = String(req.body.challengeId || "");
  const recoveryToken = String(req.body.recoveryToken || "");
  const newPassword = req.body.newPassword;
  const confirmPassword = req.body.confirmPassword;
  if (typeof newPassword !== "string" || typeof confirmPassword !== "string" || newPassword !== confirmPassword) {
    return res.status(400).json({ error: "The new password and confirmation must match." });
  }
  if (!validNewPassword(newPassword)) {
    return res.status(400).json({ error: "Choose a password of 10–200 characters containing at least one letter and one number." });
  }
  if (!mongoose.isValidObjectId(challengeId) || !recoveryToken) {
    return res.status(400).json({ error: "Your password reset authorization is invalid or expired. Start recovery again." });
  }
  const challenge = await PhoneAuthChallenge.findOne({
    _id: challengeId,
    purpose: "RESTAURANT_PASSWORD_RECOVERY",
    consumedAt: null,
    verifiedAt: { $ne: null },
    expiresAt: { $gt: new Date() }
  }).select("+recoveryTokenHash");
  if (!challenge || !secureTokenMatch(recoveryToken, challenge.recoveryTokenHash)) {
    return res.status(400).json({ error: "Your password reset authorization is invalid or expired. Start recovery again." });
  }
  const account = await findRestaurantRecoveryAccount({ phone: challenge.phone });
  if (restaurantRecoveryStatus(account) !== "ACTIVE") {
    return res.status(403).json({ error: "This restaurant account needs KABHI Admin assistance. Please contact KABHI Support." });
  }
  const consumedChallenge = await PhoneAuthChallenge.findOneAndUpdate(
    {
      _id: challenge._id,
      consumedAt: null,
      verifiedAt: challenge.verifiedAt,
      expiresAt: { $gt: new Date() },
      recoveryTokenHash: challenge.recoveryTokenHash
    },
    { $set: { consumedAt: new Date(), recoveryTokenHash: "" } },
    { new: true }
  );
  if (!consumedChallenge) {
    return res.status(400).json({ error: "Your password reset authorization is invalid or expired. Start recovery again." });
  }
  await account.user.setPassword(newPassword);
  account.user.passwordChangedAt = new Date();
  await account.user.save();
  await writeAudit({
    user: account.user,
    action: "RESTAURANT_PASSWORD_RESET",
    entity: "User",
    entityId: account.user._id
  });
  res.json({ message: "Your password has been reset successfully. Please log in with your new password." });
}));

async function loginToPortal(req, res, portal) {
  const identifier = String(req.body.identifier || req.body.email || "").trim();
  const recordFailedAdminLogin = async (reason) => {
    if (portal !== "ADMIN") return;
    await writeAudit({
      action: "ADMIN_LOGIN_FAILED",
      entity: "User",
      details: { portal, identifier: maskLoginIdentifier(identifier), reason }
    });
  };
  let user = await User.findOne({ email: identifier.toLowerCase() }).select("+passwordHash");
  if (!user && portal === "RESTAURANT") {
    const phone = normalizeWhatsappPhone(identifier);
    if (phone) {
      const account = await findRestaurantRecoveryAccount({ phone });
      if (account.user) user = await User.findById(account.user._id).select("+passwordHash");
    }
  }
  if (!user || !(await user.verifyPassword(String(req.body.password || "")))) {
    await recordFailedAdminLogin("INVALID_CREDENTIALS");
    return res.status(401).json({ error: "Login ID, phone number, or password is incorrect." });
  }
  if (user.role === "CUSTOMER") {
    await recordFailedAdminLogin("PORTAL_MISMATCH");
    return res.status(403).json({ error: "Customer accounts sign in with Firebase phone authentication." });
  }
  if (user.role.startsWith("RESTAURANT_")) {
    const restaurant = user.restaurantId ? await Restaurant.findById(user.restaurantId).select("status") : null;
    if (!restaurant || restaurant.status === "SUSPENDED") {
      return res.status(403).json({ error: "This restaurant account is suspended or unavailable." });
    }
  }
  const roleMatchesPortal = portal === "RESTAURANT"
    ? user.role.startsWith("RESTAURANT_")
    : ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  if (!roleMatchesPortal) {
    await recordFailedAdminLogin("PORTAL_MISMATCH");
    return res.status(403).json({ error: "This account cannot sign in through the selected portal." });
  }
  if (user.status !== "ACTIVE") {
    await recordFailedAdminLogin("ACCOUNT_INACTIVE");
    return res.status(403).json({ error: "This account has been suspended or deactivated." });
  }
  await writeAudit({ user, action: "LOGIN", entity: "User", entityId: user._id });
  res.json({ token: issueToken(user), user: publicUser(user) });
}

function maskLoginIdentifier(value) {
  const identifier = String(value || "").trim().slice(0, 254);
  if (identifier.includes("@")) {
    const [local, domain] = identifier.split("@");
    return `${local.slice(0, 1)}***@${domain}`;
  }
  const digits = identifier.replace(/\D/g, "");
  return digits ? `***${digits.slice(-2)}` : "Not provided";
}

app.post("/api/auth/restaurant/login", asyncRoute(async (req, res) => loginToPortal(req, res, "RESTAURANT")));
app.post("/api/auth/admin/login", asyncRoute(async (req, res) => loginToPortal(req, res, "ADMIN")));

app.get("/api/auth/me", auth(), (req, res) => res.json({ user: publicUser(req.user) }));
app.post("/api/auth/logout", auth(), asyncRoute(async (req, res) => {
  await writeAudit({ user: req.user, action: "LOGOUT", entity: "User", entityId: req.user._id });
  return res.json({ ok: true });
}));

async function currentCustomerProfile(userId) {
  const user = await User.findById(userId).lean();
  if (!user) return null;
  const addresses = await customerAddressList(userId);
  const orders = await Order.find({ customerId: userId })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();
  const recentOrders = (await ordersWithRestaurantDetails(orders)).map((order) => ({
    _id: String(order._id),
    reference: order.reference,
    restaurantId: String(order.restaurantId),
    restaurantName: order.restaurantName,
    createdAt: order.createdAt,
    status: order.status,
    total: order.total,
    currency: order.currency,
    items: (order.items || []).map((item) => ({
      menuItemId: String(item.menuItemId),
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal
    }))
  }));
  return serializeCustomerProfile(user, addresses, recentOrders);
}

app.get("/api/customer/profile", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const profile = await currentCustomerProfile(req.user._id);
  if (!profile) return res.status(404).json({ error: "Your customer profile could not be found." });
  res.set("Cache-Control", "no-store");
  res.json({ profile });
}));

app.patch("/api/customer/profile", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const updates = {};
  if (req.body?.name !== undefined) {
    const name = String(req.body.name || "").trim();
    if (name.length < 1 || name.length > 100) {
      return res.status(400).json({ error: "Enter a customer name between 1 and 100 characters." });
    }
    updates.name = name;
  }
  if (req.body?.preferredLanguage !== undefined) {
    const supportedLanguages = ["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"];
    if (!supportedLanguages.includes(req.body.preferredLanguage)) {
      return res.status(400).json({ error: "Select a supported language." });
    }
    updates.preferredLanguage = req.body.preferredLanguage;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide a profile field to update." });
  const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, {
    new: true,
    runValidators: true
  });
  if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
  await writeAudit({
    user,
    action: "CUSTOMER_PROFILE_UPDATED",
    entity: "User",
    entityId: user._id,
    details: { fields: Object.keys(updates) }
  });
  const profile = await currentCustomerProfile(user._id);
  res.json({ profile });
}));

app.patch("/api/customer/preferences/language", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const supportedLanguages = ["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"];
  if (!supportedLanguages.includes(req.body.language)) {
    return res.status(400).json({ error: "Select a supported language." });
  }
  req.user.preferredLanguage = req.body.language;
  await req.user.save();
  await writeAudit({
    user: req.user,
    action: "CUSTOMER_PROFILE_UPDATED",
    entity: "User",
    entityId: req.user._id,
    details: { fields: ["preferredLanguage"] }
  });
  res.json({ language: req.user.preferredLanguage });
}));

app.patch("/api/customer/preferences/food", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const preferences = normalizeFoodPreferences(req.body?.preferences ?? req.body?.foodPreferences);
  if (preferences === null) {
    return res.status(400).json({ error: "Select supported customer food preferences." });
  }
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { foodPreferences: preferences } },
    { new: true, runValidators: true }
  );
  if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
  await writeAudit({
    user,
    action: "CUSTOMER_FOOD_PREFERENCES_UPDATED",
    entity: "User",
    entityId: user._id,
    details: { preferences }
  });
  res.json({ preferences: user.foodPreferences });
}));

app.patch("/api/customer/preferences/notifications", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const updates = {};
  for (const key of ["whatsappOrderUpdates", "whatsappPromotions"]) {
    if (req.body?.[key] !== undefined) {
      if (typeof req.body[key] !== "boolean") {
        return res.status(400).json({ error: "Notification preferences must be true or false." });
      }
      updates[`notificationPreferences.${key}`] = req.body[key];
    }
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Choose a notification preference to update." });
  const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true });
  await writeAudit({
    user,
    action: "CUSTOMER_NOTIFICATION_PREFERENCES_UPDATED",
    entity: "User",
    entityId: user._id,
    details: { updates }
  });
  res.json({ notificationPreferences: user.notificationPreferences });
}));

app.get("/api/customer/favorites", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const user = await User.findById(req.user._id).lean();
  if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
  const restaurantIds = (user.favoriteRestaurantIds || []).map(String);
  const menuItemIds = (user.favoriteMenuItemIds || []).map(String);
  const [restaurants, menuItems] = await Promise.all([
    restaurantIds.length
      ? Restaurant.find({
        _id: { $in: restaurantIds },
        status: "APPROVED",
        availability: "OPEN"
      }).select("_id name cuisine category address imageData ratingAverage ratingCount").lean()
      : [],
    menuItemIds.length
      ? MenuItem.find({
        _id: { $in: menuItemIds },
        active: true,
        availability: "AVAILABLE",
        $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
      }).select("_id restaurantId name category description price discountPrice currency imageUrl").lean()
      : []
  ]);
  const openRestaurantIds = new Set(restaurants.map((restaurant) => String(restaurant._id)));
  const menuRestaurants = menuItems.length
    ? await Restaurant.find({
      _id: { $in: menuItems.map((item) => item.restaurantId) },
      status: "APPROVED",
      availability: "OPEN"
    }).select("_id name").lean()
    : [];
  const menuRestaurantById = new Map(menuRestaurants.map((restaurant) => [String(restaurant._id), restaurant]));
  const availableMenuItems = menuItems
    .filter((item) => isMenuItemWithinAvailability(item))
    .filter((item) => menuRestaurantById.has(String(item.restaurantId)))
    .map((item) => ({
      _id: String(item._id),
      restaurantId: String(item.restaurantId),
      restaurantName: menuRestaurantById.get(String(item.restaurantId))?.name || "",
      name: item.name,
      category: item.category,
      description: item.description,
      price: item.discountPrice ?? item.price,
      currency: item.currency || "QAR",
      imageUrl: item.imageUrl || ""
    }));
  res.set("Cache-Control", "no-store");
  res.json({
    restaurants: restaurants.map((restaurant) => ({
      _id: String(restaurant._id),
      name: restaurant.name,
      cuisine: restaurant.cuisine || [],
      category: restaurant.category,
      address: restaurant.address,
      ratingAverage: restaurant.ratingAverage || 0,
      ratingCount: restaurant.ratingCount || 0
    })),
    dishes: availableMenuItems,
    favoriteRestaurantIds: restaurantIds,
    favoriteMenuItemIds: menuItemIds,
    unavailableRestaurantIds: restaurantIds.filter((id) => !openRestaurantIds.has(id)),
    unavailableMenuItemIds: menuItemIds.filter((id) =>
      !availableMenuItems.some((item) => item._id === id)
    )
  });
}));

app.post("/api/customer/favorites/restaurants/:id", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const restaurant = await Restaurant.findOne({
    _id: req.params.id,
    status: "APPROVED",
    availability: "OPEN"
  }).select("_id name").lean();
  if (!restaurant) return res.status(409).json({ error: "This restaurant is not currently available." });
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $addToSet: { favoriteRestaurantIds: restaurant._id } },
    { new: true, runValidators: true }
  );
  await writeAudit({
    user,
    action: "CUSTOMER_FAVORITE_RESTAURANT_ADDED",
    entity: "Restaurant",
    entityId: restaurant._id,
    details: { customerId: req.user._id }
  });
  res.status(201).json({ favoriteRestaurantId: String(restaurant._id) });
}));

app.delete("/api/customer/favorites/restaurants/:id", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $pull: { favoriteRestaurantIds: req.params.id } },
    { new: true, runValidators: true }
  );
  await writeAudit({
    user,
    action: "CUSTOMER_FAVORITE_RESTAURANT_REMOVED",
    entity: "Restaurant",
    entityId: req.params.id,
    details: { customerId: req.user._id }
  });
  res.json({ removedFavoriteRestaurantId: req.params.id });
}));

app.post("/api/customer/favorites/dishes/:id", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Menu item not found." });
  const item = await MenuItem.findOne({
    _id: req.params.id,
    active: true,
    availability: "AVAILABLE",
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  }).lean();
  if (!item || !isMenuItemWithinAvailability(item)) {
    return res.status(409).json({ error: "This dish is not currently available." });
  }
  const restaurant = await Restaurant.findOne({
    _id: item.restaurantId,
    status: "APPROVED",
    availability: "OPEN"
  }).select("_id").lean();
  if (!restaurant) return res.status(409).json({ error: "This dish's restaurant is not currently available." });
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $addToSet: { favoriteMenuItemIds: item._id } },
    { new: true, runValidators: true }
  );
  await writeAudit({
    user,
    action: "CUSTOMER_FAVORITE_DISH_ADDED",
    entity: "MenuItem",
    entityId: item._id,
    details: { customerId: req.user._id, restaurantId: item.restaurantId }
  });
  res.status(201).json({ favoriteMenuItemId: String(item._id) });
}));

app.delete("/api/customer/favorites/dishes/:id", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Menu item not found." });
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $pull: { favoriteMenuItemIds: req.params.id } },
    { new: true, runValidators: true }
  );
  await writeAudit({
    user,
    action: "CUSTOMER_FAVORITE_DISH_REMOVED",
    entity: "MenuItem",
    entityId: req.params.id,
    details: { customerId: req.user._id }
  });
  res.json({ removedFavoriteMenuItemId: req.params.id });
}));

app.post("/api/public/marketplace-chat", marketplaceChatRateLimit, asyncRoute(async (req, res) => {
  if (!req.is("application/json")) return res.status(415).json({ error: "Send a JSON request." });
  if (Number(req.get("content-length") || 0) > 12000) {
    return res.status(413).json({ error: "That message is too long. Please shorten it and try again." });
  }
  const messages = normalizeChatMessages(req.body?.messages);
  if (!messages) return res.status(400).json({ error: "Please send a short message about KABHI." });
  try {
    return res.json(await marketplaceSupport.answer(messages));
  } catch (error) {
    const status = Number(error.status) === 503 ? 503 : 502;
    if (status !== 503) {
      console.error("Marketplace support assistant request failed:", JSON.stringify({
        stage: error.stage || null,
        model: error.model || null,
        providerStatus: error.providerStatus || null,
        providerRequestId: error.providerRequestId || null,
        causeCode: error.cause?.code || null,
        errorName: error.name || "Error"
      }));
    }
    return res.status(status).json({
      error: status === 503
        ? error.message
        : "KABHI support chat is temporarily unavailable. Please try again shortly."
    });
  }
}));

app.get("/api/public/marketplace-chat/search", marketplaceChatRateLimit, asyncRoute(async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2 || query.length > 200) {
    return res.status(400).json({ error: "Enter a question using 2 to 200 characters." });
  }
  try {
    const results = await marketplaceSupport.search(query);
    return res.json({
      results: results.filter((result) => result.score >= 0.18)
        .map(({ title, href, excerpt }) => ({ title, href, excerpt }))
    });
  } catch (error) {
    console.error("Marketplace FAQ knowledge retrieval failed:", error.name || "Error");
    return res.status(502).json({ error: "KABHI's FAQ search is temporarily unavailable. Please try again shortly." });
  }
}));

app.post("/api/public/marketplace-leads", marketplaceLeadRateLimit, asyncRoute(async (req, res) => {
  if (!req.is("application/json")) return res.status(415).json({ error: "Send a JSON request." });
  if (Number(req.get("content-length") || 0) > 8000) {
    return res.status(413).json({ error: "Your message is too long. Please shorten it and try again." });
  }
  const validation = validateMarketplaceLead(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });

  const lead = await MarketplaceLead.create(validation.data);
  let notificationQueued = false;
  try {
    notificationQueued = await queueRestaurantEmail({
      eventType: "MARKETPLACE_LEAD_SUBMITTED",
      eventId: lead._id,
      timestamp: lead.createdAt,
      recipient: process.env.MARKETPLACE_CONTACT_EMAIL || adminNotificationEmail(),
      data: lead.toObject()
    });
  } catch (error) {
    console.error("Marketplace lead notification could not be queued:", error.name || "Error");
  }
  return res.status(201).json({ ok: true, notificationQueued });
}));

app.post("/api/public/privacy-requests", privacyRequestRateLimit, asyncRoute(async (req, res) => {
  if (!req.is("application/json")) return res.status(415).json({ error: "Send a JSON request." });
  if (Number(req.get("content-length") || 0) > 8000) {
    return res.status(413).json({ error: "Your request is too long. Please shorten it and try again." });
  }
  const validation = validatePrivacyRequest(req.body);
  if (validation.error) return res.status(400).json({ error: validation.error });

  const requestId = `KPR-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const request = await PrivacyRequest.create({ requestId, ...validation.data });
  await writeAudit({
    action: "PRIVACY_REQUEST_SUBMITTED",
    entity: "PrivacyRequest",
    entityId: request._id,
    details: { requestId, requestType: request.requestType }
  });

  try {
    await queueRestaurantEmail({
      eventType: "PRIVACY_REQUEST_SUBMITTED",
      eventId: request._id,
      timestamp: request.createdAt,
      recipient: process.env.MARKETPLACE_CONTACT_EMAIL || adminNotificationEmail(),
      data: request.toObject()
    });
  } catch (error) {
    console.error("Privacy request notification could not be queued:", error.name || "Error");
  }
  return res.status(201).json({ ok: true, requestId });
}));

app.get("/api/public/seo/index", asyncRoute(async (req, res) => {
  const type = String(req.query.type || "");
  const after = String(req.query.after || "");
  if (!["restaurants", "dishes"].includes(type)) {
    return res.status(400).json({ error: "SEO index type must be restaurants or dishes." });
  }
  if (after && !mongoose.isValidObjectId(after)) {
    return res.status(400).json({ error: "SEO index cursor is invalid." });
  }

  const pageSize = 500;
  const cursor = after ? { _id: { $gt: new mongoose.Types.ObjectId(after) } } : {};
  const eligibleRestaurantQuery = { status: "APPROVED", demo: { $ne: true } };
  const timestamp = (value) => value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString() : null;

  if (type === "restaurants") {
    const restaurants = await Restaurant.find({ ...eligibleRestaurantQuery, ...cursor })
      .select("_id name updatedAt")
      .sort({ _id: 1 })
      .limit(pageSize)
      .lean();
    const items = restaurants.map((restaurant) => ({
      id: String(restaurant._id),
      name: restaurant.name,
      updatedAt: timestamp(restaurant.updatedAt)
    }));
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res.json({ items, nextCursor: restaurants.length === pageSize ? String(restaurants[restaurants.length - 1]._id) : null });
  }

  const menuItems = await MenuItem.find({
    active: true,
    demo: { $ne: true },
    $and: [
      { $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }] },
      ...(after ? [{ _id: { $gt: new mongoose.Types.ObjectId(after) } }] : [])
    ]
  })
    .select("_id name restaurantId updatedAt")
    .sort({ _id: 1 })
    .limit(pageSize)
    .lean();
  const restaurantIds = [...new Set(menuItems.map((item) => String(item.restaurantId)))];
  const restaurants = restaurantIds.length
    ? await Restaurant.find({ ...eligibleRestaurantQuery, _id: { $in: restaurantIds } }).select("_id name").lean()
    : [];
  const restaurantById = new Map(restaurants.map((restaurant) => [String(restaurant._id), restaurant]));
  const items = menuItems.flatMap((item) => {
    const restaurant = restaurantById.get(String(item.restaurantId));
    if (!restaurant) return [];
    return [{
      id: String(item._id),
      name: item.name,
      restaurantId: String(restaurant._id),
      restaurantName: restaurant.name,
      updatedAt: timestamp(item.updatedAt)
    }];
  });
  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  return res.json({ items, nextCursor: menuItems.length === pageSize ? String(menuItems[menuItems.length - 1]._id) : null });
}));

app.get("/api/public/seo/restaurants/:id", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const restaurant = await Restaurant.findOne({ _id: req.params.id, status: "APPROVED", demo: { $ne: true } })
    .select("name hotelName cuisine description address availability category ratingAverage ratingCount preparationMinutes minOrder demo")
    .lean();
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  const items = await MenuItem.find({
    restaurantId: restaurant._id,
    active: true,
    demo: { $ne: true },
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  })
    .select("name category description price discountPrice currency foodType availability demo")
    .sort({ category: 1, name: 1 })
    .limit(100)
    .lean();
  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  return res.json({
    restaurant,
    items: items.map((item) => ({
      ...item,
      availability: isMenuItemWithinAvailability(item) ? item.availability : "UNAVAILABLE"
    }))
  });
}));

app.get("/api/public/seo/dishes/:restaurantId/:itemId", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.restaurantId) || !mongoose.isValidObjectId(req.params.itemId)) {
    return res.status(404).json({ error: "Menu item not found." });
  }
  const restaurant = await Restaurant.findOne({
    _id: req.params.restaurantId,
    status: "APPROVED",
    demo: { $ne: true }
  })
    .select("name hotelName cuisine description address availability category ratingAverage ratingCount demo")
    .lean();
  if (!restaurant) return res.status(404).json({ error: "Menu item not found." });
  const item = await MenuItem.findOne({
    _id: req.params.itemId,
    restaurantId: restaurant._id,
    active: true,
    demo: { $ne: true },
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  })
    .select("name category description price discountPrice currency foodType availability demo")
    .lean();
  if (!item) return res.status(404).json({ error: "Menu item not found." });
  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  return res.json({
    restaurant,
    item: {
      ...item,
      availability: isMenuItemWithinAvailability(item) ? item.availability : "UNAVAILABLE"
    }
  });
}));

app.get("/api/restaurants", auth(false), asyncRoute(async (req, res) => {
  const query = { status: "APPROVED" };
  if (req.query.source === "marketing") query.demo = { $ne: true };
  if (req.query.search) {
    const search = String(req.query.search).slice(0, 80);
    const parsedIntent = parseRuleBasedIntent(search);
    const searchIntent = classifySearchIntent(search, parsedIntent);
    const restaurantOnlySearch = !searchIntentAllowsMenuResults(searchIntent.type);
    const restaurantSearchTerm = searchIntent.type === "RESTAURANT_SEARCH"
      ? extractRestaurantSearchTerm(search)
      : searchIntent.type === "CUISINE_SEARCH"
        ? parsedIntent.cuisines[0] || search
        : searchIntent.type === "LOCATION_SEARCH"
          ? parsedIntent.locationQuery || ""
          : search;
    const escapedRestaurantTerm = restaurantSearchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [
      { name: { $regex: escapedRestaurantTerm, $options: "i" } },
      { hotelName: { $regex: escapedRestaurantTerm, $options: "i" } },
      { searchAliases: { $elemMatch: { $regex: escapedRestaurantTerm, $options: "i" } } },
      { searchKeywords: { $elemMatch: { $regex: escapedRestaurantTerm, $options: "i" } } },
      { cuisine: { $elemMatch: { $regex: escapedRestaurantTerm, $options: "i" } } },
      { address: { $regex: escapedRestaurantTerm, $options: "i" } }
    ];
    if (!restaurantOnlySearch) {
      const matchingItems = await MenuItem.find({
        name: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
        active: true,
        availability: "AVAILABLE",
        $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
      }).select("restaurantId availabilityWindows availabilityStart availabilityEnd").lean();
      const matchingRestaurantIds = [...new Set(matchingItems
        .filter(isMenuItemWithinAvailability)
        .map((item) => String(item.restaurantId)))];
      if (matchingRestaurantIds.length) query.$or.push({ _id: { $in: matchingRestaurantIds } });
    }
  }
  if (req.query.open === "true") query.availability = "OPEN";
  const restaurants = await Restaurant.find(query)
    .select("name hotelName cuisine description address phone latitude longitude serviceRadiusKm preparationMinutes minOrder maxOrder paymentMethods status availability category ratingAverage ratingCount demo partnerRegistrationId")
    .sort({ demo: -1, name: 1 })
    .limit(50)
    .lean();
  const partnerRestaurantIds = restaurants
    .filter((restaurant) => restaurant.partnerRegistrationId && restaurant.availability === "OPEN")
    .map((restaurant) => restaurant._id);
  const partnerMenuItems = partnerRestaurantIds.length
    ? await MenuItem.find({
      restaurantId: { $in: partnerRestaurantIds },
      active: true,
      availability: "AVAILABLE",
      $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
    }).select("restaurantId availabilityWindows availabilityStart availabilityEnd").lean()
    : [];
  const partnerRestaurantsWithMenus = new Set(partnerMenuItems
    .filter(isMenuItemWithinAvailability)
    .map((item) => String(item.restaurantId)));
  const activatedPartnerRegistrations = partnerRestaurantIds.length
    ? await RestaurantRegistration.find({
      restaurantId: { $in: partnerRestaurantIds },
      status: "APPROVED",
      activatedAt: { $ne: null }
    }).select("restaurantId details.paymentMethods").sort({ updatedAt: -1 }).lean()
    : [];
  const activatedPartnerRestaurantIds = new Set(activatedPartnerRegistrations.map((registration) => String(registration.restaurantId)));
  const paymentMethodsByRestaurantId = new Map();
  for (const restaurant of restaurants) {
    const methods = restaurant.paymentMethods;
    paymentMethodsByRestaurantId.set(String(restaurant._id), Array.isArray(methods) && methods.length
      ? methods.filter((method) => PAYMENT_METHODS.includes(method))
      : ["CASH_TO_RESTAURANT"]);
  }
  for (const registration of activatedPartnerRegistrations) {
    const id = String(registration.restaurantId);
    const methods = registration.details?.paymentMethods;
    const registeredMethods = Array.isArray(methods)
      ? methods.filter((method) => PAYMENT_METHODS.includes(method))
      : [];
    if (registeredMethods.length) paymentMethodsByRestaurantId.set(id, registeredMethods);
  }
  const customerRestaurants = restaurants.filter((restaurant) =>
    !restaurant.partnerRegistrationId ||
    (restaurant.availability === "OPEN" &&
      partnerRestaurantsWithMenus.has(String(restaurant._id)) &&
      activatedPartnerRestaurantIds.has(String(restaurant._id)))
  );
  const ratingSummaries = await restaurantRatingSummaries(customerRestaurants.map((restaurant) => restaurant._id));
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const locationProvided = req.query.lat !== undefined || req.query.lng !== undefined;
  if (locationProvided && (!isValidCoordinate(lat, -90, 90) || !isValidCoordinate(lng, -180, 180))) {
    return res.status(400).json({ error: "Provide valid latitude and longitude." });
  }
  const result = customerRestaurants.map((restaurant) => {
    let distanceKm = null;
    let eligible = true;
    if (locationProvided && restaurant.latitude !== null && restaurant.latitude !== undefined &&
        restaurant.longitude !== null && restaurant.longitude !== undefined &&
        isValidServiceRadius(restaurant.serviceRadiusKm)) {
      distanceKm = roundMoney(haversineKm(lat, lng, restaurant.latitude, restaurant.longitude));
      eligible = isWithinServiceArea(lat, lng, restaurant.latitude, restaurant.longitude, restaurant.serviceRadiusKm);
    } else if (locationProvided) {
      eligible = false;
    }
    const ratingSummary = ratingSummaries.get(String(restaurant._id)) || { average: 0, count: 0 };
    const { partnerRegistrationId, ...publicRestaurant } = restaurant;
    return {
      ...publicRestaurant,
      paymentMethods: paymentMethodsByRestaurantId.get(String(restaurant._id)) || ["CASH_TO_RESTAURANT"],
      phone: req.user ? restaurant.phone : maskPhone(restaurant.phone),
      ratingAverage: ratingSummary.average,
      ratingCount: ratingSummary.count,
      distanceKm,
      eligible
    };
  });
  const eligibleOnly = req.query.eligible === "true" || locationProvided;
  const now = new Date();
  const [promotions, advertisements] = await Promise.all([
    Promotion.find({ active: true, status: { $in: ["APPROVED", null] }, startsAt: { $lte: now }, $or: [{ endsAt: null }, { endsAt: { $gte: now } }] })
      .select("restaurantId code title description promotionType discountType discountValue minimumOrder maximumDiscount startsAt endsAt activeDays startTime endTime priority featured sponsored status")
      .limit(10)
      .lean(),
    Advertisement.find({ active: true, placement: "HOME_BANNER", startsAt: { $lte: now }, $or: [{ endsAt: null }, { endsAt: { $gte: now } }] }).sort({ priority: -1 }).limit(3).lean()
  ]);
  if (advertisements.length && req.query.source !== "marketing") {
    await AdvertisementEvent.insertMany(advertisements.map((advertisement) => ({ advertisementId: advertisement._id, eventType: "IMPRESSION" })));
  }
  const visibleRestaurants = eligibleOnly ? result.filter((item) => item.eligible) : result;
  if (locationProvided) visibleRestaurants.sort((left, right) => left.distanceKm - right.distanceKm);
  res.json({ restaurants: visibleRestaurants, promotions, advertisements });
}));

app.get("/api/public/marketplace/stats", asyncRoute(async (_req, res) => {
  const candidates = await Restaurant.find({ status: "APPROVED", demo: { $ne: true } })
    .select("_id partnerRegistrationId availability")
    .lean();
  const partnerCandidates = candidates.filter((restaurant) => restaurant.partnerRegistrationId && restaurant.availability === "OPEN");
  const partnerIds = partnerCandidates.map((restaurant) => restaurant._id);
  const candidateIds = candidates.map((restaurant) => restaurant._id);
  const [registrations, menuItems] = await Promise.all([
    partnerIds.length
      ? RestaurantRegistration.find({
        restaurantId: { $in: partnerIds },
        status: "APPROVED",
        activatedAt: { $ne: null }
      }).select("restaurantId").lean()
      : [],
    candidateIds.length
      ? MenuItem.find({
        restaurantId: { $in: candidateIds },
        active: true,
        availability: "AVAILABLE",
        $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
      }).select("restaurantId availabilityWindows availabilityStart availabilityEnd").lean()
      : []
  ]);
  const restaurantsWithMenus = new Set(menuItems
    .filter(isMenuItemWithinAvailability)
    .map((item) => String(item.restaurantId)));
  const activatedIds = new Set(registrations.map((registration) => String(registration.restaurantId)));
  const visibleRestaurants = candidates.filter((restaurant) =>
    !restaurant.partnerRegistrationId ||
    (restaurant.availability === "OPEN" &&
      restaurantsWithMenus.has(String(restaurant._id)) &&
      activatedIds.has(String(restaurant._id)))
  );
  const visibleIds = new Set(visibleRestaurants.map((restaurant) => String(restaurant._id)));
  const availableDishes = menuItems.filter((item) =>
    visibleIds.has(String(item.restaurantId)) && isMenuItemWithinAvailability(item)
  );
  const ratings = await restaurantRatingSummaries(visibleRestaurants.map((restaurant) => restaurant._id));
  const reviewCount = [...ratings.values()].reduce((total, rating) => total + rating.count, 0);
  const weightedRating = [...ratings.values()].reduce((total, rating) => total + rating.average * rating.count, 0);

  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json({
    restaurantCount: visibleRestaurants.length,
    dishCount: availableDishes.length,
    reviewCount,
    averageRating: reviewCount ? Math.round((weightedRating / reviewCount) * 10) / 10 : null
  });
}));

app.post("/api/ai/food-assistant", aiAssistantRateLimit, auth(false), asyncRoute(async (req, res) => {
  if (req.user && req.user.role !== "CUSTOMER") {
    return res.status(403).json({ error: "Food recommendations are available to customers." });
  }
  const originalQuery = typeof req.body?.query === "string" ? req.body.query.trim() : "";
  if (!originalQuery || originalQuery.length > 500) {
    return res.status(400).json({ error: "Enter a food request containing 1 to 500 characters." });
  }
  const requestedLanguage = req.user?.preferredLanguage || req.body?.language || "en";
  const detectedLanguage = detectLanguage(originalQuery, requestedLanguage);
  const translation = await searchTranslationService.translateToEnglish(originalQuery, detectedLanguage);
  const searchTelemetry = buildSearchTelemetry(originalQuery, {
    language: req.user?.preferredLanguage || req.body?.language,
    source: req.body?.source,
    userAgent: req.get("user-agent"),
    translatedQuery: translation.text
  });
  const normalizedQuery = normalizeAssistantQuery(translation.text);
  let query = normalizedQuery;
  const hasRestaurantContext = req.body?.restaurantContextId !== undefined &&
    req.body.restaurantContextId !== null &&
    req.body.restaurantContextId !== "";
  let restaurantContextId = hasRestaurantContext && mongoose.isValidObjectId(req.body.restaurantContextId)
    ? req.body.restaurantContextId
    : null;
  if (hasRestaurantContext && !restaurantContextId) {
    return res.status(400).json({ error: "Provide a valid restaurant context." });
  }
  const hasLatitude = req.body?.latitude !== undefined && req.body.latitude !== null && req.body.latitude !== "";
  const hasLongitude = req.body?.longitude !== undefined && req.body.longitude !== null && req.body.longitude !== "";
  const latitude = hasLatitude ? Number(req.body.latitude) : null;
  const longitude = hasLongitude ? Number(req.body.longitude) : null;
  if ((latitude === null) !== (longitude === null) ||
      (latitude !== null && (!isValidCoordinate(latitude, -90, 90) || !isValidCoordinate(longitude, -180, 180)))) {
    return res.status(400).json({ error: "Provide both valid latitude and longitude coordinates, or neither." });
  }
  const submittedConversationId = req.body?.conversationId;
  if (submittedConversationId !== undefined && submittedConversationId !== null &&
      (typeof submittedConversationId !== "string" || (submittedConversationId !== "" && !/^[a-f0-9]{64}$/i.test(submittedConversationId)))) {
    return res.status(400).json({ error: "Provide a valid conversation identifier." });
  }
  const useConversationMemory = req.body?.conversationMode === true || Boolean(submittedConversationId);
  const conversation = useConversationMemory && submittedConversationId
    ? await AiConversation.findOne({ conversationId: submittedConversationId }).exec()
    : null;
  const customerId = req.user?.role === "CUSTOMER" ? req.user._id : null;
  if (conversation && !canAccessConversation(conversation, customerId)) {
    return res.status(404).json({ error: "Conversation not found." });
  }
  const conversationId = useConversationMemory ? conversation?.conversationId || createConversationId() : "";
  const previousContext = conversation?.context?.toObject?.() || conversation?.context || {};
  const conversationHistory = Array.isArray(req.body?.conversationHistory)
    ? req.body.conversationHistory
      .slice(-6)
      .filter((message) =>
        message && ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
      )
      .map((message) => ({
        role: message.role,
        content: message.content.trim().slice(0, 500)
      }))
    : [];
  const assistantUsage = { inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 };
  let assistantModel = "rule-based";
  let assistantIntent = null;
  let latestOpenAiResponseId = conversation?.openAiResponseId || null;
  if (useConversationMemory && process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "YOUR_OPENAI_API_KEY") {
    const intentResult = await runTrackedAiTask(req, "food_assistant", "food_assistant_intent", {
      originalQuery,
      normalizedQuery,
      conversationHistory,
      conversationContext: {
        latestNormalizedQuery: conversation?.latestNormalizedQuery || "",
        currentIntent: previousContext.currentIntent || "",
        filters: previousContext.filters || {},
        lastResults: {
          type: previousContext.lastResults?.type || "",
          results: (previousContext.lastResults?.results || []).slice(0, 20)
        },
        selectedRestaurantId: previousContext.selectedRestaurantId ? String(previousContext.selectedRestaurantId) : null
      }
    }, { previousResponseId: latestOpenAiResponseId });
    assistantIntent = validateAssistantIntent(intentResult.result);
    if (!assistantIntent) {
      throw new AiServiceError("The AI service returned an invalid assistant intent.", 502, "INVALID_RESPONSE");
    }
    latestOpenAiResponseId = intentResult.responseId || latestOpenAiResponseId;
    assistantModel = intentResult.model;
    assistantUsage.inputTokens += intentResult.usage.inputTokens || 0;
    assistantUsage.outputTokens += intentResult.usage.outputTokens || 0;
    if (assistantUsage.estimatedCostUsd !== null) {
      assistantUsage.estimatedCostUsd = intentResult.usage.estimatedCostUsd === null
        ? null
        : assistantUsage.estimatedCostUsd + intentResult.usage.estimatedCostUsd;
    }
  }
  const conversationTurn = resolveConversationTurn(normalizedQuery, previousContext, restaurantContextId, assistantIntent);
  query = conversationTurn.query;
  restaurantContextId = conversationTurn.restaurantContextId;
  if (conversationTurn.clarification) {
    logFoodAssistantSearch({
      originalQuery,
      normalizedQuery,
      assistantIntent,
      usedPreviousResults: conversationTurn.contextualized,
      filters: {},
      selectedResult: null
    });
    if (useConversationMemory) {
      await persistAiConversation({
        conversationId,
        customerId,
        context: previousContext,
        latestNormalizedQuery: normalizedQuery,
        openAiResponseId: latestOpenAiResponseId
      });
    }
    return res.json({
      conversationId,
      reply: conversationTurn.clarification,
      searchId: "",
      searchIntent: { type: "CLARIFICATION_REQUIRED", confidence: 1, entity: "", source: "CONVERSATION_CONTEXT", matchType: "NONE" },
      suggestedAlternatives: [],
      restaurantMatchType: "NONE",
      matchingItemCount: 0,
      matchingRestaurantCount: 0,
      intent: {
        keywords: previousContext.filters?.keywords || [],
        cuisines: previousContext.filters?.cuisines || [],
        minPrice: previousContext.filters?.minPrice ?? null,
        maxPrice: previousContext.filters?.maxPrice ?? null,
        dietaryTerms: previousContext.filters?.dietaryTerms || [],
        mealTime: previousContext.filters?.mealTime || null,
        locationQuery: previousContext.filters?.locationQuery || null,
        peopleCount: null
      },
      recommendations: [],
      popularChoices: [],
      restaurants: [],
      promotions: [],
      relatedSearches: [],
      limitations: [],
      usage: assistantUsage
    });
  }

  if (req.user?.role === "CUSTOMER" && isPreviousOrderQuery(normalizedQuery)) {
    const recentOrders = await Order.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    const previousOrderMatch = findPreviousOrder(recentOrders, normalizedQuery);
    const previousOrder = previousOrderMatch.order;
    if (previousOrderMatch.ambiguous) {
      return res.json({
        conversationId,
        reply: "I found more than one matching previous order. Which one would you like to view?",
        searchId: "",
        searchIntent: { type: "FOOD_SEARCH", confidence: 1, entity: "", source: "CUSTOMER_ORDER_HISTORY", matchType: "NONE" },
        suggestedAlternatives: [],
        restaurantMatchType: "NONE",
        matchingItemCount: 0,
        matchingRestaurantCount: 0,
        intent: parseRuleBasedIntent(normalizedQuery),
        recommendations: [],
        popularChoices: [],
        restaurants: [],
        promotions: [],
        relatedSearches: [],
        limitations: [],
        usage: assistantUsage
      });
    }
    if (!previousOrder) {
      return res.json({
        conversationId,
        reply: "I couldn't find a matching previous order in your account.",
        searchId: "",
        searchIntent: { type: "FOOD_SEARCH", confidence: 1, entity: "", source: "CUSTOMER_ORDER_HISTORY", matchType: "NONE" },
        suggestedAlternatives: [],
        restaurantMatchType: "NONE",
        matchingItemCount: 0,
        matchingRestaurantCount: 0,
        intent: parseRuleBasedIntent(normalizedQuery),
        recommendations: [],
        popularChoices: [],
        restaurants: [],
        promotions: [],
        relatedSearches: [],
        limitations: [],
        usage: assistantUsage
      });
    }
    const serializedPreviousOrder = {
      _id: String(previousOrder._id),
      reference: previousOrder.reference,
      restaurantId: String(previousOrder.restaurantId),
      restaurantName: previousOrder.restaurantName,
      createdAt: previousOrder.createdAt,
      status: previousOrder.status,
      total: previousOrder.total,
      currency: previousOrder.currency,
      items: (previousOrder.items || []).map((item) => ({
        menuItemId: String(item.menuItemId),
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal
      }))
    };
    const itemSummary = serializedPreviousOrder.items
      .slice(0, 4)
      .map((item) => `${item.quantity} × ${item.name}`)
      .join(", ");
    return res.json({
      conversationId,
      reply: `I found your previous order ${serializedPreviousOrder.reference} from ${serializedPreviousOrder.restaurantName}: ${itemSummary}.`,
      searchId: "",
      searchIntent: { type: "FOOD_SEARCH", confidence: 1, entity: "", source: "CUSTOMER_ORDER_HISTORY", matchType: "CATALOG" },
      suggestedAlternatives: ["View order", "Order again"],
      restaurantMatchType: "CATALOG",
      matchingItemCount: serializedPreviousOrder.items.length,
      matchingRestaurantCount: 1,
      intent: parseRuleBasedIntent(normalizedQuery),
      previousOrder: serializedPreviousOrder,
      recommendations: [],
      popularChoices: [],
      restaurants: [],
      promotions: [],
      relatedSearches: [],
      limitations: [],
      summary: {
        understood: "previous customer order",
        matchingItemCount: serializedPreviousOrder.items.length,
        matchingRestaurantCount: 1,
        topMatches: [serializedPreviousOrder.restaurantName],
        reasons: ["Authenticated customer order history"]
      },
      usage: assistantUsage
    });
  }

  if (["MENU_ITEM_COMPARISON", "RESTAURANT_CHEAPEST_COMPARISON"].includes(conversationTurn.action)) {
    const comparisonResults = await loadPreviousPriceResults({
      context: previousContext,
      action: conversationTurn.action,
      latitude,
      longitude
    });
    const records = comparisonResults.map(({ record }) => record);
    const selected = comparisonResults[0] || null;
    const restaurantsInResults = [...new Map(comparisonResults.map(({ restaurant }) =>
      [String(restaurant._id), restaurant]
    )).values()];
    const publicRestaurants = restaurantsInResults.slice(0, 5).map((restaurant) => ({
      _id: String(restaurant._id),
      name: restaurant.name,
      cuisine: restaurant.cuisine || [],
      address: restaurant.address,
      category: restaurant.category || "Restaurant",
      availability: restaurant.availability,
      preparationMinutes: restaurant.preparationMinutes,
      ratingAverage: restaurant.ratingAverage || 0,
      ratingCount: restaurant.ratingCount || 0,
      distanceKm: latitude !== null
        ? roundMoney(haversineKm(latitude, longitude, restaurant.latitude, restaurant.longitude))
        : null
    }));
    const recommendation = selected ? {
      item: {
        _id: String(selected.item._id),
        name: selected.item.name,
        category: selected.item.category || "",
        description: selected.item.description || "",
        price: selected.record.price,
        currency: selected.record.currency,
        imageUrl: selected.item.imageUrl || ""
      },
      relevanceScore: 100,
      ...confidenceBand(100),
      relevanceReasons: ["Lowest current price among the previous results"],
      restaurant: {
        _id: String(selected.restaurant._id),
        name: selected.restaurant.name,
        cuisine: selected.restaurant.cuisine || [],
        description: "",
        address: selected.restaurant.address,
        latitude: selected.restaurant.latitude,
        longitude: selected.restaurant.longitude,
        serviceRadiusKm: selected.restaurant.serviceRadiusKm,
        category: selected.restaurant.category || "Restaurant",
        preparationMinutes: selected.restaurant.preparationMinutes,
        minOrder: 0,
        maxOrder: 1000,
        status: selected.restaurant.status,
        availability: selected.restaurant.availability,
        availabilityStart: "",
        availabilityEnd: "",
        distanceKm: latitude !== null
          ? roundMoney(haversineKm(latitude, longitude, selected.restaurant.latitude, selected.restaurant.longitude))
          : null,
        ratingAverage: selected.restaurant.ratingAverage || 0,
        ratingCount: selected.restaurant.ratingCount || 0
      }
    } : null;
    const reply = describeCheapestResults(records, normalizedQuery, {
      restaurantMode: conversationTurn.action === "RESTAURANT_CHEAPEST_COMPARISON",
      contextTerms: [
        ...(previousContext.filters?.cuisines || []),
        ...(previousContext.filters?.keywords || [])
      ]
    });
    logFoodAssistantSearch({
      originalQuery,
      normalizedQuery,
      assistantIntent,
      usedPreviousResults: true,
      filters: {
        foodItem: previousContext.filters?.keywords?.join(" ") || null,
        cuisine: previousContext.filters?.cuisines?.join(" ") || null,
        location: previousContext.filters?.locationQuery || null,
        sortBy: "price_ascending",
        openNow: true
      },
      selectedResult: selected?.record || null
    });
    if (useConversationMemory) {
      await persistAiConversation({
        conversationId,
        customerId,
        context: previousContext,
        latestNormalizedQuery: normalizedQuery,
        openAiResponseId: latestOpenAiResponseId
      });
    }
    return res.json({
      conversationId,
      reply,
      deliveryAvailabilityChecked: latitude !== null,
      searchId: "",
      searchIntent: {
        type: "MENU_ITEM_SEARCH",
        confidence: assistantIntent?.confidence || 1,
        entity: "",
        source: "CONVERSATION_CONTEXT",
        matchType: "CATALOG"
      },
      suggestedAlternatives: selected
        ? ["Show more matching options", "Find another restaurant", "Show current offers"]
        : ["Search Arabic mixed grill", "Show popular restaurants", "Current offers"],
      restaurantMatchType: "CATALOG",
      matchingItemCount: comparisonResults.length,
      matchingRestaurantCount: restaurantsInResults.length,
      intent: {
        keywords: previousContext.filters?.keywords || [],
        cuisines: previousContext.filters?.cuisines || [],
        minPrice: previousContext.filters?.minPrice ?? null,
        maxPrice: previousContext.filters?.maxPrice ?? null,
        dietaryTerms: previousContext.filters?.dietaryTerms || [],
        mealTime: previousContext.filters?.mealTime || null,
        locationQuery: previousContext.filters?.locationQuery || null,
        peopleCount: null,
        valueMode: "VALUE"
      },
      recommendations: recommendation ? [recommendation] : [],
      popularChoices: [],
      restaurants: publicRestaurants,
      promotions: [],
      relatedSearches: [],
      limitations: [],
      usage: assistantUsage
    });
  }

  const searchStartedAt = Date.now();
  const qatarHour = Number(new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Qatar",
    hour: "2-digit",
    hourCycle: "h23"
  }).format(new Date()));
  const timeOfDay = qatarHour < 11 ? "morning" : qatarHour < 16 ? "afternoon" : "evening";
  const ruleIntent = parseRuleBasedIntent(query);
  const initialSearchIntent = classifySearchIntent(query, ruleIntent);
  const useAiForFilters = shouldUseFoodIntentAi(ruleIntent, initialSearchIntent, query);
  let recentOrders = [];
  let historyRestaurants = [];
  let rawIntent = {
    keywords: assistantIntent?.food_item && !ruleIntent.keywords.length ? [assistantIntent.food_item] : [],
    cuisines: assistantIntent?.cuisine ? [assistantIntent.cuisine] : [],
    locationQuery: assistantIntent?.location || null,
    dietaryTerms: [],
    mealTime: null,
    peopleCount: null
  };
  if (useAiForFilters) {
    if (req.user?.role === "CUSTOMER") {
      recentOrders = await Order.find({ customerId: req.user._id })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("restaurantId restaurantName items.name")
        .lean();
    }
    const historyRestaurantIds = [...new Set(recentOrders.map((order) => String(order.restaurantId)))];
    historyRestaurants = historyRestaurantIds.length
      ? await Restaurant.find({ _id: { $in: historyRestaurantIds } }).select("cuisine").lean()
      : [];
    const filterResult = await runTrackedAiTask(req, "food_assistant", "food_intent", {
      query,
      conversationHistory,
      conversationContext: {
        currentIntent: previousContext.currentIntent || "",
        filters: previousContext.filters || {},
        lastResults: {
          type: previousContext.lastResults?.type || "",
          restaurantIds: (previousContext.lastResults?.restaurantIds || []).map(String),
          menuItemIds: (previousContext.lastResults?.menuItemIds || []).map(String)
        },
        selectedRestaurantId: previousContext.selectedRestaurantId ? String(previousContext.selectedRestaurantId) : null
      },
      qatarTimeOfDay: timeOfDay,
      recentOrderContext: recentOrders.map((order) => ({
        restaurant: order.restaurantName,
        dishes: (order.items || []).slice(0, 8).map((item) => item.name)
      })),
      previouslyOrderedCuisines: historyRestaurants.flatMap((restaurant) => restaurant.cuisine || []).slice(0, 12)
    }, { previousResponseId: latestOpenAiResponseId });
    latestOpenAiResponseId = filterResult.responseId || latestOpenAiResponseId;
    assistantModel = filterResult.model;
    addAiUsage(assistantUsage, filterResult);
    const filterIntent = filterResult.result;
    if (!filterIntent || typeof filterIntent !== "object" ||
        !Array.isArray(filterIntent.keywords) || !Array.isArray(filterIntent.cuisines) ||
        !Array.isArray(filterIntent.dietaryTerms) ||
        !(MEAL_TYPES.includes(filterIntent.mealTime) || filterIntent.mealTime === null) ||
        (typeof filterIntent.locationQuery !== "string" && filterIntent.locationQuery !== null)) {
      throw new AiServiceError("The AI service returned invalid food-search filters.", 502, "INVALID_RESPONSE");
    }
    rawIntent = {
      ...filterIntent,
      keywords: [...rawIntent.keywords, ...filterIntent.keywords],
      cuisines: filterIntent.cuisines.length ? filterIntent.cuisines : rawIntent.cuisines,
      locationQuery: filterIntent.locationQuery || rawIntent.locationQuery
    };
  }
  const intent = mergeSearchIntent(query, rawIntent);
  const assistantResult = { model: assistantModel, usage: assistantUsage };
  const detectedSearchIntent = classifySearchIntent(query, intent, assistantModel !== "rule-based");
  let searchIntent = detectedSearchIntent.confidence >= 0.6
    ? detectedSearchIntent
    : { ...detectedSearchIntent, type: "FUZZY_SEARCH" };
  if (isCheapestQuery(normalizedQuery) && !conversationTurn.contextualized) {
    searchIntent = { ...searchIntent, type: "MENU_ITEM_SEARCH", source: "PRICE_SORT" };
  }
  const keywords = intent.keywords;
  const cuisines = intent.cuisines;
  const restaurantListingIntent = !searchIntentAllowsMenuResults(searchIntent.type) && !keywords.length;
  const minPrice = intent.minPrice;
  const maxPrice = intent.maxPrice;
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    throw new AiServiceError("The AI service returned an inconsistent price range.", 502, "INVALID_RESPONSE");
  }
  const peopleCount = intent.peopleCount;
  const dietaryTerms = intent.dietaryTerms.filter((value) => DIETARY_TERMS.includes(value));
  const mealTime = MEAL_TYPES.includes(intent.mealTime) ? intent.mealTime : null;
  const locationQuery = intent.locationQuery;
  const restaurantNameSearch = ["RESTAURANT_SEARCH", "FUZZY_SEARCH"].includes(searchIntent.type);
  if (latitude === null && requiresDeliveryLocation(query, intent, searchIntent)) {
    const pendingLocationSearch = buildPendingLocationSearch(intent, searchIntent);
    const pendingContext = {
      ...previousContext,
      pendingLocationSearch
    };
    if (useConversationMemory) {
      await persistAiConversation({
        conversationId,
        customerId,
        context: pendingContext,
        latestNormalizedQuery: normalizedQuery,
        openAiResponseId: latestOpenAiResponseId
      });
    }
    return res.json({
      conversationId,
      reply: "Sure! Where would you like it delivered?",
      locationRequired: true,
      deliveryAvailabilityChecked: false,
      pendingSearch: pendingLocationSearch,
      searchId: "",
      searchIntent: { ...searchIntent, matchType: "NONE" },
      suggestedAlternatives: [],
      restaurantMatchType: "NONE",
      matchingItemCount: 0,
      matchingRestaurantCount: 0,
      summary: {
        understood: searchIntent.entity || searchIntent.type.replaceAll("_", " ").toLowerCase(),
        matchingItemCount: 0,
        matchingRestaurantCount: 0,
        topMatches: [],
        reasons: []
      },
      intent: {
        keywords,
        cuisines,
        minPrice,
        maxPrice,
        dietaryTerms,
        mealTime,
        locationQuery: locationQuery || null,
        peopleCount
      },
      recommendations: [],
      popularChoices: [],
      restaurants: [],
      promotions: [],
      relatedSearches: [],
      limitations: ["Select a delivery location to verify restaurant delivery coverage."],
      usage: assistantUsage
    });
  }
  let openNowRequested = /\b(?:open now|currently open|open restaurants)\b/.test(normalizeFoodText(query));
  const restaurantSearchTerm = assistantIntent?.restaurant ||
    (restaurantNameSearch ? extractRestaurantSearchTerm(query) : "");
  const restaurantScopeIds = conversationTurn.restaurantIdsFilter.filter(mongoose.isValidObjectId);
  const restaurantIdConstraint = restaurantContextId
    ? { _id: restaurantContextId }
    : restaurantScopeIds.length
      ? { _id: { $in: restaurantScopeIds } }
      : {};
  const excludedRestaurantIds = conversationTurn.action === "RESTAURANT_ALTERNATIVES"
    ? new Set(conversationTurn.excludedRestaurantIds)
    : new Set();
  const excludedMenuItemIds = new Set(conversationTurn.excludedMenuItemIds.filter(mongoose.isValidObjectId));
  const menuItemIdsFilter = conversationTurn.menuItemIdsFilter.filter(mongoose.isValidObjectId);
  let restaurantDocuments = null;
  if (assistantIntent &&
      !assistantIntent.uses_previous_results &&
      assistantIntent.intent !== "clarification" &&
      !conversationTurn.contextualized &&
      process.env.OPENAI_API_KEY &&
      process.env.OPENAI_API_KEY !== "YOUR_OPENAI_API_KEY") {
    const proposedArguments = buildRestaurantSearchArguments(assistantIntent, query, {
      foodItem: keywords.join(" ") || null,
      cuisine: cuisines[0] || null,
      location: locationQuery || null,
      restaurant: restaurantSearchTerm || null,
      openNow: openNowRequested || !restaurantListingIntent
    });
    const toolResult = await runTrackedAiTask(req, "food_assistant", "food_restaurant_tool", {
      query: normalizedQuery,
      extractedIntent: assistantIntent,
      searchFilters: proposedArguments
    });
    const returnedArguments = validateRestaurantSearchArguments(toolResult.result);
    if (!returnedArguments) {
      throw new AiServiceError("The AI service returned invalid restaurant-search arguments.", 502, "INVALID_TOOL_ARGUMENTS");
    }
    const effectiveArguments = validateRestaurantSearchArguments({
      ...returnedArguments,
      food_item: assistantIntent.food_item || returnedArguments.food_item || (keywords.join(" ") || null),
      cuisine: assistantIntent.cuisine || returnedArguments.cuisine || (cuisines[0] || null),
      location: assistantIntent.location || returnedArguments.location || locationQuery || null,
      restaurant: assistantIntent.restaurant || returnedArguments.restaurant || restaurantSearchTerm || null,
      open_now: openNowRequested || !restaurantListingIntent,
      currency: "QAR",
      limit: Math.min(returnedArguments.limit, 50)
    });
    if (!effectiveArguments) {
      throw new AiServiceError("The AI service returned invalid restaurant-search arguments.", 502, "INVALID_TOOL_ARGUMENTS");
    }
    openNowRequested = effectiveArguments.open_now;
    restaurantDocuments = await searchRestaurantsTool(effectiveArguments);
    assistantModel = toolResult.model;
    addAiUsage(assistantUsage, toolResult);
  }
  const restaurantProjection = "name hotelName searchAliases searchKeywords cuisine description address latitude longitude serviceRadiusKm category preparationMinutes minOrder maxOrder status availability ratingAverage ratingCount partnerRegistrationId";
  if (restaurantDocuments === null && restaurantNameSearch && restaurantSearchTerm) {
    restaurantDocuments = await Restaurant.find({
      status: "APPROVED",
      ...restaurantIdConstraint,
      $text: { $search: restaurantSearchTerm }
    })
      .select(restaurantProjection)
      .sort({ score: { $meta: "textScore" }, ratingAverage: -1, ratingCount: -1 })
      .limit(200)
      .lean();
    if (!restaurantDocuments.length && !restaurantContextId && !restaurantScopeIds.length) {
      restaurantDocuments = await Restaurant.find({ status: "APPROVED" })
        .select(restaurantProjection)
        .sort({ ratingAverage: -1, ratingCount: -1, name: 1 })
        .limit(500)
        .lean();
    }
  } else if (restaurantDocuments === null) {
    restaurantDocuments = await Restaurant.find({
      status: "APPROVED",
      ...restaurantIdConstraint,
      ...(openNowRequested || !restaurantListingIntent ? { availability: "OPEN" } : {})
    })
      .select(restaurantProjection)
      .sort({ ratingAverage: -1, ratingCount: -1, name: 1 })
      .limit(restaurantNameSearch ? 500 : 200)
      .lean();
  }
  const partnerRestaurantIds = restaurantDocuments
    .filter((restaurant) => restaurant.partnerRegistrationId)
    .map((restaurant) => restaurant._id);
  const [partnerMenuItems, approvedPartnerRegistrations] = partnerRestaurantIds.length
    ? await Promise.all([
      MenuItem.find({
        restaurantId: { $in: partnerRestaurantIds },
        active: true,
        availability: "AVAILABLE",
        $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
      }).select("restaurantId availabilityWindows availabilityStart availabilityEnd").lean(),
      RestaurantRegistration.find({
        restaurantId: { $in: partnerRestaurantIds },
        status: "APPROVED",
        activatedAt: { $ne: null }
      }).select("restaurantId").sort({ updatedAt: -1 }).lean()
    ])
    : [[], []];
  const partnersWithAvailableMenus = new Set(partnerMenuItems
    .filter(isMenuItemWithinAvailability)
    .map((item) => String(item.restaurantId)));
  const activatedPartnerIds = new Set(approvedPartnerRegistrations.map((registration) => String(registration.restaurantId)));
  const publicRestaurantDocuments = restaurantDocuments.filter((restaurant) =>
    (!restaurant.partnerRegistrationId ||
    (restaurant.availability === "OPEN" &&
      partnersWithAvailableMenus.has(String(restaurant._id)) &&
      activatedPartnerIds.has(String(restaurant._id)))) &&
    !excludedRestaurantIds.has(String(restaurant._id))
  );
  const restaurants = publicRestaurantDocuments.filter((restaurant) => {
    if (openNowRequested && restaurant.availability !== "OPEN") return false;
    if (latitude !== null) {
      if (restaurant.latitude == null || restaurant.longitude == null ||
          !isValidServiceRadius(restaurant.serviceRadiusKm) ||
          !isWithinServiceArea(latitude, longitude, restaurant.latitude, restaurant.longitude, restaurant.serviceRadiusKm)) return false;
    }
    if (locationQuery && !`${restaurant.name} ${restaurant.address}`.toLowerCase().includes(locationQuery.toLowerCase())) return false;
    return !cuisines.length || (restaurant.cuisine || []).some((cuisine) =>
      typeof cuisine === "string" && cuisine.trim() &&
      cuisines.some((requested) =>
        cuisine.toLowerCase().includes(requested.toLowerCase()) ||
        requested.toLowerCase().includes(cuisine.toLowerCase())
      )
    );
  });
  if (latitude !== null) {
    for (const restaurant of restaurants) {
      restaurant.distanceKm = roundMoney(haversineKm(latitude, longitude, restaurant.latitude, restaurant.longitude));
    }
  }
  const restaurantById = new Map(restaurants.map((restaurant) => [String(restaurant._id), restaurant]));
  if (restaurantListingIntent) {
    const rankedRestaurantMatches = ["RESTAURANT_SEARCH", "FUZZY_SEARCH"].includes(searchIntent.type)
      ? searchQualityV2Enabled
        ? resolveRestaurantEntity(restaurants, query, restaurants.length || 5)
        : rankRestaurantMatches(restaurants, query, restaurants.length || 5)
      : [...restaurants]
        .sort((left, right) =>
          (latitude !== null ? left.distanceKm - right.distanceKm : 0) ||
          (right.ratingAverage || 0) - (left.ratingAverage || 0) ||
          (right.ratingCount || 0) - (left.ratingCount || 0) ||
          String(left.name || "").localeCompare(String(right.name || ""))
        )
        .map((restaurant) => ({ restaurant, score: 100, matchType: "CATALOG" }));
    const matchingRestaurantCount = rankedRestaurantMatches.length;
    const selectedMatches = rankedRestaurantMatches.slice(0, 5);
    const restaurantResults = selectedMatches.map(({ restaurant }) => restaurant);
    const restaurantMatchType = selectedMatches[0]?.matchType || "NONE";
    const publicRestaurantResults = selectedMatches.map((match) => {
      const { restaurant } = match;
      const { partnerRegistrationId, searchAliases, searchKeywords, ...publicRestaurant } = restaurant;
      return {
        ...publicRestaurant,
        _id: String(publicRestaurant._id),
        relevanceScore: match.score,
        ...confidenceBand(match.score),
        relevanceReasons: match.reasons || [
          restaurantMatchType === "CATALOG" ? "Catalog restaurant result" : `${match.matchType.toLowerCase()} restaurant match`
        ]
      };
    });
    const searchEvent = await AiSearchEvent.create({
      actorId: req.user?._id || null,
      actorRole: req.user?.role || "GUEST",
      ...searchTelemetry,
      queryKey: searchIntent.type.toLowerCase(),
      intentType: searchIntent.type,
      intentConfidence: searchIntent.confidence,
      keywords: keywords.slice(0, 3),
      cuisines,
      mealTime,
      minPrice,
      maxPrice,
      peopleCount,
      restaurantIds: restaurantResults.map((restaurant) => restaurant._id),
      restaurantCount: matchingRestaurantCount,
      itemCount: 0,
      matchingItemCount: 0,
      topRelevanceScore: selectedMatches[0]?.score ?? null,
      qualitySignal: !matchingRestaurantCount
        ? "NO_RESULTS"
        : selectedMatches[0].score < 70
          ? "WEAK_MATCH"
          : "GOOD_MATCH",
      searchMode: assistantResult.model === "rule-based" ? "RULE_BASED" : "OPENAI",
      searchDurationMs: Date.now() - searchStartedAt,
      promotionCount: 0
    });
    const leadingRestaurant = publicRestaurantResults[0];
    const leadingRating = Number(leadingRestaurant?.ratingAverage);
    const matchMessage = conversationTurn.action === "RESTAURANT_COMPARISON"
      ? leadingRestaurant?.ratingCount && Number.isFinite(leadingRating)
        ? `${leadingRestaurant.name} has the highest customer rating among these restaurants (${leadingRating.toFixed(1)} from ${leadingRestaurant.ratingCount} ratings).`
        : "I found the restaurants we were discussing, but there aren't customer ratings available to identify a best-rated choice."
      : conversationTurn.action === "RESTAURANT_ALTERNATIVES"
      ? matchingRestaurantCount
        ? "Here are more restaurants that fit what you were looking for."
        : "I've shown all the matching restaurants I could find. Would you like me to expand the search to nearby areas or try a different cuisine?"
      : searchIntent.type === "RESTAURANT_SEARCH"
        ? matchingRestaurantCount
          ? restaurantMatchType === "FUZZY"
            ? `I couldn't find an exact match for "${searchIntent.entity || query}", but these restaurants look similar.`
            : `Here are KABHI restaurants matching "${searchIntent.entity || query}".`
          : `I couldn't find an exact match for "${searchIntent.entity || query}". Try popular restaurants, nearby options, or current offers.`
        : matchingRestaurantCount
          ? "Here are restaurants matching your cuisine or location search."
          : "I couldn't find restaurants matching that cuisine or area just now. Try nearby options, popular restaurants, or current offers.";
    logFoodAssistantSearch({
      originalQuery,
      normalizedQuery,
      assistantIntent,
      usedPreviousResults: assistantIntent?.uses_previous_results === true || conversationTurn.contextualized,
      filters: {
        foodItem: keywords.join(" ") || null,
        cuisine: cuisines.join(" ") || null,
        location: locationQuery || null,
        restaurant: restaurantSearchTerm || null,
        sortBy: assistantIntent?.sort_by || null,
        openNow: openNowRequested
      },
      selectedResult: publicRestaurantResults[0] ? {
        restaurantId: String(publicRestaurantResults[0]._id),
        restaurantName: publicRestaurantResults[0].name,
        ratingAverage: publicRestaurantResults[0].ratingAverage || 0,
        ratingCount: publicRestaurantResults[0].ratingCount || 0
      } : null
    });
    if (useConversationMemory) {
      const conversationContext = buildAiConversationContext({
        previousContext,
        turn: conversationTurn,
        searchIntent,
        intent,
        restaurantListingIntent,
        restaurants: publicRestaurantResults,
        recommendations: [],
        promotions: []
      });
      await persistAiConversation({
        conversationId,
        customerId,
        context: conversationContext,
        latestNormalizedQuery: normalizedQuery,
        openAiResponseId: latestOpenAiResponseId
      });
    }
    res.json({
      conversationId,
      reply: matchMessage,
      deliveryAvailabilityChecked: latitude !== null,
      searchIntent: { ...searchIntent, matchType: restaurantMatchType },
      suggestedAlternatives: matchingRestaurantCount
        ? ["Show more restaurants", "Compare these restaurants", "Show restaurants with offers"]
        : ["Popular restaurants", "Nearby restaurants", "Current offers"],
      restaurantMatchType,
      intent: {
        keywords,
        cuisines,
        minPrice,
        maxPrice,
        dietaryTerms,
        mealTime,
        locationQuery: locationQuery || null,
        peopleCount
      },
      searchId: String(searchEvent._id),
      matchingItemCount: 0,
      matchingRestaurantCount,
      summary: {
        understood: searchIntent.entity || searchIntent.type.replaceAll("_", " ").toLowerCase(),
        matchingItemCount: 0,
        matchingRestaurantCount,
        topMatches: publicRestaurantResults.slice(0, 3).map((restaurant) => restaurant.name),
        reasons: [...new Set(publicRestaurantResults.flatMap((restaurant) => restaurant.relevanceReasons))].slice(0, 3)
      },
      restaurants: publicRestaurantResults,
      recommendations: [],
      popularChoices: [],
      promotions: [],
      relatedSearches: [],
      limitations: buildSearchLimitations({ ...intent, locationProvided: latitude !== null }),
      usage: {
        inputTokens: assistantResult.usage.inputTokens,
        outputTokens: assistantResult.usage.outputTokens,
        estimatedCostUsd: assistantResult.usage.estimatedCostUsd
      }
    });
    return;
  }
  const menuQuery = {
    restaurantId: { $in: restaurants.map((restaurant) => restaurant._id) },
    active: true,
    availability: "AVAILABLE",
    ...(menuItemIdsFilter.length || excludedMenuItemIds.size ? {
      _id: {
        ...(menuItemIdsFilter.length ? { $in: menuItemIdsFilter } : {}),
        ...(excludedMenuItemIds.size ? { $nin: [...excludedMenuItemIds] } : {})
      }
    } : {}),
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  };
  const textSearch = buildMongoTextSearch(keywords);
  if (textSearch) menuQuery.$text = { $search: textSearch };
  const menuItemProjection = "restaurantId name category subcategory tags ingredients description price discountPrice currency foodType imageUrl bestSeller chefRecommended availabilityWindows availabilityStart availabilityEnd";
  const fallbackMenuQuery = { ...menuQuery };
  delete fallbackMenuQuery.$text;
  const searchMenuItems = (candidateQuery) => {
    if (!restaurants.length) return Promise.resolve([]);
    const candidateSearch = MenuItem.find(candidateQuery).select(menuItemProjection);
    if (candidateQuery.$text) candidateSearch.sort({ score: { $meta: "textScore" } });
    return candidateSearch.limit(2000).lean();
  };
  const localMealTime = qatarHour < 11 ? "BREAKFAST" : qatarHour < 16 ? "LUNCH" : "DINNER";
  const rankMenuItems = (items, rankingIntent = intent, semanticScores = null) => items
    .filter((item) => isMenuItemWithinAvailability(item))
    .map((item) => {
      const restaurant = restaurantById.get(String(item.restaurantId));
      const baseRelevance = relevanceScore({
        item,
        restaurant,
        intent: { ...rankingIntent, locationProvided: latitude !== null },
        query,
        localMealTime,
        qualityFeaturesEnabled: searchQualityV2Enabled,
        availableNow: true
      });
      const vectorScore = semanticScores?.get(String(item._id));
      const relevance = baseRelevance && vectorScore !== undefined
        ? {
          ...baseRelevance,
          score: Math.max(baseRelevance.score, Math.round(vectorScore * 100)),
          reasons: [...new Set([...baseRelevance.reasons, "semantic catalog match"])]
        }
        : baseRelevance;
      return { item, restaurant, relevance };
    })
    .filter(({ relevance }) => relevance !== null && (!searchQualityV2Enabled || relevance.score >= 50))
    .filter(() => !(intent.promotionSearch && !keywords.length))
    .sort((left, right) =>
      (intent.valueMode ? left.relevance.itemPrice - right.relevance.itemPrice : 0) ||
      right.relevance.score - left.relevance.score ||
      Number(right.item.bestSeller) - Number(left.item.bestSeller) ||
      Number(right.item.chefRecommended) - Number(left.item.chefRecommended) ||
      (latitude !== null ? left.restaurant.distanceKm - right.restaurant.distanceKm : 0) ||
      (right.restaurant?.ratingAverage || 0) - (left.restaurant?.ratingAverage || 0) ||
      left.relevance.itemPrice - right.relevance.itemPrice
    );
  const { matches: rankedMatches } = await findMenuCandidatesWithFallback({
    initialQuery: menuQuery,
    fallbackQuery: fallbackMenuQuery,
    search: searchMenuItems,
    rank: rankMenuItems
  });
  let finalRankedMatches = rankedMatches;
  let semanticSearchUsed = false;
  if (!finalRankedMatches.length &&
    process.env.AI_FOOD_VECTOR_SEARCH_ENABLED === "true" &&
    keywords.length &&
    restaurants.length) {
    const vectorMatches = await foodSearchEmbeddingService.search(query, {
      restaurantIds: restaurants.map((restaurant) => restaurant._id),
      limit: 50
    });
    const minimumScore = foodSearchVectorMinimumScore();
    const vectorScores = new Map(vectorMatches
      .filter((match) => match.score >= minimumScore)
      .map((match) => [String(match.catalogId), match.score]));
    const candidateIds = [...vectorScores.keys()].filter((id) =>
      !excludedMenuItemIds.has(id) &&
      (!menuItemIdsFilter.length || menuItemIdsFilter.includes(id))
    );
    if (candidateIds.length) {
      const semanticItems = await MenuItem.find({ ...menuQuery, _id: { $in: candidateIds } })
        .select(menuItemProjection)
        .lean();
      const semanticIntent = { ...intent, keywords: [] };
      finalRankedMatches = rankMenuItems(semanticItems, semanticIntent, vectorScores)
        .filter((match) => vectorScores.get(String(match.item._id)) >= minimumScore)
        .sort((left, right) =>
          right.relevance.score - left.relevance.score ||
          (latitude !== null ? left.restaurant.distanceKm - right.restaurant.distanceKm : 0)
        );
      semanticSearchUsed = finalRankedMatches.length > 0;
    }
  }
  const matchingItemCount = finalRankedMatches.length;
  const matchingRestaurantCount = new Set(finalRankedMatches.map((entry) => String(entry.restaurant._id))).size;
  const imageCandidates = finalRankedMatches;
  const menuImages = imageCandidates.length
    ? await MenuItem.find({
      _id: { $in: imageCandidates.map(({ item }) => item._id) },
      imageData: { $type: "string", $ne: "" }
    }).select("_id").lean()
    : [];
  const menuImageIds = new Set(menuImages.map((item) => String(item._id)));
  const rankedItems = imageCandidates;
  let restaurantResults = [...new Set(rankedItems.map((entry) => String(entry.restaurant._id)))]
    .slice(0, 5)
    .map((id) => restaurantById.get(id));
  const displayedRankedItems = useConversationMemory ? rankedItems.slice(0, 20) : rankedItems;
  const recommendations = displayedRankedItems.map(({ item, restaurant, relevance }) => ({
    item: {
      _id: String(item._id),
      name: item.name,
      category: item.category,
      description: item.description,
      price: relevance.itemPrice,
      currency: item.currency || currency,
      imageUrl: item.imageUrl || (menuImageIds.has(String(item._id)) ? `/menu-items/${item._id}/image` : "")
    },
    relevanceScore: relevance.score,
    ...confidenceBand(relevance.score),
    relevanceReasons: relevance.reasons,
    taxonomy: relevance.taxonomy,
    restaurant: {
      _id: String(restaurant._id),
      name: restaurant.name,
      cuisine: restaurant.cuisine || [],
      description: restaurant.description || "",
      address: restaurant.address,
      latitude: restaurant.latitude,
      longitude: restaurant.longitude,
      serviceRadiusKm: restaurant.serviceRadiusKm,
      category: restaurant.category || "Restaurant",
      preparationMinutes: restaurant.preparationMinutes,
      minOrder: restaurant.minOrder,
      maxOrder: restaurant.maxOrder,
      status: restaurant.status,
      availability: restaurant.availability,
      availabilityStart: "",
      availabilityEnd: "",
      distanceKm: restaurant.distanceKm ?? null,
      ratingAverage: restaurant.ratingAverage || 0,
      ratingCount: restaurant.ratingCount || 0
    }
  }));
  const popularItemIds = new Set(rankedItems
    .filter(({ item }) => item.bestSeller || item.chefRecommended)
    .map(({ item }) => String(item._id)));
  const popularChoices = recommendations
    .filter(({ item }) => popularItemIds.has(item._id))
    .slice(0, 5);
  const promotionRestaurantScope = intent.promotionSearch && !keywords.length ? restaurants : restaurantResults;
  const promotionStopWords = new Set([
    "a", "an", "and", "are", "best", "code", "codes", "current", "deal", "deals", "discount",
    "discounted", "for", "from", "in", "me", "near", "nearby", "offer", "offers", "of",
    "on", "promo", "promos", "promotion", "promotions", "restaurant", "restaurants", "show",
    "the", "today", "up", "with", "coupon", "coupons", "free", "delivery"
  ]);
  const namedAreaWords = new Set(normalizeFoodText(locationQuery).split(" ").filter(Boolean));
  const searchFacetWords = new Set([
    ...buildMongoTextSearch(keywords).split(" "),
    ...cuisines.flatMap((cuisine) => normalizeFoodText(cuisine).split(" "))
  ].filter(Boolean));
  const promotionSearchTerms = intent.promotionSearch
    ? [...new Set([
      ...normalizeFoodText(query).split(" ").filter((term) =>
        term.length > 2 && !/^\d+$/.test(term) &&
        !promotionStopWords.has(term) && !namedAreaWords.has(term) &&
        !searchFacetWords.has(term)
      )
    ])]
    : [];
  if (intent.promotionSearch && /\bfree delivery\b/i.test(normalizeFoodText(query))) {
    promotionSearchTerms.push("free", "delivery");
  }
  const activePromotions = promotionRestaurantScope.length
    ? await Promotion.find({
      active: true,
      status: { $in: ["APPROVED", null] },
      startsAt: { $lte: new Date() },
      $or: [
        { endsAt: null },
        { endsAt: { $gte: new Date() } }
      ],
      $and: [{
        $or: [
          { restaurantId: null },
          { restaurantId: { $in: promotionRestaurantScope.map((restaurant) => restaurant._id) } }
        ]
      }]
    })
      .select("restaurantId code title description discountType discountValue minimumOrder maximumDiscount")
    .limit(100)
      .lean()
    : [];
  const promotionResults = activePromotions
    .filter((promotion) => {
      if (!promotionSearchTerms.length) return true;
      const searchablePromotion = normalizeFoodText(`${promotion.title} ${promotion.description} ${promotion.code}`);
      return promotionSearchTerms.every((term) => searchablePromotion.includes(term));
    })
    .slice(0, 10)
    .map((promotion) => ({
      restaurantId: promotion.restaurantId ? String(promotion.restaurantId) : null,
      _id: String(promotion._id),
      code: promotion.code,
      title: promotion.title,
      description: promotion.description,
      discountType: promotion.discountType,
      discountValue: promotion.discountValue,
      minimumOrder: promotion.minimumOrder,
      maximumDiscount: promotion.maximumDiscount,
      promotionType: promotion.promotionType,
      endsAt: promotion.endsAt,
      featured: promotion.featured,
      sponsored: promotion.sponsored,
      relevanceReasons: ["Active catalog promotion"],
      restaurantName: promotion.restaurantId
        ? restaurantById.get(String(promotion.restaurantId))?.name || ""
        : "KABHI"
    }));
  if (intent.promotionSearch && !restaurantResults.length) {
    const promotionRestaurantIds = [...new Set(promotionResults
      .map((promotion) => promotion.restaurantId)
      .filter(Boolean))];
    restaurantResults = promotionRestaurantIds
      .map((id) => restaurantById.get(id))
      .filter(Boolean)
      .slice(0, 5);
  }
  const relatedSearches = [...new Set(rankedItems.flatMap(({ item, restaurant }) => [
    item.category,
    ...(restaurant.cuisine || [])
  ]).filter((value) => typeof value === "string" && value.trim()))]
    .slice(0, 6);
  const limitations = buildSearchLimitations({ ...intent, locationProvided: latitude !== null });
  const analyticsKeywords = keywords.slice(0, 3);
  const analyticsCuisines = [...new Set([
    ...cuisines,
    ...rankedItems.flatMap(({ restaurant }) => restaurant.cuisine || [])
  ])];
  const queryKey = [
    analyticsKeywords.slice(0, 3).join(" "),
    analyticsCuisines[0],
    mealTime?.toLowerCase(),
    maxPrice !== null ? `under ${maxPrice} QAR` : null,
    intent.promotionSearch ? "promotions" : null,
    intent.popularity ? "popular" : null,
    intent.groupType?.toLowerCase()
  ].filter(Boolean).join(" · ").slice(0, 120);
  const searchEvent = await AiSearchEvent.create({
    actorId: req.user?._id || null,
    actorRole: req.user?.role || "GUEST",
    ...searchTelemetry,
    queryKey,
    intentType: searchIntent.type,
    intentConfidence: searchIntent.confidence,
    keywords: analyticsKeywords,
    cuisines: analyticsCuisines,
    mealTime,
    minPrice,
    maxPrice,
    peopleCount,
    restaurantIds: restaurantResults.map((restaurant) => restaurant._id),
    menuItemIds: rankedItems.slice(0, 20).map(({ item }) => item._id),
    restaurantCount: restaurantResults.length,
    itemCount: recommendations.length,
    matchingItemCount,
    topRelevanceScore: rankedItems[0]?.relevance.score ?? null,
    qualitySignal: !matchingItemCount && !promotionResults.length
      ? "NO_RESULTS"
      : (rankedItems[0]?.relevance.score ?? 0) < (searchQualityV2Enabled ? 70 : 40) && !promotionResults.length
        ? "WEAK_MATCH"
        : "GOOD_MATCH",
    searchMode: semanticSearchUsed ? "SEMANTIC" : assistantResult.model === "rule-based" ? "RULE_BASED" : "OPENAI",
    searchDurationMs: Date.now() - searchStartedAt,
    promotionCount: promotionResults.length
  });
  if (useConversationMemory) {
    const conversationContext = buildAiConversationContext({
      previousContext,
      turn: conversationTurn,
      searchIntent,
      intent,
      restaurantListingIntent,
      restaurants: restaurantResults,
      recommendations,
      promotions: promotionResults
    });
    await persistAiConversation({
      conversationId,
      customerId,
      context: conversationContext,
      latestNormalizedQuery: normalizedQuery,
      openAiResponseId: latestOpenAiResponseId
    });
  }
  const cheapestReply = intent.valueMode && recommendations.length
    ? describeCheapestResults(recommendations.map(({ item, restaurant }) => ({
      dishName: item.name,
      restaurantName: restaurant.name,
      cuisine: restaurant.cuisine,
      category: item.category,
      price: item.price,
      currency: item.currency
    })), normalizedQuery, {
      restaurantMode: /\brestaurants?\b/.test(normalizedQuery)
    })
    : null;
  const reply = cheapestReply ||
    (conversationTurn.action === "PROMOTION_DISCOVERY"
      ? promotionResults.length
        ? "Here are the active offers I found for the restaurant we were discussing."
        : "I couldn't find an active offer for that restaurant right now. Would you like to see its menu instead?"
      : conversationTurn.action === "MENU_ITEM_ALTERNATIVES"
        ? recommendations.length
          ? "Here are more dishes that fit your preferences."
          : "I couldn't find more matching dishes just now. Would you like to try a different dish or restaurant?"
        : recommendations.length
          ? "Here are available dishes from open restaurants that match your request."
          : promotionResults.length
            ? "Here are active offers currently available from KABHI restaurants."
            : "I couldn't find an exact menu match just now. Try a nearby restaurant, a similar dish, or current offers.");
  logFoodAssistantSearch({
    originalQuery,
    normalizedQuery,
    assistantIntent,
    usedPreviousResults: assistantIntent?.uses_previous_results === true || conversationTurn.contextualized,
    filters: {
      foodItem: keywords.join(" ") || null,
      cuisine: cuisines.join(" ") || null,
      location: locationQuery || null,
      restaurant: assistantIntent?.restaurant || null,
      sortBy: intent.valueMode ? "price_ascending" : assistantIntent?.sort_by || null,
      openNow: openNowRequested
    },
    selectedResult: recommendations[0] ? {
      dishName: recommendations[0].item.name,
      restaurantName: recommendations[0].restaurant.name,
      price: recommendations[0].item.price,
      currency: recommendations[0].item.currency
    } : null
  });
  res.json({
    conversationId,
    reply,
    deliveryAvailabilityChecked: latitude !== null,
    searchIntent: { ...searchIntent, matchType: "CATALOG" },
    suggestedAlternatives: recommendations.length
      ? foodDiscoverySuggestions(intent, recommendations)
      : promotionResults.length
        ? ["Show the menu", "Find other offers", "Popular restaurants"]
        : ["Popular restaurants", "Nearby restaurants", "Current offers"],
    restaurantMatchType: "CATALOG",
    intent: {
      keywords,
      cuisines,
      minPrice,
      maxPrice,
      dietaryTerms,
      mealTime,
      locationQuery: locationQuery || null,
      peopleCount
    },
    searchId: String(searchEvent._id),
    matchingItemCount,
    matchingRestaurantCount,
    restaurants: restaurantResults.map((restaurant) => {
      const { partnerRegistrationId, searchAliases, searchKeywords, ...publicRestaurant } = restaurant;
      const restaurantRelevance = rankedItems.find((entry) => String(entry.restaurant._id) === String(restaurant._id))?.relevance;
      return {
        ...publicRestaurant,
        _id: String(publicRestaurant._id),
        relevanceScore: restaurantRelevance?.score ?? 100,
        ...confidenceBand(restaurantRelevance?.score ?? 100),
        relevanceReasons: restaurantRelevance?.reasons?.length
          ? ["Sells matching menu items", ...restaurantRelevance.reasons].slice(0, 4)
          : ["Sells matching menu items"]
      };
    }),
    summary: {
      understood: mealTime || searchIntent.entity || searchIntent.type.replaceAll("_", " ").toLowerCase(),
      matchingItemCount,
      matchingRestaurantCount,
      topMatches: recommendations.slice(0, 3).map(({ item }) => item.name),
      reasons: [...new Set(recommendations.flatMap(({ relevanceReasons }) => relevanceReasons))].slice(0, 3)
    },
    recommendations,
    popularChoices,
    promotions: promotionResults,
    relatedSearches,
    limitations,
    usage: {
      inputTokens: assistantResult.usage.inputTokens,
      outputTokens: assistantResult.usage.outputTokens,
      estimatedCostUsd: assistantResult.usage.estimatedCostUsd
    }
  });
}));

app.get("/api/ai/search/suggestions", aiSearchSuggestionRateLimit, asyncRoute(async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2 || query.length > 40) return res.json({ suggestions: [] });
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let menuItems = await MenuItem.find({
    name: { $regex: escapedQuery, $options: "i" },
    active: true,
    availability: "AVAILABLE",
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  })
    .select("restaurantId name category price discountPrice currency imageUrl availabilityWindows availabilityStart availabilityEnd")
    .limit(30)
    .lean();
  let availableItems = menuItems.filter(isMenuItemWithinAvailability);
  let semanticSuggestionOrder = new Map();
  if (!availableItems.length && process.env.AI_FOOD_VECTOR_SEARCH_ENABLED === "true") {
    const searchableRestaurants = await Restaurant.find({ status: "APPROVED", availability: "OPEN" })
      .select("_id")
      .lean();
    if (searchableRestaurants.length) {
      const vectorMatches = await foodSearchEmbeddingService.search(query, {
        restaurantIds: searchableRestaurants.map((restaurant) => restaurant._id),
        limit: 30
      });
      const minimumScore = foodSearchVectorMinimumScore();
      semanticSuggestionOrder = new Map(vectorMatches
        .filter((match) => match.score >= minimumScore)
        .map((match, index) => [match.catalogId, index]));
      if (semanticSuggestionOrder.size) {
        menuItems = await MenuItem.find({
          _id: { $in: [...semanticSuggestionOrder.keys()] },
          active: true,
          availability: "AVAILABLE",
          $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
        })
          .select("restaurantId name category price discountPrice currency imageUrl availabilityWindows availabilityStart availabilityEnd")
          .lean();
        availableItems = menuItems
          .filter(isMenuItemWithinAvailability)
          .sort((left, right) =>
            semanticSuggestionOrder.get(String(left._id)) - semanticSuggestionOrder.get(String(right._id))
          );
      }
    }
  }
  const imageCandidates = availableItems.filter((item) => !item.imageUrl);
  const menuImages = imageCandidates.length
    ? await MenuItem.find({
      _id: { $in: imageCandidates.map((item) => item._id) },
      imageData: { $type: "string", $ne: "" }
    }).select("_id").lean()
    : [];
  const menuImageIds = new Set(menuImages.map((item) => String(item._id)));
  const restaurantIds = [...new Set(availableItems.map((item) => String(item.restaurantId)))];
  if (!restaurantIds.length) return res.json({ suggestions: [] });
  const restaurants = await Restaurant.find({
    _id: { $in: restaurantIds },
    status: "APPROVED",
    availability: "OPEN"
  }).select("name cuisine address category partnerRegistrationId").lean();
  const partnerIds = restaurants.filter((restaurant) => restaurant.partnerRegistrationId).map((restaurant) => restaurant._id);
  const [partnerMenus, approvedRegistrations] = partnerIds.length
    ? await Promise.all([
      MenuItem.find({
        restaurantId: { $in: partnerIds },
        active: true,
        availability: "AVAILABLE",
        $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
      }).select("restaurantId availabilityWindows availabilityStart availabilityEnd").lean(),
      RestaurantRegistration.find({
        restaurantId: { $in: partnerIds },
        status: "APPROVED",
        activatedAt: { $ne: null }
      }).select("restaurantId").lean()
    ])
    : [[], []];
  const partnersWithMenus = new Set(partnerMenus.filter(isMenuItemWithinAvailability).map((item) => String(item.restaurantId)));
  const activatedPartners = new Set(approvedRegistrations.map((registration) => String(registration.restaurantId)));
  const visibleRestaurants = new Map(restaurants
    .filter((restaurant) => !restaurant.partnerRegistrationId ||
      (partnersWithMenus.has(String(restaurant._id)) && activatedPartners.has(String(restaurant._id))))
    .map((restaurant) => [String(restaurant._id), restaurant]));
  const suggestions = availableItems
    .filter((item) => visibleRestaurants.has(String(item.restaurantId)))
    .slice(0, 8)
    .map((item) => {
      const restaurant = visibleRestaurants.get(String(item.restaurantId));
      return {
        item: {
          _id: String(item._id),
          name: item.name,
          category: item.category,
          price: item.discountPrice ?? item.price,
          currency: item.currency || currency,
          imageUrl: item.imageUrl || (menuImageIds.has(String(item._id)) ? `/menu-items/${item._id}/image` : "")
        },
        restaurant: {
          _id: String(restaurant._id),
          name: restaurant.name,
          cuisine: restaurant.cuisine || [],
          category: restaurant.category || "Restaurant"
        }
      };
    });
  res.json({ suggestions });
}));

app.get("/api/ai/search/autocomplete", aiSearchSuggestionRateLimit, auth(false), asyncRoute(async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const language = ["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"].includes(req.query.language)
    ? req.query.language
    : "en";
  const suggestions = await aiSearchPlatform.getAutocomplete(query, {
    language,
    limit: 8,
    actorId: req.user?.role === "CUSTOMER" ? req.user._id : null
  });
  res.json({ suggestions });
}));

app.get("/api/ai/recommendations", aiSearchSuggestionRateLimit, auth(false), asyncRoute(async (req, res) => {
  const budget = req.query.budget !== undefined && req.query.budget !== ""
    ? Number(req.query.budget)
    : null;
  if (budget !== null && (!Number.isFinite(budget) || budget < 0 || budget > 10000)) {
    return res.status(400).json({ error: "Choose a valid maximum budget." });
  }
  const actorId = req.user?.role === "CUSTOMER" ? req.user._id : null;
  const recommendations = await aiSearchPlatform.getPersonalizedRecommendations({
    actorId,
    language: req.user?.preferredLanguage || req.query.language || "en",
    budget,
    location: typeof req.query.location === "string" ? req.query.location.slice(0, 120) : "",
    timeOfDay: ["morning", "afternoon", "evening", "late-night"].includes(req.query.timeOfDay)
      ? req.query.timeOfDay
      : "",
    limit: 12
  });
  res.json({ recommendations });
}));

app.post("/api/ai/search/:id/click", aiSearchSuggestionRateLimit, auth(false), asyncRoute(async (req, res) => {
  const restaurantId = typeof req.body?.restaurantId === "string" && mongoose.isValidObjectId(req.body.restaurantId)
    ? req.body.restaurantId
    : null;
  if (mongoose.isValidObjectId(req.params.id) && restaurantId) {
    await AiSearchEvent.updateOne({
      _id: req.params.id,
      actorId: req.user?._id || null,
      restaurantIds: restaurantId,
      clickedAt: null
    }, { $set: { clickedAt: new Date(), clickedRestaurantId: restaurantId } });
  }
  res.status(204).end();
}));

app.post("/api/ai/content", aiContentRateLimit, auth(), asyncRoute(async (req, res) => {
  const taskByType = {
    menu_description: "menu_description",
    menu_translation: "menu_translation",
    promotion_copy: "promotion_copy",
    banner_copy: "banner_copy"
  };
  const type = typeof req.body?.type === "string" ? req.body.type : "";
  const task = taskByType[type];
  if (!task) return res.status(400).json({ error: "Choose a supported AI content task." });
  const isRestaurant = req.user.role.startsWith("RESTAURANT_");
  const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(req.user.role);
  if (["menu_description", "menu_translation"].includes(type) &&
      (!isRestaurant || !["RESTAURANT_OWNER", "RESTAURANT_MANAGER"].includes(req.user.role))) {
    return res.status(403).json({ error: "Only restaurant owners and managers can generate menu content." });
  }
  if (["promotion_copy", "banner_copy"].includes(type) &&
      !isAdmin && !["RESTAURANT_OWNER", "RESTAURANT_MANAGER"].includes(req.user.role)) {
    return res.status(403).json({ error: "You do not have permission to generate campaign content." });
  }

  const source = req.body?.input && typeof req.body.input === "object" && !Array.isArray(req.body.input)
    ? req.body.input
    : {};
  const field = (name, maxLength) => typeof source[name] === "string" ? source[name].trim().slice(0, maxLength) : "";
  let input;
  if (type === "menu_description") {
    input = {
      name: field("name", 120),
      cuisine: field("cuisine", 80),
      ingredients: field("ingredients", 500),
      notes: field("notes", 500)
    };
    if (!input.name) return res.status(400).json({ error: "Enter a menu item name." });
  } else if (type === "menu_translation") {
    input = { text: field("text", 1000) };
    if (!input.text) return res.status(400).json({ error: "Enter menu text to translate." });
  } else {
    input = {
      restaurantName: field("restaurantName", 120),
      campaign: field("campaign", 160),
      offerDetails: field("offerDetails", 500),
      terms: field("terms", 500)
    };
    if (!input.campaign && !input.offerDetails) {
      return res.status(400).json({ error: "Enter a campaign name or offer details." });
    }
  }
  const result = await runTrackedAiTask(req, type, task, input);
  res.json({
    content: result.result,
    model: result.model,
    usage: result.usage
  });
}));

async function getAiUsageSnapshot(match) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const filteredMatch = { ...match, createdAt: { $gte: since } };
  const [summaryResult, logs] = await Promise.all([
    AiUsageLog.aggregate(aiUsageSummaryPipeline(filteredMatch)),
    AiUsageLog.find(filteredMatch)
      .select("actorRole feature model inputTokens outputTokens estimatedCostUsd durationMs status errorCode createdAt")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
  ]);
  const summary = summaryResult[0] || {
    requests: 0,
    succeeded: 0,
    failed: 0,
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
    averageResponseTimeMs: null,
    pricedRequests: 0
  };
  return {
    periodDays: 30,
    summary: {
      requests: summary.requests,
      succeeded: summary.succeeded,
      failed: summary.failed,
      successRate: summary.requests ? summary.succeeded / summary.requests : null,
      inputTokens: summary.inputTokens,
      outputTokens: summary.outputTokens,
      estimatedCostUsd: summary.pricedRequests === summary.requests && summary.requests
        ? summary.estimatedCostUsd
        : null,
      averageResponseTimeMs: Number.isFinite(summary.averageResponseTimeMs) ? summary.averageResponseTimeMs : null,
      costConfigured: summary.requests > 0 && summary.pricedRequests === summary.requests
    },
    logs
  };
}

app.get("/api/admin/ai/usage", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  res.json(await getAiUsageSnapshot({}));
}));

app.get("/api/restaurant/ai/usage", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER", "RESTAURANT_STAFF"), asyncRoute(async (req, res) => {
  res.json(await getAiUsageSnapshot({ restaurantId: req.user.restaurantId }));
}));

async function getAiSearchAnalytics(match = {}) {
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const recentSince = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const baseMatch = { ...match, createdAt: { $gte: since } };
  const clicksMatch = match.restaurantIds
    ? { ...baseMatch, clickedRestaurantId: match.restaurantIds }
    : { ...baseMatch, clickedAt: { $ne: null } };
  const [searches, noResultSearches, lowQualitySearches, clickedSearches, searchesWithOrders, attributedOrders, topFoods, topCuisines, popularQueries, trendingFoods, qualitySummary, intentBreakdown] = await Promise.all([
    AiSearchEvent.countDocuments(baseMatch),
    AiSearchEvent.countDocuments({ ...baseMatch, qualitySignal: "NO_RESULTS" }),
    AiSearchEvent.countDocuments({ ...baseMatch, qualitySignal: "WEAK_MATCH" }),
    AiSearchEvent.countDocuments(clicksMatch),
    AiSearchEvent.countDocuments({ ...baseMatch, convertedOrderCount: { $gt: 0 } }),
    AiSearchEvent.aggregate([
      { $match: baseMatch },
      { $group: { _id: null, orders: { $sum: "$convertedOrderCount" } } }
    ]),
    AiSearchEvent.aggregate([
      { $match: baseMatch },
      { $unwind: "$keywords" },
      { $group: { _id: "$keywords", searches: { $sum: 1 } } },
      { $sort: { searches: -1, _id: 1 } },
      { $limit: 8 }
    ]),
    AiSearchEvent.aggregate([
      { $match: baseMatch },
      { $unwind: "$cuisines" },
      { $group: { _id: "$cuisines", searches: { $sum: 1 } } },
      { $sort: { searches: -1, _id: 1 } },
      { $limit: 8 }
    ]),
    AiSearchEvent.aggregate([
      { $match: { ...baseMatch, queryKey: { $ne: "" } } },
      { $group: { _id: "$queryKey", searches: { $sum: 1 } } },
      { $sort: { searches: -1, _id: 1 } },
      { $limit: 8 }
    ]),
    AiSearchEvent.aggregate([
      { $match: { ...baseMatch, createdAt: { $gte: recentSince } } },
      { $unwind: "$keywords" },
      { $group: { _id: "$keywords", searches: { $sum: 1 } } },
      { $sort: { searches: -1, _id: 1 } },
      { $limit: 8 }
    ]),
    AiSearchEvent.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: null,
          averageTopRelevanceScore: { $avg: "$topRelevanceScore" },
          averageSearchDurationMs: { $avg: "$searchDurationMs" },
          averageIntentConfidence: { $avg: "$intentConfidence" }
        }
      }
    ]),
    AiSearchEvent.aggregate([
      { $match: baseMatch },
      { $group: { _id: "$intentType", searches: { $sum: 1 }, averageConfidence: { $avg: "$intentConfidence" } } },
      { $sort: { searches: -1, _id: 1 } },
      { $limit: 8 }
    ])
  ]);
  const averageTopRelevanceScore = qualitySummary[0]?.averageTopRelevanceScore;
  const averageSearchDurationMs = qualitySummary[0]?.averageSearchDurationMs;
  const averageIntentConfidence = qualitySummary[0]?.averageIntentConfidence;
  return {
    periodDays: 30,
    summary: {
      searches,
      noResultSearches,
      noResultRate: searches ? noResultSearches / searches : null,
      lowQualitySearches,
      averageTopRelevanceScore: Number.isFinite(averageTopRelevanceScore) ? averageTopRelevanceScore : null,
      averageSearchDurationMs: Number.isFinite(averageSearchDurationMs) ? averageSearchDurationMs : null,
      averageIntentConfidence: Number.isFinite(averageIntentConfidence) ? averageIntentConfidence : null,
      resultClicks: clickedSearches,
      clickThroughRate: searches ? clickedSearches / searches : null,
      searchesWithOrders,
      attributedOrders: attributedOrders[0]?.orders || 0,
      orderConversionRate: searches ? searchesWithOrders / searches : null
    },
    topFoods: topFoods.map((entry) => ({ term: entry._id, searches: entry.searches })),
    topCuisines: topCuisines.map((entry) => ({ term: entry._id, searches: entry.searches })),
    popularQueries: popularQueries.map((entry) => ({ term: entry._id, searches: entry.searches })),
    trendingFoods: trendingFoods.map((entry) => ({ term: entry._id, searches: entry.searches })),
    intentBreakdown: intentBreakdown.map((entry) => ({
      intent: typeof entry._id === "string" ? entry._id : "UNKNOWN",
      searches: entry.searches,
      averageConfidence: Number.isFinite(entry.averageConfidence) ? entry.averageConfidence : null
    }))
  };
}

app.get("/api/admin/ai/search-analytics", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  res.json(await getAiSearchAnalytics());
}));

app.get("/api/admin/ai/search-intelligence", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  res.json(await aiSearchPlatform.getDashboard({ periodDays: 30 }));
}));

app.post("/api/admin/ai/search-content", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const sourceKey = typeof req.body?.sourceKey === "string" ? req.body.sourceKey.trim().slice(0, 120) : "";
  const catalogType = req.body?.catalogType;
  const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 240) : "";
  if (!sourceKey || !["BLOG", "MARKETPLACE_LISTING"].includes(catalogType) || !title) {
    return res.status(400).json({ error: "Choose a source key, supported content type, and title." });
  }
  const content = {
    sourceKey,
    catalogType,
    title,
    description: typeof req.body.description === "string" ? req.body.description.slice(0, 1000) : "",
    content: typeof req.body.content === "string" ? req.body.content.slice(0, 8000) : "",
    category: typeof req.body.category === "string" ? req.body.category.slice(0, 120) : "",
    location: typeof req.body.location === "string" ? req.body.location.slice(0, 120) : "",
    sourceUrl: typeof req.body.sourceUrl === "string" ? req.body.sourceUrl.slice(0, 500) : "",
    active: req.body.active !== false
  };
  await AiSearchContent.updateOne({ sourceKey }, { $set: content }, { upsert: true });
  await writeAudit({
    user: req.user,
    action: "AI_SEARCH_CONTENT_UPSERTED",
    entity: "AiSearchContent",
    entityId: sourceKey,
    details: { sourceKey, catalogType, title, active: content.active }
  });
  res.status(201).json({ sourceKey, catalogType, title, active: content.active });
}));

app.get("/api/restaurant/ai/search-analytics", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER", "RESTAURANT_STAFF"), asyncRoute(async (req, res) => {
  res.json(await getAiSearchAnalytics({ restaurantIds: req.user.restaurantId }));
}));

app.get("/api/admin/analytics/overview", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const activeSince = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const [eventSummary, orders, revenue, aiSearch, aiUsage, failedSearches, orderTrend, revenueTrend, marketplaceLeads, restaurantOrderStats, menuItemOrderStats, searchAppearances] = await Promise.all([
    AnalyticsEvent.aggregate([
      { $match: { timestamp: { $gte: since } } },
      {
        $facet: {
          events: [{ $group: { _id: "$eventType", count: { $sum: 1 } } }, { $sort: { count: -1 } }],
          traffic: [
            { $match: { eventType: "page_view" } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp", timezone: "Asia/Qatar" } }, sessions: { $addToSet: "$sessionId" } } },
            { $project: { date: "$_id", visitors: { $size: "$sessions" }, _id: 0 } },
            { $sort: { date: 1 } }
          ],
          devices: [{ $group: { _id: "$deviceType", events: { $sum: 1 } } }, { $sort: { events: -1 } }],
          browsers: [{ $group: { _id: "$browser", events: { $sum: 1 } } }, { $sort: { events: -1 } }],
          sessions: [{ $group: { _id: "$sessionId", users: { $addToSet: "$userId" } } }, { $count: "count" }],
          activeSessions: [
            { $match: { timestamp: { $gte: activeSince } } },
            { $group: { _id: "$sessionId" } },
            { $count: "count" }
          ],
          returningUsers: [
            { $match: { userId: { $ne: null } } },
            { $group: { _id: "$userId", sessions: { $addToSet: "$sessionId" } } },
            { $match: { $expr: { $gt: [{ $size: "$sessions" }, 1] } } },
            { $count: "count" }
          ],
          restaurants: [
            { $match: { eventType: { $in: ["restaurant_view", "restaurant_menu_open", "order_completed"] }, "metadata.restaurantId": { $type: "string" } } },
            { $group: {
              _id: { restaurantId: "$metadata.restaurantId", sessionId: "$sessionId" },
              views: { $sum: { $cond: [{ $eq: ["$eventType", "restaurant_view"] }, 1, 0] } },
              menuOpens: { $sum: { $cond: [{ $eq: ["$eventType", "restaurant_menu_open"] }, 1, 0] } },
              orderCompletions: { $sum: { $cond: [{ $eq: ["$eventType", "order_completed"] }, 1, 0] } }
            } },
            { $group: {
              _id: "$_id.restaurantId",
              views: { $sum: "$views" },
              menuOpens: { $sum: "$menuOpens" },
              viewingSessions: { $sum: { $cond: [{ $gt: ["$views", 0] }, 1, 0] } },
              convertingSessions: { $sum: { $cond: [{ $gt: ["$orderCompletions", 0] }, 1, 0] } }
            } },
            { $sort: { views: -1 } },
            { $limit: 8 }
          ],
          menuItems: [
            { $match: { eventType: { $in: ["menu_item_view", "menu_item_add_to_cart", "menu_item_ordered"] }, "metadata.menuItemId": { $type: "string" } } },
            { $group: {
              _id: "$metadata.menuItemId",
              views: { $sum: { $cond: [{ $eq: ["$eventType", "menu_item_view"] }, 1, 0] } },
              cartAdds: { $sum: { $cond: [{ $eq: ["$eventType", "menu_item_add_to_cart"] }, 1, 0] } },
              orders: { $sum: { $cond: [{ $eq: ["$eventType", "menu_item_ordered"] }, 1, 0] } }
            } },
            { $sort: { orders: -1, cartAdds: -1, views: -1 } },
            { $limit: 8 }
          ]
        }
      }
    ]),
    Order.countDocuments({ createdAt: { $gte: since } }),
    BillingTransaction.aggregate([
      { $match: { createdAt: { $gte: since }, status: "RECORDED" } },
      { $group: { _id: null, total: { $sum: "$grossAmount" } } }
    ]),
    getAiSearchAnalytics(),
    getAiUsageSnapshot({}),
    AiSearchEvent.aggregate([
      { $match: { createdAt: { $gte: since }, qualitySignal: "NO_RESULTS" } },
      { $group: { _id: "$queryKey", searches: { $sum: 1 } } },
      { $sort: { searches: -1, _id: 1 } },
      { $limit: 8 }
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Qatar" } }, orders: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    BillingTransaction.aggregate([
      { $match: { createdAt: { $gte: since }, status: "RECORDED" } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Qatar" } }, revenue: { $sum: "$grossAmount" } } },
      { $sort: { _id: 1 } }
    ]),
    MarketplaceLead.countDocuments({ createdAt: { $gte: since } }),
    BillingTransaction.aggregate([
      { $match: { createdAt: { $gte: since }, status: "RECORDED" } },
      { $group: { _id: "$restaurantId", orders: { $sum: 1 }, revenue: { $sum: "$grossAmount" } } }
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: since }, status: "CLOSED" } },
      { $unwind: "$items" },
      { $group: { _id: "$items.menuItemId", orders: { $sum: "$items.quantity" }, revenue: { $sum: "$items.lineTotal" } } }
    ]),
    AiSearchEvent.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $unwind: "$restaurantIds" },
      { $group: { _id: { $toString: "$restaurantIds" }, searches: { $sum: 1 } } }
    ])
  ]);
  const summary = eventSummary[0] || {};
  const restaurantIds = [
    ...(summary.restaurants || []).map((entry) => entry._id),
    ...restaurantOrderStats.map((entry) => String(entry._id)),
    ...searchAppearances.map((entry) => entry._id)
  ].filter((id, index, ids) => ids.indexOf(id) === index).filter(mongoose.isValidObjectId);
  const menuItemIds = [
    ...(summary.menuItems || []).map((entry) => entry._id),
    ...menuItemOrderStats.map((entry) => String(entry._id))
  ].filter((id, index, ids) => ids.indexOf(id) === index).filter(mongoose.isValidObjectId);
  const [restaurants, menuItems] = await Promise.all([
    Restaurant.find({ _id: { $in: restaurantIds } }).select("name").lean(),
    MenuItem.find({ _id: { $in: menuItemIds } }).select("name").lean()
  ]);
  const restaurantNames = new Map(restaurants.map((entry) => [String(entry._id), entry.name]));
  const menuItemNames = new Map(menuItems.map((entry) => [String(entry._id), entry.name]));
  const restaurantOrdersById = new Map(restaurantOrderStats.map((entry) => [String(entry._id), entry]));
  const menuItemOrdersById = new Map(menuItemOrderStats.map((entry) => [String(entry._id), entry]));
  const searchAppearancesById = new Map(searchAppearances.map((entry) => [entry._id, entry.searches]));
  const count = (rows) => rows?.[0]?.count || 0;
  const events = Object.fromEntries((summary.events || []).map((entry) => [entry._id, entry.count]));
  res.json({
    periodDays: 30,
    summary: {
      visitors: (summary.sessions || []).reduce((total, entry) => total + entry.count, 0),
      activeUsers: count(summary.activeSessions),
      returningUsers: count(summary.returningUsers),
      orders,
      revenue: revenue[0]?.total || 0,
      marketplaceLeads
    },
    traffic: summary.traffic || [],
    orderTrend: orderTrend.map((entry) => ({ date: entry._id, count: entry.orders })),
    revenueTrend: revenueTrend.map((entry) => ({ date: entry._id, revenue: entry.revenue })),
    events,
    devices: summary.devices || [],
    browsers: summary.browsers || [],
    restaurants: [...new Set([
      ...(summary.restaurants || []).map((entry) => entry._id),
      ...restaurantOrderStats.map((entry) => String(entry._id))
    ])].map((id) => {
      const eventMetrics = (summary.restaurants || []).find((entry) => entry._id === id) || { views: 0, menuOpens: 0 };
      const orderMetrics = restaurantOrdersById.get(id);
      return {
        _id: id,
        name: restaurantNames.get(id) || "Restaurant",
        views: eventMetrics.views,
        menuOpens: eventMetrics.menuOpens,
        searchAppearances: searchAppearancesById.get(id) || 0,
        orders: orderMetrics?.orders || 0,
        revenue: orderMetrics?.revenue || 0,
        conversionRate: eventMetrics.viewingSessions ? eventMetrics.convertingSessions / eventMetrics.viewingSessions : null
      };
    }).sort((a, b) => b.views - a.views).slice(0, 8),
    menuItems: [...new Set([
      ...(summary.menuItems || []).map((entry) => entry._id),
      ...menuItemOrderStats.map((entry) => String(entry._id))
    ])].map((id) => {
      const eventMetrics = (summary.menuItems || []).find((entry) => entry._id === id) || { views: 0, cartAdds: 0 };
      const orderMetrics = menuItemOrdersById.get(id);
      return {
        _id: id,
        name: menuItemNames.get(id) || "Menu item",
        views: eventMetrics.views,
        cartAdds: eventMetrics.cartAdds,
        orders: orderMetrics?.orders || 0,
        revenueGenerated: orderMetrics?.revenue || 0
      };
    }).sort((a, b) => b.revenueGenerated - a.revenueGenerated || b.orders - a.orders || b.views - a.views).slice(0, 8),
    aiSearch,
    aiUsage,
    failedSearches: failedSearches.map((entry) => ({ term: entry._id || "Unspecified search", searches: entry.searches }))
  });
}));

app.get("/api/restaurants/:id/image", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant image not found." });
  const restaurant = await Restaurant.findOne({ _id: req.params.id, status: "APPROVED" })
    .select("imageData")
    .lean();
  const match = typeof restaurant?.imageData === "string"
    ? restaurant.imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  if (!match) {
    res.set("Cache-Control", "public, max-age=60");
    return res.status(404).json({ error: "Restaurant image not found." });
  }
  const image = Buffer.from(match[2], "base64");
  if (!image.length || image.length > 256 * 1024) {
    res.set("Cache-Control", "public, max-age=60");
    return res.status(404).json({ error: "Restaurant image not found." });
  }
  res.set("Cache-Control", "public, max-age=900, stale-while-revalidate=3600");
  res.type(match[1]).send(image);
}));

app.get("/api/menu-items/:id/image", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Menu item image not found." });
  const item = await MenuItem.findOne({
    _id: req.params.id,
    active: true,
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  }).select("restaurantId imageData").lean();
  if (!item) return res.status(404).json({ error: "Menu item image not found." });
  const restaurant = await Restaurant.findOne({ _id: item.restaurantId, status: "APPROVED" })
    .select("_id")
    .lean();
  const match = typeof item.imageData === "string"
    ? item.imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/)
    : null;
  if (!restaurant || !match) {
    res.set("Cache-Control", "public, max-age=60");
    return res.status(404).json({ error: "Menu item image not found." });
  }
  const image = Buffer.from(match[2], "base64");
  if (!image.length || image.length > 256 * 1024) {
    res.set("Cache-Control", "public, max-age=60");
    return res.status(404).json({ error: "Menu item image not found." });
  }
  res.set("Cache-Control", "public, max-age=900, stale-while-revalidate=3600");
  res.type(match[1]).send(image);
}));

app.get("/api/restaurants/:id/menu", asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const restaurant = await Restaurant.findOne({ _id: req.params.id, status: "APPROVED" })
    .select("name imageData hotelName cuisine description address latitude longitude serviceRadiusKm preparationMinutes minOrder maxOrder paymentMethods status availability category ratingAverage ratingCount demo")
    .lean();
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  const registration = await RestaurantRegistration.findOne({
    restaurantId: restaurant._id,
    status: "APPROVED",
    activatedAt: { $ne: null }
  }).select("details.paymentMethods").sort({ updatedAt: -1 }).lean();
  restaurant.paymentMethods = Array.isArray(registration?.details?.paymentMethods) && registration.details.paymentMethods.length
    ? registration.details.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
    : Array.isArray(restaurant.paymentMethods) && restaurant.paymentMethods.length
      ? restaurant.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
      : ["CASH_TO_RESTAURANT"];
  const items = await MenuItem.find({
    restaurantId: restaurant._id,
    active: true,
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  }).sort({ category: 1, name: 1 }).lean();
  const promotion = await Promotion.findOne({ active: true, restaurantId: restaurant._id, startsAt: { $lte: new Date() }, $or: [{ endsAt: null }, { endsAt: { $gte: new Date() } }] }).lean();
  res.json({
    restaurant,
    items: items.map((item) => ({
      ...item,
      availability: isMenuItemWithinAvailability(item) ? item.availability : "UNAVAILABLE"
    })),
    promotion
  });
}));

app.get("/api/customer/cart", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const cart = await CustomerCart.findOne({ customerId: req.user._id }).lean();
  if (!cart) return res.json({ cart: null });

  const restaurant = await Restaurant.findOne({ _id: cart.restaurantId, status: "APPROVED" })
    .select("name imageData hotelName cuisine description address latitude longitude serviceRadiusKm preparationMinutes minOrder maxOrder paymentMethods status availability category ratingAverage ratingCount demo")
    .lean();
  if (!restaurant) {
    await CustomerCart.deleteOne({ _id: cart._id });
    return res.json({ cart: null, removedItems: true });
  }
  const registration = await RestaurantRegistration.findOne({
    restaurantId: restaurant._id,
    status: "APPROVED",
    activatedAt: { $ne: null }
  }).select("details.paymentMethods").sort({ updatedAt: -1 }).lean();
  restaurant.paymentMethods = Array.isArray(registration?.details?.paymentMethods) && registration.details.paymentMethods.length
    ? registration.details.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
    : Array.isArray(restaurant.paymentMethods) && restaurant.paymentMethods.length
      ? restaurant.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
      : ["CASH_TO_RESTAURANT"];

  const availableItems = await MenuItem.find({
    _id: { $in: cart.items.map((entry) => entry.menuItemId) },
    restaurantId: restaurant._id,
    active: true,
    availability: "AVAILABLE",
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  }).lean();
  const availableById = new Map(
    availableItems.filter(isMenuItemWithinAvailability).map((item) => [String(item._id), item])
  );
  const items = cart.items
    .filter((entry) => availableById.has(String(entry.menuItemId)))
    .map((entry) => ({ ...availableById.get(String(entry.menuItemId)), quantity: entry.quantity }));
  if (items.length !== cart.items.length) {
    if (items.length) {
      await CustomerCart.updateOne(
        { _id: cart._id },
        { $set: { items: items.map(({ _id, quantity }) => ({ menuItemId: _id, quantity })) } }
      );
    } else {
      await CustomerCart.deleteOne({ _id: cart._id });
    }
  }
  res.json({ cart: items.length ? { restaurant, items } : null, removedItems: items.length !== cart.items.length });
}));

app.put("/api/customer/cart", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const items = req.body.items;
  if (!Array.isArray(items) || items.length > 50) {
    return res.status(400).json({ error: "A cart must contain no more than 50 menu items." });
  }
  if (!items.length) {
    await CustomerCart.deleteOne({ customerId: req.user._id });
    return res.json({ cart: null });
  }
  const restaurantId = String(req.body.restaurantId || "");
  if (!mongoose.isValidObjectId(restaurantId)) return res.status(400).json({ error: "Choose a valid restaurant for your cart." });
  const quantities = new Map();
  for (const entry of items) {
    const menuItemId = String(entry.menuItemId || "");
    const quantity = Number(entry.quantity);
    if (!mongoose.isValidObjectId(menuItemId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({ error: "Each cart item must have a valid menu item and quantity from 1 to 20." });
    }
    if (quantities.has(menuItemId)) return res.status(400).json({ error: "Each menu item may appear only once in the cart." });
    quantities.set(menuItemId, quantity);
  }
  const restaurant = await Restaurant.findOne({ _id: restaurantId, status: "APPROVED" }).select("_id").lean();
  if (!restaurant) return res.status(409).json({ error: "This restaurant is no longer available." });
  const menuItems = await MenuItem.find({
    _id: { $in: [...quantities.keys()] },
    restaurantId,
    active: true,
    availability: "AVAILABLE",
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  }).lean();
  if (menuItems.length !== quantities.size || menuItems.some((item) => !isMenuItemWithinAvailability(item))) {
    return res.status(409).json({ error: "One or more items are no longer available. Refresh the menu and try again." });
  }
  await CustomerCart.findOneAndUpdate(
    { customerId: req.user._id },
    {
      $set: {
        restaurantId: restaurant._id,
        items: [...quantities].map(([menuItemId, quantity]) => ({ menuItemId, quantity }))
      }
    },
    { upsert: true, new: true, runValidators: true }
  );
  res.json({ success: true });
}));

app.get("/api/orders/mine", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const orders = await Order.find({ customerId: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  const feedbackOrderIds = await Feedback.find({ customerId: req.user._id }, { orderId: 1 }).lean();
  const feedbackSet = new Set(feedbackOrderIds.map((entry) => String(entry.orderId)));
  const responses = (await ordersWithRestaurantDetails(orders))
    .map((order) => ({ ...order, feedbackSubmitted: feedbackSet.has(String(order._id)) }));
  res.json({ orders: responses });
}));

app.post("/api/orders/:id/reorder/prepare", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Order not found." });
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user._id }).lean();
  if (!order) return res.status(404).json({ error: "Order not found." });
  const restaurant = await Restaurant.findOne({
    _id: order.restaurantId,
    status: "APPROVED"
  }).lean();
  if (!restaurant) return res.status(404).json({ error: "This restaurant is no longer available." });

  const hasLatitude = req.body?.latitude !== undefined && req.body.latitude !== null && req.body.latitude !== "";
  const hasLongitude = req.body?.longitude !== undefined && req.body.longitude !== null && req.body.longitude !== "";
  if ((hasLatitude !== hasLongitude) ||
      (hasLatitude && (!isValidCoordinate(Number(req.body.latitude), -90, 90) ||
        !isValidCoordinate(Number(req.body.longitude), -180, 180)))) {
    return res.status(400).json({ error: "Provide both valid latitude and longitude coordinates, or neither." });
  }
  const deliveryLatitude = hasLatitude ? Number(req.body.latitude) : order.latitude;
  const deliveryLongitude = hasLongitude ? Number(req.body.longitude) : order.longitude;

  const menuItemIds = (order.items || []).map((item) => item.menuItemId);
  const [menuItems, currentPromotion] = await Promise.all([
    menuItemIds.length
      ? MenuItem.find({
        _id: { $in: menuItemIds },
        restaurantId: restaurant._id,
        active: true,
        $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
      }).lean()
      : [],
    order.promotionCode
      ? Promotion.findOne({
        restaurantId: restaurant._id,
        code: order.promotionCode,
        active: true,
        startsAt: { $lte: new Date() },
        $or: [{ endsAt: null }, { endsAt: { $gte: new Date() } }]
      }).lean()
      : null
  ]);
  const preview = buildReorderPreview(order, restaurant, menuItems, {
    deliveryLatitude,
    deliveryLongitude,
    currentPromotion
  });
  res.set("Cache-Control", "no-store");
  if (restaurant.availability !== "OPEN") {
    return res.status(409).json({ error: "This restaurant is currently closed.", preview });
  }
  if (!preview.items.length) {
    return res.status(409).json({ error: "None of the dishes from this order are currently available.", preview });
  }
  if (!preview.deliveryEligible) {
    return res.status(409).json({ error: "The selected delivery location is outside this restaurant's current service area.", preview });
  }
  return res.json({ preview });
}));

app.get("/api/orders/:id", auth(), roles("CUSTOMER", ...restaurantRoles), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Order not found." });
  const filter = req.user.role === "CUSTOMER"
    ? { _id: req.params.id, customerId: req.user._id }
    : { _id: req.params.id, restaurantId: (await restaurantForUser(req.user))._id };
  const order = await Order.findOne(filter).lean();
  if (!order) return res.status(404).json({ error: "Order not found." });
  res.set("Cache-Control", "no-store");
  res.json({ order: await orderWithRestaurantDetails(order) });
}));

app.get("/api/notifications", auth(), roles("CUSTOMER", ...restaurantRoles), asyncRoute(notificationList));

app.get("/api/notifications/unread-count", auth(), roles("CUSTOMER", ...restaurantRoles), asyncRoute(async (req, res) => {
  const scope = await notificationRecipient(req.user);
  const unreadCount = await notificationService.getUnreadNotificationCount(scope);
  res.set("Cache-Control", "no-store");
  res.json({ unreadCount });
}));

app.patch("/api/notifications/:id/read", auth(), roles("CUSTOMER", ...restaurantRoles), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Notification not found." });
  const scope = await notificationRecipient(req.user);
  const notification = await notificationService.markNotificationAsRead(req.params.id, scope);
  if (!notification) return res.status(404).json({ error: "Notification not found." });
  res.set("Cache-Control", "no-store");
  res.json({
    success: true,
    id: String(notification._id),
    isRead: notification.isRead,
    unreadCount: await notificationService.getUnreadNotificationCount(scope)
  });
}));

app.patch("/api/notifications/read-all", auth(), roles("CUSTOMER", ...restaurantRoles), asyncRoute(async (req, res) => {
  const scope = await notificationRecipient(req.user);
  const result = await notificationService.markAllNotificationsAsRead(scope);
  res.set("Cache-Control", "no-store");
  res.json({ success: true, modifiedCount: result.modifiedCount });
}));

app.post("/api/orders/track", asyncRoute(async (req, res) => {
  const reference = String(req.body.reference || "").trim().toUpperCase();
  const phone = String(req.body.phone || "").replace(/[^\d+]/g, "");
  if (!reference || !phone) return res.status(400).json({ error: "Order reference and checkout phone are required." });
  const order = await Order.findOne({ reference, customerId: null, "guest.phone": { $in: [phone, String(req.body.phone || "").trim()] } }).lean();
  if (!order) return res.status(404).json({ error: "We couldn't find an order matching that reference and phone number." });
  res.json({ order: await orderWithRestaurantDetails(order) });
}));

app.post("/api/orders/track/events", auth(false), asyncRoute(async (req, res) => {
  if (req.user) return res.status(403).json({ error: "Signed-in customers should use their authenticated order status stream." });
  const reference = String(req.body.reference || "").trim().toUpperCase();
  const submittedPhone = String(req.body.phone || "").trim();
  const phone = submittedPhone.replace(/[^\d+]/g, "");
  const order = await Order.findOne({
    reference,
    customerId: null,
    "guest.phone": { $in: [phone, submittedPhone] }
  }).select("_id").lean();
  if (!order) return res.status(404).json({ error: "We couldn't find an order matching that reference and phone number." });
  return openOrderStatusStream(req, res, "order", order._id);
}));

async function customerAddressList(userId) {
  const user = await User.findById(userId).lean();
  const addresses = Array.isArray(user?.addresses) ? user.addresses : [];
  return addresses
    .map((entry) => serializeCustomerAddress(entry))
    .sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
}

function customerAddressRouteHandlers() {
  return {
    list: async (req, res) => {
      const addresses = await customerAddressList(req.user._id);
      const primaryAddress = addresses.find((entry) => entry.isPrimary) || addresses[0] || null;
      res.json({ addresses, primaryAddress });
    },
    create: async (req, res) => {
      const user = await User.findById(req.user._id);
      if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
      const address = normalizeCustomerAddressInput(req.body);
      const saved = { ...address, createdAt: new Date(), updatedAt: new Date() };
      if (user.addresses.length === 0) saved.isPrimary = true;
      if (req.body.isPrimary === true || req.body.primary === true) saved.isPrimary = true;
      if (saved.isPrimary) {
        user.addresses.forEach((entry) => { entry.isPrimary = false; });
      }
      user.addresses.push(saved);
      user.primaryAddressId = saved.isPrimary ? user.addresses[user.addresses.length - 1]._id : user.primaryAddressId;
      await user.save();
      const created = serializeCustomerAddress(user.addresses[user.addresses.length - 1]);
      await writeAudit({
        user: req.user,
        action: "CUSTOMER_ADDRESS_CREATED",
        entity: "User",
        entityId: user._id,
        details: { addressId: String(user.addresses[user.addresses.length - 1]._id), primary: created.isPrimary }
      });
      res.status(201).json({ address: created, primaryAddress: created.isPrimary ? created : null });
    },
    update: async (req, res) => {
      const user = await User.findById(req.user._id);
      if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
      const entry = user.addresses.id(req.params.id);
      if (!entry) return res.status(404).json({ error: "This saved address was not found." });
      const nextAddress = normalizeCustomerAddressInput({ ...entry.toObject(), ...req.body }, entry);
      Object.assign(entry, nextAddress);
      entry.updatedAt = new Date();
      if (nextAddress.isPrimary) {
        user.addresses.forEach((item) => { item.isPrimary = item._id.equals(entry._id); });
      }
      if (!user.addresses.some((item) => item.isPrimary)) {
        user.addresses[0].isPrimary = true;
      }
      user.primaryAddressId = user.addresses.find((item) => item.isPrimary)?._id || null;
      await user.save();
      await writeAudit({
        user: req.user,
        action: "CUSTOMER_ADDRESS_UPDATED",
        entity: "User",
        entityId: user._id,
        details: { addressId: String(entry._id) }
      });
      res.json({ address: serializeCustomerAddress(entry), primaryAddress: serializeCustomerAddress(user.addresses.find((item) => item.isPrimary) || user.addresses[0] || null) });
    },
    remove: async (req, res) => {
      const user = await User.findById(req.user._id);
      if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
      const index = user.addresses.findIndex((entry) => String(entry._id) === String(req.params.id));
      if (index === -1) return res.status(404).json({ error: "This saved address was not found." });
      const [removed] = user.addresses.splice(index, 1);
      const remaining = user.addresses;
      if (removed.isPrimary || String(user.primaryAddressId) === String(req.params.id)) {
        user.primaryAddressId = remaining.length ? remaining[0]._id : null;
        if (remaining.length) remaining[0].isPrimary = true;
      }
      if (remaining.length && !remaining.some((entry) => entry.isPrimary)) {
        remaining[0].isPrimary = true;
        user.primaryAddressId = remaining[0]._id;
      }
      if (!remaining.length) user.primaryAddressId = null;
      await user.save();
      await writeAudit({
        user: req.user,
        action: "CUSTOMER_ADDRESS_REMOVED",
        entity: "User",
        entityId: user._id,
        details: { addressId: String(req.params.id) }
      });
      res.json({ removedId: String(req.params.id), primaryAddressId: user.primaryAddressId ? String(user.primaryAddressId) : null });
    },
    setPrimary: async (req, res) => {
      const user = await User.findById(req.user._id);
      if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
      const target = user.addresses.find((entry) => String(entry._id) === String(req.params.id));
      if (!target) return res.status(404).json({ error: "This saved address was not found." });
      user.addresses.forEach((entry) => { entry.isPrimary = String(entry._id) === String(req.params.id); });
      user.primaryAddressId = target._id;
      await user.save();
      await writeAudit({
        user: req.user,
        action: "CUSTOMER_ADDRESS_PRIMARY_CHANGED",
        entity: "User",
        entityId: user._id,
        details: { addressId: String(target._id) }
      });
      const primary = serializeCustomerAddress(target);
      res.json({ address: primary, primaryAddress: primary });
    }
  };
}

app.get(["/api/customer/addresses", "/api/customers/me/addresses", "/api/customers/addresses"], auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const addresses = await customerAddressList(req.user._id);
  const primaryAddress = addresses.find((entry) => entry.isPrimary) || addresses[0] || null;
  res.json({ addresses, primaryAddress });
}));

app.post(["/api/customer/addresses", "/api/customers/me/addresses", "/api/customers/addresses"], auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const handlers = customerAddressRouteHandlers();
  await handlers.create(req, res);
}));

app.put(["/api/customer/addresses/:id", "/api/customers/me/addresses/:id", "/api/customers/addresses/:id"], auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const handlers = customerAddressRouteHandlers();
  await handlers.update(req, res);
}));

app.patch(["/api/customer/addresses/:id", "/api/customers/me/addresses/:id", "/api/customers/addresses/:id"], auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const handlers = customerAddressRouteHandlers();
  await handlers.update(req, res);
}));

app.post(["/api/customer/addresses/:id/primary", "/api/customers/me/addresses/:id/primary", "/api/customers/addresses/:id/primary"], auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const handlers = customerAddressRouteHandlers();
  await handlers.setPrimary(req, res);
}));

app.delete(["/api/customer/addresses/:id", "/api/customers/me/addresses/:id", "/api/customers/addresses/:id"], auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const handlers = customerAddressRouteHandlers();
  await handlers.remove(req, res);
}));

function scheduledOrderHttpError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  return error;
}

async function appendScheduleNotification(order, recipientRole, schedulingStatus) {
  const entry = createScheduleOutboxEntry(order, recipientRole, schedulingStatus);
  if (!entry) return;
  await Order.updateOne(
    { _id: order._id },
    { $push: { notificationOutbox: entry } }
  );
  await notificationService.attemptOrderNotifications(order._id);
}

async function buildScheduledOrderCalculation({
  restaurantId,
  items,
  scheduledAt,
  promotionCode = "",
  latitude,
  longitude,
  skipCapacityCheck = false,
  now = new Date()
}) {
  if (!mongoose.isValidObjectId(restaurantId)) {
    throw scheduledOrderHttpError("Choose a valid restaurant.");
  }
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    throw scheduledOrderHttpError("Add between 1 and 50 items to your scheduled order.");
  }
  const restaurant = await Restaurant.findById(restaurantId).lean();
  if (!restaurant || restaurant.status !== "APPROVED") {
    throw scheduledOrderHttpError("This restaurant is not available for scheduling.", 404);
  }
  const slot = validateScheduleSlot(restaurant, scheduledAt, now);
  if (!slot.valid) throw scheduledOrderHttpError(slot.reason, 409);

  const delivery = validateScheduleDelivery(restaurant, latitude, longitude);
  if (!delivery.valid) throw scheduledOrderHttpError(delivery.reason, 400);

  const quantities = new Map();
  for (const item of items) {
    const id = String(item.menuItemId || "");
    const quantity = Number(item.quantity);
    if (!mongoose.isValidObjectId(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      throw scheduledOrderHttpError("Each item must have a valid menu item and quantity from 1 to 20.");
    }
    const totalQuantity = (quantities.get(id) || 0) + quantity;
    if (totalQuantity > 20) throw scheduledOrderHttpError("The maximum quantity for one menu item is 20.");
    quantities.set(id, totalQuantity);
  }
  const menuItems = await MenuItem.find({
    _id: { $in: [...quantities.keys()] },
    restaurantId,
    active: true,
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  }).lean();
  const menuValidation = validateScheduledMenu(menuItems, quantities, slot.scheduledAt);
  if (!menuValidation.valid) throw scheduledOrderHttpError(menuValidation.reason, 409);

  const capacityUnits = [...quantities.values()].reduce((sum, quantity) => sum + quantity, 0);
  const capacityAvailable = skipCapacityCheck || await scheduledCapacityAvailable({
    restaurantId,
    scheduledAt: slot.scheduledAt,
    units: capacityUnits,
    capacity: slot.settings.maxCapacity
  });
  if (!capacityAvailable) {
    throw scheduledOrderHttpError("This scheduling window is at capacity. Choose another time.", 409);
  }

  const orderItems = menuItems.map((item) => {
    const quantity = quantities.get(String(item._id));
    const unitPrice = effectiveMenuPrice(item);
    return {
      menuItemId: item._id,
      name: item.name,
      unitPrice,
      quantity,
      lineTotal: roundMoney(unitPrice * quantity),
      instructions: String((items.find((entry) => String(entry.menuItemId) === String(item._id)) || {}).instructions || "").slice(0, 250)
    };
  });
  const subtotal = roundMoney(orderItems.reduce((sum, item) => sum + item.lineTotal, 0));
  if (subtotal < restaurant.minOrder) {
    throw scheduledOrderHttpError(`The minimum order for this restaurant is ${currency} ${restaurant.minOrder.toFixed(2)}.`);
  }
  if (subtotal > restaurant.maxOrder) {
    throw scheduledOrderHttpError("This order is above the restaurant's maximum order value.");
  }

  let promotion = null;
  let discount = 0;
  const normalizedPromotionCode = String(promotionCode || "").trim().toUpperCase();
  if (normalizedPromotionCode) {
    promotion = await Promotion.findOne({
      code: normalizedPromotionCode,
      active: true,
      startsAt: { $lte: slot.scheduledAt },
      $or: [{ endsAt: null }, { endsAt: { $gte: slot.scheduledAt } }],
      $and: [{ $or: [{ restaurantId: null }, { restaurantId }] }]
    }).lean();
    if (!promotion) throw scheduledOrderHttpError("That promotion is not valid for the scheduled time.", 400);
    const calculation = calculatePromotionDiscount(promotion, {
      subtotal,
      subtotalBeforeDiscount: subtotal,
      menuItems,
      quantities,
      restaurantMinOrder: restaurant.minOrder,
      now: slot.scheduledAt
    });
    if (!calculation.valid) {
      throw scheduledOrderHttpError(calculation.reason || "That promotion is not valid for the scheduled time.", 400);
    }
    discount = calculation.discount;
  }
  const adminFee = Math.max(0, Number(process.env.CUSTOMER_ADMIN_FEE || 0));
  const total = roundMoney(Math.max(0, subtotal - discount) + adminFee);
  return {
    restaurant,
    slot,
    menuItems,
    quantities,
    orderItems,
    subtotal,
    discount,
    promotion,
    total,
    capacityUnits,
    adminFee,
    delivery,
    promotionCode: normalizedPromotionCode
  };
}

app.post("/api/orders/quote", orderQuoteRateLimit, auth(false), asyncRoute(async (req, res) => {
  if (req.user && req.user.role !== "CUSTOMER") return res.status(403).json({ error: "Only customers can request an order total." });
  const { restaurantId, items, latitude, longitude } = req.body;
  const promotionCode = String(req.body.promotionCode || "").trim().toUpperCase();
  if (!mongoose.isValidObjectId(restaurantId)) return res.status(400).json({ error: "Choose a valid restaurant." });
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    return res.status(400).json({ error: "Add between 1 and 50 items to your order." });
  }
  const restaurant = await Restaurant.findOne({ _id: restaurantId, status: "APPROVED", availability: "OPEN" });
  if (!restaurant) return res.status(409).json({ error: "This restaurant is not currently accepting orders." });
  if (!isValidCoordinate(Number(latitude), -90, 90) || !isValidCoordinate(Number(longitude), -180, 180) ||
      !isValidCoordinate(restaurant.latitude, -90, 90) || !isValidCoordinate(restaurant.longitude, -180, 180) ||
      !isValidServiceRadius(restaurant.serviceRadiusKm)) {
    return res.status(400).json({ error: "Choose a valid delivery location to see the order total." });
  }
  if (!isWithinServiceArea(Number(latitude), Number(longitude), restaurant.latitude, restaurant.longitude, restaurant.serviceRadiusKm)) {
    return res.status(400).json({ error: "This delivery location is outside the restaurant's delivery area." });
  }
  const quantities = new Map();
  for (const item of items) {
    const id = String(item.menuItemId || "");
    const quantity = Number(item.quantity);
    if (!mongoose.isValidObjectId(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({ error: "Each item must have a valid menu item and quantity from 1 to 20." });
    }
    const totalQuantity = (quantities.get(id) || 0) + quantity;
    if (totalQuantity > 20) return res.status(400).json({ error: "The maximum quantity for one menu item is 20." });
    quantities.set(id, totalQuantity);
  }
  const menuItems = await MenuItem.find({
    _id: { $in: [...quantities.keys()] },
    restaurantId,
    active: true,
    availability: "AVAILABLE",
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  });
  if (menuItems.length !== quantities.size) return res.status(409).json({ error: "One or more items are unavailable. Refresh the menu and try again." });
  if (menuItems.some((item) => !isMenuItemWithinAvailability(item))) {
    return res.status(409).json({ error: "One or more items are outside their available hours. Refresh the menu and try again." });
  }
  const subtotal = roundMoney(menuItems.reduce((sum, item) => sum + effectiveMenuPrice(item) * quantities.get(String(item._id)), 0));
  if (subtotal < restaurant.minOrder) return res.status(400).json({ error: `The minimum order for this restaurant is ${currency} ${restaurant.minOrder.toFixed(2)}.` });
  if (subtotal > restaurant.maxOrder) return res.status(400).json({ error: "This order is above the restaurant's maximum order value." });
  let discount = 0;
  let freeDelivery = false;
  if (promotionCode) {
    const promotion = await Promotion.findOne({
      code: promotionCode,
      active: true,
      startsAt: { $lte: new Date() },
      $or: [{ endsAt: null }, { endsAt: { $gte: new Date() } }],
      $and: [{ $or: [{ restaurantId: null }, { restaurantId }] }]
    });
    if (!promotion) {
      return res.status(400).json({ error: "That promotion is not valid for this order." });
    }
    const calculation = calculatePromotionDiscount(promotion, {
      subtotal,
      subtotalBeforeDiscount: subtotal,
      menuItems,
      quantities,
      restaurantMinOrder: restaurant.minOrder
    });
    if (!calculation.valid) return res.status(400).json({ error: calculation.reason || "That promotion is not valid for this order." });
    discount = calculation.discount;
    freeDelivery = calculation.freeDelivery === true;
  }
  const deliveryFee = 0;
  const serviceFee = Math.max(0, Number(process.env.CUSTOMER_ADMIN_FEE || 0));
  res.json({
    quote: {
      subtotal,
      discount,
      deliveryFee,
      serviceFee,
      total: roundMoney(Math.max(0, subtotal - discount) + deliveryFee + serviceFee),
      currency,
      promotionCode,
      freeDelivery
    }
  });
}));

app.post("/api/orders/schedule/quote", orderQuoteRateLimit, auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const calculation = await buildScheduledOrderCalculation({
    restaurantId: req.body.restaurantId,
    items: req.body.items,
    scheduledAt: req.body.scheduledAt,
    promotionCode: req.body.promotionCode,
    latitude: req.body.latitude,
    longitude: req.body.longitude
  });
  res.set("Cache-Control", "no-store");
  res.json({
    quote: {
      subtotal: calculation.subtotal,
      discount: calculation.discount,
      deliveryFee: 0,
      serviceFee: calculation.adminFee,
      total: calculation.total,
      currency,
      promotionCode: calculation.promotionCode,
      scheduledAt: calculation.slot.scheduledAt.toISOString(),
      scheduledPreparationAt: new Date(
        calculation.slot.scheduledAt.getTime() -
        calculation.restaurant.preparationMinutes * 60 * 1000
      ).toISOString(),
      restaurantConfirmationRequired: true,
      pricingPolicy: "The customer-confirmed quote is stored as an immutable snapshot. The restaurant must accept it without changing the price."
    }
  });
}));

app.post("/api/orders/schedule", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const idempotencyKey = String(req.get("Idempotency-Key") || req.body.idempotencyKey || "").trim();
  if (!idempotencyKey || idempotencyKey.length > 100) {
    return res.status(400).json({ error: "A valid scheduled-order request key is required." });
  }
  const previous = await Order.findOne({ idempotencyKey }).lean();
  if (previous) {
    if (String(previous.customerId) !== String(req.user._id)) {
      return res.status(409).json({ error: "This scheduled-order request key has already been used." });
    }
    return res.status(200).json({ order: await orderWithRestaurantDetails(previous), duplicate: true });
  }

  const orderAddress = typeof req.body.address === "string" ? req.body.address.trim() : "";
  if (orderAddress.length < 5) {
    return res.status(400).json({ error: "Enter a delivery address with at least 5 characters." });
  }
  const calculation = await buildScheduledOrderCalculation({
    restaurantId: req.body.restaurantId,
    items: req.body.items,
    scheduledAt: req.body.scheduledAt,
    promotionCode: req.body.promotionCode,
    latitude: req.body.latitude,
    longitude: req.body.longitude
  });
  const registration = await RestaurantRegistration.findOne({
    restaurantId: calculation.restaurant._id,
    status: "APPROVED",
    activatedAt: { $ne: null }
  }).select("details.paymentMethods").sort({ updatedAt: -1 }).lean();
  const availablePaymentMethods = Array.isArray(registration?.details?.paymentMethods) && registration.details.paymentMethods.length
    ? registration.details.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
    : Array.isArray(calculation.restaurant.paymentMethods) && calculation.restaurant.paymentMethods.length
      ? calculation.restaurant.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
      : ["CASH_TO_RESTAURANT"];
  const paymentMethod = req.body.paymentMethod === undefined ? "CASH_TO_RESTAURANT" : req.body.paymentMethod;
  if (!PAYMENT_METHODS.includes(paymentMethod) || !availablePaymentMethods.includes(paymentMethod)) {
    return res.status(400).json({ error: "Choose a payment method offered by this restaurant." });
  }

  const customerTerms = await currentCustomerTerms();
  let customerTermsAcceptedAt;
  try {
    customerTermsAcceptedAt = validateOrderTermsAcknowledgement(req.user, req.body, customerTerms);
  } catch (error) {
    return res.status(error.status || 409).json({
      error: error.message,
      termsVersion: error.termsVersion || customerTerms.version
    });
  }

  let capacityReservation;
  try {
    capacityReservation = await reserveScheduledCapacity({
      restaurantId: calculation.restaurant._id,
      scheduledAt: calculation.slot.scheduledAt,
      units: calculation.capacityUnits,
      capacity: calculation.slot.settings.maxCapacity
    });
  } catch (error) {
    return res.status(409).json({ error: "This scheduling window is at capacity. Choose another time." });
  }

  const today = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10).replaceAll("-", "");
  const reference = `KAB-${today}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const orderId = new mongoose.Types.ObjectId();
  const whatsappOutboxEntries = createWhatsAppOrderOutboxEntries(
    orderId,
    req.user._id,
    calculation.restaurant._id
  );
  const autoConfirmed = calculation.slot.settings.acceptancePreference === "AUTO";
  const scheduledPreparationAt = new Date(
    calculation.slot.scheduledAt.getTime() -
    calculation.restaurant.preparationMinutes * 60 * 1000
  );
  const scheduleRestaurantEntry = createScheduleOutboxEntry({
    _id: orderId,
    customerId: req.user._id,
    restaurantId: calculation.restaurant._id
  }, "RESTAURANT", autoConfirmed ? "CONFIRMED" : "REQUESTED");
  const scheduleCustomerEntry = autoConfirmed
    ? createScheduleOutboxEntry({
      _id: orderId,
      customerId: req.user._id,
      restaurantId: calculation.restaurant._id
    }, "CUSTOMER", "CONFIRMED")
    : null;
  const orderData = {
    _id: orderId,
    reference,
    idempotencyKey,
    customerId: req.user._id,
    guest: { name: req.user.name, phone: String(req.user.phone).replace(/[^\d+]/g, "") },
    restaurantId: calculation.restaurant._id,
    restaurantName: calculation.restaurant.name,
    items: calculation.orderItems,
    address: orderAddress,
    latitude: calculation.delivery.latitude,
    longitude: calculation.delivery.longitude,
    subtotal: calculation.subtotal,
    discount: calculation.discount,
    deliveryFee: 0,
    adminFee: calculation.adminFee,
    tax: 0,
    total: calculation.total,
    currency,
    promotionCode: calculation.promotionCode,
    promotionId: calculation.promotion?._id || null,
    promotionSnapshot: calculation.promotion ? {
      code: calculation.promotion.code,
      title: calculation.promotion.title,
      promotionType: calculation.promotion.promotionType,
      discountType: calculation.promotion.discountType,
      discountValue: calculation.promotion.discountValue
    } : null,
    paymentMethod,
    estimatedPreparationMinutes: calculation.restaurant.preparationMinutes,
    customerTermsVersion: customerTerms.version,
    customerTermsAcceptedAt,
    isScheduled: true,
    scheduledDeliveryAt: calculation.slot.scheduledAt,
    scheduledPreparationAt,
    schedulingStatus: autoConfirmed ? "CONFIRMED" : "REQUESTED",
    scheduleConfirmedAt: autoConfirmed ? new Date() : null,
    scheduleVersion: 1,
    lastScheduleValidationAt: new Date(),
    scheduleCapacityKey: capacityReservation.capacityKey,
    scheduleCapacityUnits: calculation.capacityUnits,
    scheduleWorkerNextAttemptAt: autoConfirmed
      ? new Date(scheduledPreparationAt.getTime() - 15 * 60 * 1000)
      : null,
    notificationOutbox: [
      createRestaurantOrderOutboxEntry(`${idempotencyKey}:NEW_SCHEDULED_ORDER`, calculation.restaurant._id),
      scheduleRestaurantEntry,
      scheduleCustomerEntry,
      ...whatsappOutboxEntries
    ].filter(Boolean),
    statusHistory: [{ previousStatus: "", status: "RESTAURANT_PENDING", changedBy: "SYSTEM", role: "SYSTEM" }]
  };
  let order;
  try {
    order = await Order.create(orderData);
    if (calculation.promotion) {
      await Promotion.updateOne({ _id: calculation.promotion._id }, { $inc: { usageCount: 1 } });
    }
  } catch (error) {
    await releaseScheduledCapacity({
      capacityKey: capacityReservation.capacityKey,
      units: calculation.capacityUnits
    });
    if (error?.code === 11000) {
      const duplicate = await Order.findOne({ idempotencyKey }).lean();
      if (duplicate && String(duplicate.customerId) === String(req.user._id)) {
        return res.status(200).json({ order: await orderWithRestaurantDetails(duplicate), duplicate: true });
      }
    }
    throw error;
  }
  if (autoConfirmed) {
    order = await changeOrderStatus(order, "ACCEPTED", null, "Scheduled order automatically confirmed.");
  }
  await notificationService.attemptOrderNotifications(order._id);
  await writeAudit({
    user: req.user,
    action: "SCHEDULED_ORDER_CREATED",
    entity: "Order",
    entityId: order._id,
    details: {
      reference,
      restaurantId: calculation.restaurant._id,
      scheduledDeliveryAt: calculation.slot.scheduledAt,
      total: calculation.total,
      autoConfirmed
    }
  });
  res.status(201).json({ order: await orderWithRestaurantDetails(order), scheduled: true });
}));

app.post("/api/orders", auth(false), asyncRoute(async (req, res) => {
  const { restaurantId, items, address, latitude, longitude, promotionCode } = req.body;
  if (req.user && req.user.role !== "CUSTOMER") return res.status(403).json({ error: "Only customer accounts can place orders." });
  if (!req.user) return res.status(401).json({ error: "Verify your phone number with Firebase before placing an order." });
  let orderAddress = typeof address === "string" ? address.trim() : "";
  let orderLatitude = latitude;
  let orderLongitude = longitude;
  const savedAddressId = String(req.body.savedAddressId || req.body.addressId || "").trim();
  if (savedAddressId) {
    const user = await User.findById(req.user._id).select("addresses primaryAddressId");
    if (!user) return res.status(404).json({ error: "Your customer profile could not be found." });
    const savedAddress = user.addresses.find((entry) => String(entry._id) === savedAddressId);
    if (!savedAddress) return res.status(404).json({ error: "The selected saved address could not be found." });
    if (savedAddress.latitude !== null && savedAddress.longitude !== null && isValidCoordinate(Number(savedAddress.latitude), -90, 90) && isValidCoordinate(Number(savedAddress.longitude), -180, 180)) {
      orderLatitude = Number(savedAddress.latitude);
      orderLongitude = Number(savedAddress.longitude);
    }
    const addressParts = [
      savedAddress.recipientName,
      savedAddress.buildingNumber,
      savedAddress.streetNumber,
      savedAddress.streetName,
      savedAddress.roomNumber ? `Room ${savedAddress.roomNumber}` : "",
      savedAddress.floorNumber ? `Floor ${savedAddress.floorNumber}` : "",
      savedAddress.zone,
      savedAddress.area,
      savedAddress.city,
      savedAddress.country,
      savedAddress.landmark ? `Landmark: ${savedAddress.landmark}` : "",
      savedAddress.deliveryInstructions ? `Instructions: ${savedAddress.deliveryInstructions}` : "",
      savedAddress.customLabel && savedAddress.labelType === "OTHER" ? savedAddress.customLabel : ""
    ].filter(Boolean);
    orderAddress = addressParts.join(", ") || orderAddress;
  }
  const idempotencyKey = String(req.get("Idempotency-Key") || req.body.idempotencyKey || "").trim();
  if (!idempotencyKey || idempotencyKey.length > 100) return res.status(400).json({ error: "A valid order request key is required." });
  const previous = await Order.findOne({ idempotencyKey });
  if (previous) {
    const signedOwner = req.user && previous.customerId && String(previous.customerId) === String(req.user._id);
    if (!signedOwner) return res.status(409).json({ error: "This order request key has already been used." });
    return res.status(200).json({ order: await orderWithRestaurantDetails(previous), duplicate: true });
  }
  const signedCustomer = req.user && req.user.role === "CUSTOMER" ? req.user : null;
  let customerTerms;
  let customerTermsAcceptanceRequired;
  let customerTermsAcceptedAt;
  if (!mongoose.isValidObjectId(restaurantId)) return res.status(400).json({ error: "Choose a valid restaurant." });
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    return res.status(400).json({ error: "Add between 1 and 50 items to your order." });
  }
  if (typeof orderAddress !== "string" || orderAddress.trim().length < 5) {
    return res.status(400).json({ error: "Enter a delivery address with at least 5 characters." });
  }
  const restaurant = await Restaurant.findOne({ _id: restaurantId, status: "APPROVED" });
  if (!restaurant) return res.status(404).json({ error: "This restaurant is not available for ordering." });
  if (restaurant.availability !== "OPEN") return res.status(409).json({ error: "This restaurant is not accepting orders right now." });
  let sourceSearchEventId = null;
  if (searchOrderAttributionEnabled && mongoose.isValidObjectId(req.body.searchId)) {
    const sourceSearchEvent = await AiSearchEvent.findOne({
      _id: req.body.searchId,
      actorId: signedCustomer?._id || null,
      restaurantIds: restaurant._id
    }).select("_id").lean();
    sourceSearchEventId = sourceSearchEvent?._id || null;
  }
  const registration = await RestaurantRegistration.findOne({
    restaurantId: restaurant._id,
    status: "APPROVED",
    activatedAt: { $ne: null }
  }).select("details.paymentMethods").sort({ updatedAt: -1 }).lean();
  const availablePaymentMethods = Array.isArray(registration?.details?.paymentMethods) && registration.details.paymentMethods.length
    ? registration.details.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
    : Array.isArray(restaurant.paymentMethods) && restaurant.paymentMethods.length
      ? restaurant.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
      : ["CASH_TO_RESTAURANT"];
  const paymentMethod = req.body.paymentMethod === undefined ? "CASH_TO_RESTAURANT" : req.body.paymentMethod;
  if (!PAYMENT_METHODS.includes(paymentMethod) || !availablePaymentMethods.includes(paymentMethod)) {
    return res.status(400).json({ error: "Choose a payment method offered by this restaurant." });
  }
  const hasLatitude = orderLatitude !== undefined && orderLatitude !== null && orderLatitude !== "";
  const hasLongitude = orderLongitude !== undefined && orderLongitude !== null && orderLongitude !== "";
  if (hasLatitude !== hasLongitude || !hasLatitude ||
      !isValidCoordinate(Number(orderLatitude), -90, 90) || !isValidCoordinate(Number(orderLongitude), -180, 180)) {
    return res.status(400).json({ error: "Choose your delivery location on the map before placing your order." });
  }
  if (!isValidCoordinate(restaurant.latitude, -90, 90) ||
      !isValidCoordinate(restaurant.longitude, -180, 180) ||
      !isValidServiceRadius(restaurant.serviceRadiusKm)) {
    return res.status(409).json({ error: "This restaurant has not configured its free-delivery area yet." });
  }
  if (!isWithinServiceArea(Number(orderLatitude), Number(orderLongitude), restaurant.latitude, restaurant.longitude, restaurant.serviceRadiusKm)) {
    return res.status(400).json({ error: "This delivery location is outside the restaurant's free-delivery area." });
  }
  const quantities = new Map();
  for (const item of items) {
    const id = String(item.menuItemId || "");
    const quantity = Number(item.quantity);
    if (!mongoose.isValidObjectId(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({ error: "Each item must have a valid menu item and quantity from 1 to 20." });
    }
    const totalQuantity = (quantities.get(id) || 0) + quantity;
    if (totalQuantity > 20) return res.status(400).json({ error: "The maximum quantity for one menu item is 20." });
    quantities.set(id, totalQuantity);
  }
  const menuItems = await MenuItem.find({
    _id: { $in: [...quantities.keys()] },
    restaurantId,
    active: true,
    availability: "AVAILABLE",
    $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
  });
  if (menuItems.length !== quantities.size) return res.status(409).json({ error: "One or more items are unavailable. Refresh the menu and try again." });
  if (menuItems.some((item) => !isMenuItemWithinAvailability(item))) {
    return res.status(409).json({ error: "One or more items are outside their available hours. Refresh the menu and try again." });
  }
  const orderItems = menuItems.map((menuItem) => ({
    menuItemId: menuItem._id,
    name: menuItem.name,
    unitPrice: effectiveMenuPrice(menuItem),
    quantity: quantities.get(String(menuItem._id)),
    lineTotal: roundMoney(effectiveMenuPrice(menuItem) * quantities.get(String(menuItem._id))),
    instructions: String((items.find((entry) => String(entry.menuItemId) === String(menuItem._id)) || {}).instructions || "").slice(0, 250)
  }));
  const subtotal = roundMoney(orderItems.reduce((sum, item) => sum + item.lineTotal, 0));
  if (subtotal < restaurant.minOrder) return res.status(400).json({ error: `The minimum order for this restaurant is ${currency} ${restaurant.minOrder.toFixed(2)}.` });
  if (subtotal > restaurant.maxOrder) return res.status(400).json({ error: "This order is above the restaurant's maximum order value." });
  let discount = 0;
  let promotion = null;
  if (promotionCode) {
    promotion = await Promotion.findOne({
      code: String(promotionCode).trim().toUpperCase(),
      active: true,
      startsAt: { $lte: new Date() },
      $or: [{ endsAt: null }, { endsAt: { $gte: new Date() } }],
      $and: [{ $or: [{ restaurantId: null }, { restaurantId }] }]
    });
    if (!promotion) return res.status(400).json({ error: "That promotion is not valid for this order." });
    const calculation = calculatePromotionDiscount(promotion, {
      subtotal,
      subtotalBeforeDiscount: subtotal,
      menuItems,
      quantities,
      restaurantMinOrder: restaurant.minOrder
    });
    if (!calculation.valid) {
      return res.status(400).json({ error: calculation.reason || "That promotion is not valid for this order." });
    }
    discount = calculation.discount;
  }
  const deliveryFee = 0;
  const adminFee = Math.max(0, Number(process.env.CUSTOMER_ADMIN_FEE || 0));
  const total = roundMoney(Math.max(0, subtotal - discount) + deliveryFee + adminFee);
  customerTerms = await currentCustomerTerms();
  customerTermsAcceptanceRequired = customerNeedsTermsAcceptance(signedCustomer, customerTerms);
  try {
    customerTermsAcceptedAt = validateOrderTermsAcknowledgement(signedCustomer, req.body, customerTerms);
  } catch (error) {
    return res.status(error.status || 409).json({ error: error.message, termsVersion: error.termsVersion || customerTerms.version });
  }
  const today = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10).replaceAll("-", "");
  const reference = `KAB-${today}-${require("crypto").randomBytes(4).toString("hex").toUpperCase()}`;
  const orderId = new mongoose.Types.ObjectId();
  const whatsappOutboxEntries = createWhatsAppOrderOutboxEntries(
    orderId,
    signedCustomer?._id,
    restaurant._id
  );
  const order = await Order.create({
    _id: orderId,
    reference,
    idempotencyKey,
    customerId: signedCustomer ? signedCustomer._id : null,
    guest: { name: signedCustomer.name, phone: String(signedCustomer.phone).replace(/[^\d+]/g, "") },
    sourceSearchEventId,
    restaurantId: restaurant._id,
    restaurantName: restaurant.name,
    items: orderItems,
    address: orderAddress.trim(),
    latitude: Number(orderLatitude),
    longitude: Number(orderLongitude),
    subtotal,
    discount,
    deliveryFee,
    adminFee,
    tax: 0,
    total,
    currency,
    promotionCode: promotion ? promotion.code : "",
    promotionId: promotion ? promotion._id : null,
    promotionSnapshot: promotion ? {
      code: promotion.code,
      title: promotion.title,
      promotionType: promotion.promotionType,
      discountType: promotion.discountType,
      discountValue: promotion.discountValue
    } : null,
    paymentMethod,
    estimatedPreparationMinutes: restaurant.preparationMinutes,
    customerTermsVersion: customerTerms.version,
    customerTermsAcceptedAt,
    notificationOutbox: [
      createRestaurantOrderOutboxEntry(`${idempotencyKey}:NEW_ORDER`, restaurant._id),
      ...whatsappOutboxEntries
    ],
    statusHistory: [{ previousStatus: "", status: "RESTAURANT_PENDING", changedBy: "SYSTEM", role: "SYSTEM" }]
  });
  if (promotion) {
    await Promotion.updateOne({ _id: promotion._id }, { $inc: { usageCount: 1 } });
    await PromotionEvent.create({
      promotionId: promotion._id,
      restaurantId: promotion.restaurantId || restaurant._id,
      customerId: signedCustomer ? signedCustomer._id : null,
      eventType: "PURCHASE",
      orderId: order._id,
      revenue: total,
      metadata: { subtotal, discount }
    });
  }
  if (sourceSearchEventId) {
    try {
      await AiSearchEvent.updateOne(
        { _id: sourceSearchEventId },
        { $inc: { convertedOrderCount: 1 } }
      );
    } catch (error) {
      console.error("Could not record AI search order conversion.", {
        orderId: String(order._id),
        searchEventId: String(sourceSearchEventId),
        error
      });
    }
  }
  await notificationService.attemptOrderNotifications(order._id);
  await CustomerCart.deleteOne({ customerId: signedCustomer._id });
  if (customerTermsAcceptanceRequired) {
    await User.findByIdAndUpdate(signedCustomer._id, {
      $set: {
        customerTermsVersion: customerTerms.version,
        customerTermsAcceptedAt
      }
    });
  }
  await writeAudit({ user: signedCustomer, action: "ORDER_CREATED", entity: "Order", entityId: order._id, details: { reference, restaurantId: restaurant._id, total } });
  publishOrderStatusEvent(order, "", "ORDER_CREATED");
  res.status(201).json({ order: await orderWithRestaurantDetails(order) });
}));

app.post("/api/orders/:id/cancel", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user._id });
  if (!order) return res.status(404).json({ error: "Order not found." });
  const windowMs = Math.max(0, Number(process.env.CUSTOMER_CANCELLATION_WINDOW_MINUTES || 5)) * 60 * 1000;
  if (Date.now() - order.createdAt.getTime() > windowMs || !canTransition(order.status, "CANCELLED")) {
    return res.status(409).json({ error: "This order can no longer be cancelled in the app. Please contact support." });
  }
  const updated = await changeOrderStatus(order, "CANCELLED", req.user, String(req.body.reason || "Customer requested cancellation").slice(0, 250));
  res.json({ order: await orderWithRestaurantDetails(updated) });
}));

app.post("/api/orders/:id/schedule/cancel", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const order = await Order.findOne({
    _id: req.params.id,
    customerId: req.user._id,
    isScheduled: true
  });
  if (!order) return res.status(404).json({ error: "Scheduled order not found." });
  if (!["REQUESTED", "CONFIRMED"].includes(order.schedulingStatus) ||
      !["RESTAURANT_PENDING", "ACCEPTED"].includes(order.status)) {
    return res.status(409).json({ error: "This scheduled order can no longer be cancelled." });
  }
  const restaurant = await Restaurant.findById(order.restaurantId).lean();
  const cutoffMinutes = normalizeSchedulingSettings(restaurant?.scheduling).cutoffMinutes;
  if (!order.scheduledDeliveryAt ||
      Date.now() >= order.scheduledDeliveryAt.getTime() - cutoffMinutes * 60 * 1000) {
    return res.status(409).json({ error: "The scheduling cancellation cutoff has passed." });
  }
  const reason = String(req.body.reason || "Customer cancelled the scheduled order.").slice(0, 500);
  let updated = await changeOrderStatus(order, "CANCELLED", req.user, reason);
  updated.schedulingStatus = "CANCELLED";
  updated.scheduleCancelledAt = new Date();
  updated.scheduleCancellationReason = reason;
  updated.scheduleVersion += 1;
  await updated.save();
  await appendScheduleNotification(updated, "CUSTOMER", "CANCELLED");
  await releaseScheduledCapacity({
    capacityKey: updated.scheduleCapacityKey,
    units: updated.scheduleCapacityUnits
  });
  await writeAudit({
    user: req.user,
    action: "SCHEDULED_ORDER_CANCELLED",
    entity: "Order",
    entityId: updated._id,
    details: { reason }
  });
  res.json({ order: await orderWithRestaurantDetails(updated) });
}));

app.patch("/api/orders/:id/schedule", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const order = await Order.findOne({
    _id: req.params.id,
    customerId: req.user._id,
    isScheduled: true,
    schedulingStatus: "REQUESTED"
  });
  if (!order) return res.status(404).json({ error: "Scheduled order not found." });
  const calculation = await buildScheduledOrderCalculation({
    restaurantId: order.restaurantId,
    items: order.items,
    scheduledAt: req.body.scheduledAt,
    promotionCode: order.promotionCode,
    latitude: order.latitude,
    longitude: order.longitude
  });
  if (calculation.total !== order.total) {
    return res.status(409).json({
      error: "The current price no longer matches the confirmed quote. Confirm the updated price before changing the schedule.",
      currentTotal: calculation.total,
      confirmedTotal: order.total
    });
  }
  const oldCapacityKey = order.scheduleCapacityKey;
  const oldCapacityUnits = order.scheduleCapacityUnits;
  await releaseScheduledCapacity({ capacityKey: oldCapacityKey, units: oldCapacityUnits });
  let capacityReservation;
  try {
    capacityReservation = await reserveScheduledCapacity({
      restaurantId: order.restaurantId,
      scheduledAt: calculation.slot.scheduledAt,
      units: calculation.capacityUnits,
      capacity: calculation.slot.settings.maxCapacity
    });
  } catch (error) {
    await reserveScheduledCapacity({
      restaurantId: order.restaurantId,
      scheduledAt: order.scheduledDeliveryAt,
      units: oldCapacityUnits,
      capacity: calculation.slot.settings.maxCapacity
    });
    return res.status(409).json({ error: "The new scheduling window is at capacity." });
  }
  order.scheduledDeliveryAt = calculation.slot.scheduledAt;
  order.scheduledPreparationAt = new Date(
    calculation.slot.scheduledAt.getTime() -
    calculation.restaurant.preparationMinutes * 60 * 1000
  );
  order.scheduleCapacityKey = capacityReservation.capacityKey;
  order.scheduleCapacityUnits = calculation.capacityUnits;
  order.scheduleVersion += 1;
  order.lastScheduleValidationAt = new Date();
  await order.save();
  await writeAudit({
    user: req.user,
    action: "SCHEDULED_ORDER_CHANGED",
    entity: "Order",
    entityId: order._id,
    details: { scheduledDeliveryAt: order.scheduledDeliveryAt, scheduleVersion: order.scheduleVersion }
  });
  res.json({ order: await orderWithRestaurantDetails(order) });
}));

app.post("/api/orders/guest/cancel", asyncRoute(async (req, res) => {
  const reference = String(req.body.reference || "").trim().toUpperCase();
  const submittedPhone = String(req.body.phone || "").trim();
  const phone = submittedPhone.replace(/[^\d+]/g, "");
  const order = await Order.findOne({ reference, customerId: null, "guest.phone": { $in: [phone, submittedPhone] } });
  if (!order) return res.status(404).json({ error: "We couldn't find an order matching that reference and phone number." });
  const windowMs = Math.max(0, Number(process.env.CUSTOMER_CANCELLATION_WINDOW_MINUTES || 5)) * 60 * 1000;
  if (Date.now() - order.createdAt.getTime() > windowMs || !canTransition(order.status, "CANCELLED")) {
    return res.status(409).json({ error: "This order can no longer be cancelled in the app. Please contact support." });
  }
  const updated = await changeOrderStatus(order, "CANCELLED", null, String(req.body.reason || "Guest requested cancellation").slice(0, 250));
  res.json({ order: await orderWithRestaurantDetails(updated) });
}));

app.post("/api/orders/:id/rating", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const stars = Number(req.body.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: "Choose a rating from 1 to 5 stars." });
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user._id, status: "CLOSED" });
  if (!order) return res.status(400).json({ error: "Only your completed orders can be rated." });
  const rating = await Rating.create({ orderId: order._id, customerId: req.user._id, restaurantId: order.restaurantId, stars, comment: String(req.body.comment || "").slice(0, 1000) });
  await refreshRestaurantRating(order.restaurantId);
  res.status(201).json({ rating });
}));

app.get("/api/orders/:id/feedback", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user._id, status: "CLOSED" }).lean();
  if (!order) return res.status(404).json({ error: "That completed order was not found for this customer." });
  const feedback = await Feedback.findOne({ orderId: order._id }).lean();
  res.json({ feedbackExists: Boolean(feedback), feedback: feedback || null });
}));

app.post("/api/orders/:id/feedback", auth(), roles("CUSTOMER"), asyncRoute(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user._id, status: "CLOSED" });
  if (!order) return res.status(404).json({ error: "Only your completed orders may receive feedback." });
  if (await Feedback.exists({ orderId: order._id })) {
    return res.status(409).json({ error: "Feedback has already been submitted for this order. It cannot be edited after submission." });
  }
  const feedbackPayload = validateFeedbackSubmission(req.body);
  const feedback = await Feedback.create({
    orderId: order._id,
    customerId: req.user._id,
    customerContact: req.user.phone || "",
    restaurantId: order.restaurantId,
    overallRating: feedbackPayload.overallRating,
    foodRating: feedbackPayload.foodRating,
    deliveryRating: feedbackPayload.deliveryRating,
    comment: feedbackPayload.comment,
    submittedAt: new Date()
  });
  await refreshRestaurantRating(order.restaurantId);
  await writeAudit({
    user: req.user,
    action: "ORDER_FEEDBACK_SUBMITTED",
    entity: "Feedback",
    entityId: feedback._id,
    details: { orderId: order._id, restaurantId: order.restaurantId, overallRating: feedback.overallRating }
  });
  res.status(201).json({ feedback });
}));

app.get("/api/restaurant/me", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const registration = await RestaurantRegistration.findOne({
    restaurantId: restaurant._id,
    status: "APPROVED",
    activatedAt: { $ne: null }
  }).select("details.paymentMethods").sort({ updatedAt: -1 }).lean();
  const paymentMethods = Array.isArray(registration?.details?.paymentMethods) && registration.details.paymentMethods.length
    ? registration.details.paymentMethods.filter((method) => PAYMENT_METHODS.includes(method))
    : restaurant.paymentMethods?.filter((method) => PAYMENT_METHODS.includes(method)) || ["CASH_TO_RESTAURANT"];
  res.json({ restaurant: { ...restaurant.toObject(), paymentMethods } });
}));

app.patch("/api/restaurant/me", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const fields = ["name", "hotelName", "cuisine", "description", "address", "latitude", "longitude", "serviceRadiusKm", "phone", "whatsapp", "email", "preparationMinutes", "minOrder", "maxOrder", "category"];
  const updates = {};
  for (const field of fields) {
    if (Object.hasOwn(req.body, field)) updates[field] = req.body[field];
  }
  if (Object.hasOwn(req.body, "paymentMethods")) {
    if (!Array.isArray(req.body.paymentMethods) || !req.body.paymentMethods.length ||
        req.body.paymentMethods.some((method) => !PAYMENT_METHODS.includes(method)) ||
        new Set(req.body.paymentMethods).size !== req.body.paymentMethods.length) {
      return res.status(400).json({ error: "Select at least one valid payment method." });
    }
    updates.paymentMethods = req.body.paymentMethods;
  }
  if (typeof updates.name !== "undefined" && (!String(updates.name).trim() || String(updates.name).length > 120)) {
    return res.status(400).json({ error: "Restaurant name is required and must be 120 characters or fewer." });
  }
  if (typeof updates.address !== "undefined" && (!String(updates.address).trim() || String(updates.address).length > 300)) {
    return res.status(400).json({ error: "A valid restaurant address is required." });
  }
  if (typeof updates.cuisine !== "undefined") {
    updates.cuisine = (Array.isArray(updates.cuisine) ? updates.cuisine : String(updates.cuisine).split(","))
      .map((value) => String(value).trim()).filter(Boolean).slice(0, 12);
  }
  for (const field of ["latitude", "longitude", "serviceRadiusKm", "preparationMinutes", "minOrder", "maxOrder"]) {
    if (typeof updates[field] !== "undefined" && updates[field] !== null) {
      updates[field] = Number(updates[field]);
      if (!Number.isFinite(updates[field])) return res.status(400).json({ error: `${field} must be a valid number.` });
    }
  }
  const latitude = Object.hasOwn(updates, "latitude") ? updates.latitude : restaurant.latitude;
  const longitude = Object.hasOwn(updates, "longitude") ? updates.longitude : restaurant.longitude;
  if ((latitude === null) !== (longitude === null)
    || (latitude !== null && (!isValidCoordinate(latitude, -90, 90) || !isValidCoordinate(longitude, -180, 180)))) {
    return res.status(400).json({ error: "Provide both valid map coordinates, or leave both blank." });
  }
  if (typeof updates.serviceRadiusKm !== "undefined" && !isValidServiceRadius(updates.serviceRadiusKm)) {
    return res.status(400).json({ error: "Service radius must be between 0.5 and 100 km." });
  }
  if (typeof updates.preparationMinutes !== "undefined" && (updates.preparationMinutes < 1 || updates.preparationMinutes > 600)) {
    return res.status(400).json({ error: "Preparation time must be between 1 and 600 minutes." });
  }
  if (typeof updates.minOrder !== "undefined" && updates.minOrder < 0) return res.status(400).json({ error: "Minimum order cannot be negative." });
  if (typeof updates.maxOrder !== "undefined" && updates.maxOrder < 1) return res.status(400).json({ error: "Maximum order must be greater than zero." });
  if ((updates.minOrder ?? restaurant.minOrder) > (updates.maxOrder ?? restaurant.maxOrder)) {
    return res.status(400).json({ error: "Maximum order must be at least the minimum order." });
  }
  if (typeof updates.phone !== "undefined" && updates.phone && !validatePhone(String(updates.phone))) return res.status(400).json({ error: "Enter a valid restaurant phone number." });
  if (typeof updates.whatsapp !== "undefined" && updates.whatsapp && !validatePhone(String(updates.whatsapp))) return res.status(400).json({ error: "Enter a valid WhatsApp number." });
  if (typeof updates.email !== "undefined" && updates.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(updates.email))) return res.status(400).json({ error: "Enter a valid restaurant email." });
  const previousValues = Object.fromEntries(Object.keys(updates).map((field) => [field, emailValue(restaurant[field])]));
  const oldData = Object.fromEntries(Object.keys(updates).map((field) => [field, restaurant[field]]));
  Object.assign(restaurant, updates);
  let registration;
  if (Object.hasOwn(updates, "paymentMethods")) {
    registration = await RestaurantRegistration.findOne({
      restaurantId: restaurant._id,
      status: "APPROVED",
      activatedAt: { $ne: null }
    }).sort({ updatedAt: -1 });
    if (registration) {
      registration.details = {
        ...(registration.details || {}),
        paymentMethods: updates.paymentMethods
      };
      await registration.save();
    }
  }
  await restaurant.save();
  await writeAudit({
    user: req.user,
    action: "RESTAURANT_PROFILE_UPDATED",
    entity: "Restaurant",
    entityId: restaurant._id,
    details: { fields: Object.keys(updates) },
    oldData,
    newData: Object.fromEntries(Object.keys(updates).map((field) => [field, restaurant[field]]))
  });
  const changes = changedEmailFields(previousValues, restaurant, Object.keys(updates), RESTAURANT_FIELD_LABELS);
  if (changes.length) {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_UPDATED",
      eventId: restaurant._id,
      timestamp: restaurant.updatedAt,
      restaurantId: restaurant._id,
      recipient: adminNotificationEmail(),
      data: { restaurantName: restaurant.name, actor: req.user.name, date: restaurant.updatedAt, changes }
    });
  }
  res.json({ restaurant });
}));

app.patch("/api/restaurant/scheduling", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const settings = normalizeSchedulingSettings(req.body);
  if (settings.enabled && (!settings.availableDays.length || !settings.windows.length)) {
    return res.status(400).json({ error: "Enable scheduling only with at least one available day and time window." });
  }
  restaurant.scheduling = settings;
  await restaurant.save();
  await writeAudit({
    user: req.user,
    action: "RESTAURANT_SCHEDULING_UPDATED",
    entity: "Restaurant",
    entityId: restaurant._id,
    details: { scheduling: settings }
  });
  res.json({ scheduling: settings });
}));

app.patch("/api/restaurant/preferences/notifications", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"), asyncRoute(async (req, res) => {
  const updates = {};
  for (const key of ["whatsappNewOrders", "whatsappCancellations", "whatsappOperationalAlerts"]) {
    if (req.body?.[key] !== undefined) {
      if (typeof req.body[key] !== "boolean") {
        return res.status(400).json({ error: "Notification preferences must be true or false." });
      }
      updates[`notificationPreferences.${key}`] = req.body[key];
    }
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Choose a notification preference to update." });
  const restaurant = await Restaurant.findOneAndUpdate(
    { _id: req.user.restaurantId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  await writeAudit({
    user: req.user,
    action: "RESTAURANT_NOTIFICATION_PREFERENCES_UPDATED",
    entity: "Restaurant",
    entityId: restaurant._id,
    details: { updates }
  });
  res.json({ notificationPreferences: restaurant.notificationPreferences });
}));

app.get("/api/restaurant/orders", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const orders = await Order.find({ restaurantId: restaurant._id }).sort({ createdAt: -1 }).limit(100).lean();
  const acceptanceSlaMs = restaurantAcceptanceSlaMs();
  res.json({
    orders: orders.map((order) => ({
      ...order,
      acceptanceDeadlineAt: order.status === "RESTAURANT_PENDING"
        ? new Date(new Date(order.createdAt).getTime() + acceptanceSlaMs).toISOString()
        : null
    }))
  });
}));

app.get("/api/restaurant/completed-orders", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const page = requestedPage(req.query.page);
  const pageSize = 25;
  const filter = { restaurantId: restaurant._id, status: "CLOSED" };
  const [total, orders] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter).sort({ completedAt: -1, createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean()
  ]);
  res.json({
    orders: await ordersWithFeedback(orders, restaurant._id),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize)
  });
}));

app.get("/api/restaurant/menu", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const items = await MenuItem.find({ restaurantId: restaurant._id, active: true }).sort({ category: 1, name: 1 }).lean();
  res.json({ items });
}));

app.get("/api/restaurant/billing", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const transactions = await BillingTransaction.find({ restaurantId: restaurant._id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ transactions });
}));

app.get("/api/restaurant/reports/orders", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  return respondWithOrderReport(req, res, restaurant._id);
}));

app.patch("/api/restaurant/orders/:id/status", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const order = await Order.findOne({ _id: req.params.id, restaurantId: restaurant._id });
  if (!order) return res.status(404).json({ error: "Order not found." });
  const nextStatus = String(req.body.status || "");
  if (order.status === "RESTAURANT_PENDING" && nextStatus === "ACCEPTED" &&
      Date.now() >= new Date(order.createdAt).getTime() + restaurantAcceptanceSlaMs()) {
    await changeOrderStatus(order, "AUTO_REJECTED", null, "RESTAURANT_TIMEOUT");
    return res.status(409).json({ error: "The time to accept this order has expired. It was automatically rejected." });
  }
  if (!canTransition(order.status, nextStatus)) return res.status(409).json({ error: `This order cannot move from ${order.status} to ${nextStatus}.` });
  const updated = await changeOrderStatus(order, nextStatus, req.user, String(req.body.reason || "").slice(0, 250));
  res.json({ order: updated });
}));

app.post("/api/restaurant/orders/:id/schedule/accept", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const order = await Order.findOne({
    _id: req.params.id,
    restaurantId: restaurant._id,
    isScheduled: true,
    schedulingStatus: "REQUESTED"
  });
  if (!order) return res.status(404).json({ error: "Scheduled order not found." });
  const calculation = await buildScheduledOrderCalculation({
    restaurantId: restaurant._id,
    items: order.items,
    scheduledAt: order.scheduledDeliveryAt,
    promotionCode: order.promotionCode,
    latitude: order.latitude,
    longitude: order.longitude,
    skipCapacityCheck: true
  });
  if (calculation.total !== order.total) {
    order.schedulingStatus = "AT_RISK";
    order.lastScheduleValidationAt = new Date();
    order.scheduleVersion += 1;
    await order.save();
    await writeAudit({
      user: req.user,
      action: "SCHEDULED_ORDER_PRICE_MISMATCH",
      entity: "Order",
      entityId: order._id,
      details: { confirmedTotal: order.total, currentTotal: calculation.total }
    });
    return res.status(409).json({
      error: "The current price no longer matches the customer-confirmed quote. The schedule requires attention.",
      confirmedTotal: order.total,
      currentTotal: calculation.total
    });
  }
  let updated = await changeOrderStatus(order, "ACCEPTED", req.user, "Scheduled order accepted.");
  updated.schedulingStatus = "CONFIRMED";
  updated.scheduleConfirmedAt = new Date();
  updated.scheduleConfirmedBy = req.user._id;
  updated.scheduleVersion += 1;
  updated.lastScheduleValidationAt = new Date();
  updated.scheduleWorkerNextAttemptAt = new Date(
    updated.scheduledPreparationAt.getTime() - 15 * 60 * 1000
  );
  await updated.save();
  await appendScheduleNotification(updated, "CUSTOMER", "CONFIRMED");
  await writeAudit({
    user: req.user,
    action: "SCHEDULED_ORDER_ACCEPTED",
    entity: "Order",
    entityId: updated._id,
    details: { scheduledDeliveryAt: updated.scheduledDeliveryAt }
  });
  res.json({ order: await orderWithRestaurantDetails(updated) });
}));

app.post("/api/restaurant/orders/:id/schedule/reject", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const order = await Order.findOne({
    _id: req.params.id,
    restaurantId: restaurant._id,
    isScheduled: true,
    schedulingStatus: "REQUESTED"
  });
  if (!order) return res.status(404).json({ error: "Scheduled order not found." });
  const reason = String(req.body.reason || "Restaurant rejected the scheduled order.").slice(0, 500);
  let updated = await changeOrderStatus(order, "REJECTED", req.user, reason);
  updated.schedulingStatus = "REJECTED";
  updated.scheduleRejectedAt = new Date();
  updated.scheduleRejectionReason = reason;
  updated.scheduleVersion += 1;
  await updated.save();
  await appendScheduleNotification(updated, "CUSTOMER", "REJECTED");
  await releaseScheduledCapacity({
    capacityKey: updated.scheduleCapacityKey,
    units: updated.scheduleCapacityUnits
  });
  await writeAudit({
    user: req.user,
    action: "SCHEDULED_ORDER_REJECTED",
    entity: "Order",
    entityId: updated._id,
    details: { reason }
  });
  res.json({ order: await orderWithRestaurantDetails(updated) });
}));

app.patch("/api/restaurant/availability", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const availability = String(req.body.availability || "");
  if (!["OPEN", "CLOSED", "TEMPORARILY_UNAVAILABLE", "PAUSED"].includes(availability)) return res.status(400).json({ error: "Choose a valid restaurant availability." });
  const previous = restaurant.availability;
  restaurant.availability = availability;
  await restaurant.save();
  await writeAudit({ user: req.user, action: "RESTAURANT_AVAILABILITY_CHANGED", entity: "Restaurant", entityId: restaurant._id, details: { availability } });
  if (previous !== restaurant.availability) {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_UPDATED",
      eventId: restaurant._id,
      timestamp: restaurant.updatedAt,
      restaurantId: restaurant._id,
      recipient: adminNotificationEmail(),
      data: {
        restaurantName: restaurant.name,
        actor: req.user.name,
        date: restaurant.updatedAt,
        changes: [{ label: "Availability", previous, next: restaurant.availability }]
      }
    });
  }
  res.json({ restaurant });
}));

app.patch("/api/restaurant/profile/image", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  if (!Object.hasOwn(req.body, "imageData")) return res.status(400).json({ error: "Provide an image or an empty value to remove the current image." });
  const image = validateImageDataUrl(req.body.imageData);
  if (image?.error) return res.status(400).json({ error: image.error });
  const previous = restaurant.imageData;
  restaurant.imageData = image?.imageData || "";
  await restaurant.save();
  await writeAudit({ user: req.user, action: "RESTAURANT_IMAGE_UPDATED", entity: "Restaurant", entityId: restaurant._id });
  if (previous !== restaurant.imageData) {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_UPDATED",
      eventId: restaurant._id,
      timestamp: restaurant.updatedAt,
      restaurantId: restaurant._id,
      recipient: adminNotificationEmail(),
      data: {
        restaurantName: restaurant.name,
        actor: req.user.name,
        date: restaurant.updatedAt,
        changes: [{
          label: "Restaurant image",
          previous: previous ? "Set" : "Not set",
          next: restaurant.imageData ? "Set" : "Removed"
        }]
      }
    });
  }
  res.json({ restaurant });
}));

app.patch("/api/restaurant/menu/:id", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Menu item not found." });
  const restaurant = await restaurantForUser(req.user);
  const item = await MenuItem.findOne({ _id: req.params.id, restaurantId: restaurant._id });
  if (!item) return res.status(404).json({ error: "Menu item not found." });

  const updates = {};
  for (const field of ["name", "category", "description", "customizationOptions"]) {
    if (Object.hasOwn(req.body, field)) updates[field] = String(req.body[field] || "").trim();
  }
  const searchMetadata = validateMenuSearchMetadata(req.body);
  if (searchMetadata.error) return res.status(400).json({ error: searchMetadata.error });
  Object.assign(updates, searchMetadata.updates);
  if (Object.hasOwn(updates, "name") && !updates.name) {
    return res.status(400).json({ error: "Menu item name cannot be empty." });
  }
  if (Object.hasOwn(updates, "category") && !updates.category) {
    return res.status(400).json({ error: "Menu item category cannot be empty." });
  }
  if (Object.hasOwn(updates, "customizationOptions") && updates.customizationOptions.length > 1000) {
    return res.status(400).json({ error: "Customization Options must be 1,000 characters or fewer." });
  }
  if (Object.hasOwn(req.body, "price")) {
    const price = Number(req.body.price);
    if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: "Enter a positive menu item price." });
    updates.price = roundMoney(price);
  }
  if (Object.hasOwn(req.body, "availability")) {
    const availability = String(req.body.availability || "");
    if (!["AVAILABLE", "UNAVAILABLE", "TEMPORARILY_UNAVAILABLE"].includes(availability)) {
      return res.status(400).json({ error: "Choose a valid menu item availability." });
    }
    updates.availability = availability;
  }
  if (Object.hasOwn(req.body, "availabilityWindows") ||
      Object.hasOwn(req.body, "availabilityStart") || Object.hasOwn(req.body, "availabilityEnd")) {
    const rawWindows = Object.hasOwn(req.body, "availabilityWindows")
      ? req.body.availabilityWindows
      : [{ start: req.body.availabilityStart || "", end: req.body.availabilityEnd || "" }];
    const checkedWindows = validateAvailabilityWindows(rawWindows);
    if (checkedWindows.error) return res.status(400).json({ error: checkedWindows.error });
    updates.availabilityWindows = checkedWindows.windows;
    updates.availabilityStart = checkedWindows.windows[0]?.start || "";
    updates.availabilityEnd = checkedWindows.windows[0]?.end || "";
  }
  if (Object.hasOwn(req.body, "active")) {
    if (typeof req.body.active !== "boolean") return res.status(400).json({ error: "An active true/false value is required." });
    updates.active = req.body.active;
  }
  if (Object.hasOwn(req.body, "imageData")) {
    const image = validateImageDataUrl(req.body.imageData);
    if (image?.error) return res.status(400).json({ error: image.error });
    updates.imageData = image?.imageData || "";
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: "Provide at least one menu item update." });
  }

  const partnerRegistration = await RestaurantRegistration.exists({ restaurantId: restaurant._id, status: "APPROVED" });
  if (partnerRegistration && (Object.hasOwn(updates, "name") || Object.hasOwn(updates, "price") || Object.hasOwn(updates, "imageData"))) {
    updates.approvalStatus = "PENDING_REVIEW";
  }

  const previousValues = Object.fromEntries(Object.keys(updates).map((field) => [field, emailValue(item[field])]));
  const snapshotFields = Object.keys(updates).filter((field) => field !== "imageData");
  const oldData = Object.fromEntries(snapshotFields.map((field) => [field, item[field]]));
  Object.assign(item, updates);
  await item.save();

  await writeAudit({
    user: req.user,
    action: Object.hasOwn(updates, "imageData") ? "MENU_ITEM_UPDATED" : (Object.hasOwn(updates, "availability") && Object.keys(updates).length === 1 ? "MENU_AVAILABILITY_CHANGED" : "MENU_ITEM_UPDATED"),
    entity: "MenuItem",
    entityId: item._id,
    details: { fields: Object.keys(updates) },
    oldData,
    newData: Object.fromEntries(snapshotFields.map((field) => [field, item[field]]))
  });

  const changes = changedEmailFields(previousValues, item, Object.keys(updates), MENU_FIELD_LABELS).map((change) =>
    change.label === "Menu item photo"
      ? { ...change, previous: change.previous ? "Set" : "Not set", next: change.next ? "Set" : "Removed" }
      : change
  );

  if (changes.length) {
    await queueRestaurantEmail({
      eventType: "MENU_UPDATED",
      eventId: item._id,
      timestamp: item.updatedAt,
      restaurantId: restaurant._id,
      recipient: adminNotificationEmail(),
      data: {
        restaurantName: restaurant.name,
        actor: req.user.name,
        date: item.updatedAt,
        action: updates.active === false ? "Deactivated" : "Updated",
        itemName: item.name,
        changes
      }
    });
  }
  res.json({ item });
}));

app.delete("/api/restaurant/menu/:id", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Menu item not found." });
  const restaurant = await restaurantForUser(req.user);
  const item = await MenuItem.findOneAndUpdate(
    { _id: req.params.id, restaurantId: restaurant._id, active: true },
    { $set: { active: false } },
    { new: true }
  );
  if (!item) return res.status(404).json({ error: "Menu item not found." });
  await writeAudit({
    user: req.user,
    action: "MENU_ITEM_REMOVED",
    entity: "MenuItem",
    entityId: item._id,
    details: { restaurantId: restaurant._id, name: item.name }
  });
  await queueRestaurantEmail({
    eventType: "MENU_UPDATED",
    eventId: item._id,
    timestamp: item.updatedAt,
    restaurantId: restaurant._id,
    recipient: adminNotificationEmail(),
    data: {
      restaurantName: restaurant.name,
      actor: req.user.name,
      date: item.updatedAt,
      action: "Removed",
      itemName: item.name
    }
  });
  res.json({ item });
}));

app.post("/api/restaurant/menu", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const { name, category, price, description } = req.body;
  if (!name || !category || !Number.isFinite(Number(price)) || Number(price) <= 0) return res.status(400).json({ error: "Item name, category and a positive price are required." });
  const searchMetadata = validateMenuSearchMetadata(req.body);
  if (searchMetadata.error) return res.status(400).json({ error: searchMetadata.error });
  const customizationOptions = String(req.body.customizationOptions || "").trim();
  if (customizationOptions.length > 1000) return res.status(400).json({ error: "Customization Options must be 1,000 characters or fewer." });
  const image = Object.hasOwn(req.body, "imageData") ? validateImageDataUrl(req.body.imageData) : null;
  if (image?.error) return res.status(400).json({ error: image.error });
  const rawWindows = Object.hasOwn(req.body, "availabilityWindows")
    ? req.body.availabilityWindows
    : Object.hasOwn(req.body, "availabilityStart") || Object.hasOwn(req.body, "availabilityEnd")
      ? [{ start: req.body.availabilityStart || "", end: req.body.availabilityEnd || "" }]
      : [];
  const checkedWindows = validateAvailabilityWindows(rawWindows);
  if (checkedWindows.error) return res.status(400).json({ error: checkedWindows.error });
  const partnerRegistration = await RestaurantRegistration.exists({ restaurantId: restaurant._id, status: "APPROVED" });
  const item = await MenuItem.create({
    restaurantId: restaurant._id,
    name: String(name).trim(),
    category: String(category).trim(),
    ...searchMetadata.updates,
    description: String(description || ""),
    customizationOptions,
    price: roundMoney(Number(price)),
    availabilityWindows: checkedWindows.windows,
    availabilityStart: checkedWindows.windows[0]?.start || "",
    availabilityEnd: checkedWindows.windows[0]?.end || "",
    currency,
    imageData: image?.imageData || "",
    approvalStatus: partnerRegistration ? "PENDING_REVIEW" : "APPROVED"
  });
  await writeAudit({ user: req.user, action: "MENU_ITEM_CREATED", entity: "MenuItem", entityId: item._id, details: { name: item.name, price: item.price } });
  await queueRestaurantEmail({
    eventType: "MENU_UPDATED",
    eventId: item._id,
    timestamp: item.createdAt,
    restaurantId: restaurant._id,
    recipient: adminNotificationEmail(),
    data: {
      restaurantName: restaurant.name,
      actor: req.user.name,
      date: item.createdAt,
      action: "Added",
      itemName: item.name
    }
  });
  res.status(201).json({ item });
}));

function findBulkMenuMatch(items, row) {
  if (row.itemId) {
    const identifier = row.itemId.toLowerCase();
    const identified = items.find((item) =>
      String(item._id) === row.itemId || String(item.itemCode || "").toLowerCase() === identifier
    );
    if (identified) return identified;
  }
  const category = row.category.toLowerCase();
  const name = row.name.toLowerCase();
  return items.find((item) => item.category.trim().toLowerCase() === category && item.name.trim().toLowerCase() === name);
}

function bulkMenuItemCode(row, existingItem) {
  if (row.itemId) return row.itemId;
  if (existingItem?.itemCode) return existingItem.itemCode;
  if (existingItem) return String(existingItem._id);
  const digest = crypto.createHash("sha256").update(`${row.category.toLowerCase()}\0${row.name.toLowerCase()}`).digest("hex").slice(0, 32);
  return `BULK-${digest}`;
}

app.get("/api/restaurant/menu/bulk/template", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  await restaurantForUser(req.user);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="kahbi-menu-template.csv"');
  res.send(`\uFEFF${rowsToCsv([], MENU_HEADERS)}`);
}));

app.post(
  "/api/restaurant/menu/extract",
  auth(),
  roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"),
  menuImportRateLimit,
  menuExtractionUpload.single("file"),
  asyncRoute(async (req, res) => {
    const restaurant = await restaurantForUser(req.user);
    if (!req.file) return res.status(400).json({ error: "Choose a menu file to extract." });
    res.json(await extractMenu(req.file, {
      onUsage: (usage) => recordMenuExtractionUsage(req, restaurant._id, usage)
    }));
  })
);

app.post(
  "/api/admin/restaurants/:id/menu/extract",
  auth(),
  roles("ADMIN", "SUPER_ADMIN"),
  menuImportRateLimit,
  menuExtractionUpload.single("file"),
  asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
    const restaurantExists = await Restaurant.exists({ _id: req.params.id });
    if (!restaurantExists) return res.status(404).json({ error: "Restaurant not found." });
    if (!req.file) return res.status(400).json({ error: "Choose a menu file to extract." });
    res.json(await extractMenu(req.file, {
      onUsage: (usage) => recordMenuExtractionUsage(req, req.params.id, usage)
    }));
  })
);

app.post(
  "/api/restaurant/menu/bulk/preview",
  auth(),
  roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"),
  menuImportRateLimit,
  menuFileUpload.single("file"),
  asyncRoute(async (req, res) => {
    const restaurant = await restaurantForUser(req.user);
    if (!req.file) return res.status(400).json({ error: "Choose a CSV or .xlsx menu file." });
    const parsed = await parseMenuFile(req.file);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const checked = validateMenuRows(parsed.rows.map(({ rowNumber, values }) => ({ ...values, rowNumber })), restaurant._id);
    if (checked.error) return res.status(400).json({ error: checked.error });
    const existingItems = await MenuItem.find({ restaurantId: restaurant._id })
      .select("_id itemCode name category approvalStatus active description price discountPrice foodType preparationMinutes availability availabilityWindows availabilityStart availabilityEnd imageUrl customizationOptions")
      .lean();
    const rows = checked.rows.map((row) => {
      const match = row.errors.length ? null : findBulkMenuMatch(existingItems, row);
      return { ...row, existingItemId: match ? String(match._id) : "", existingItemName: match?.name || "" };
    });
    res.json({
      rows,
      totalRows: rows.length,
      validCount: rows.filter((row) => !row.errors.length).length,
      invalidCount: rows.filter((row) => row.errors.length).length,
      existingMatches: rows.filter((row) => row.existingItemId).length
    });
  })
);

app.post("/api/restaurant/menu/bulk/import", auth(), roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"), menuImportRateLimit, asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const mode = String(req.body.mode || "").toUpperCase();
  if (!["ADD_NEW", "UPDATE_EXISTING", "REPLACE"].includes(mode)) {
    return res.status(400).json({ error: "Choose Add New Items, Update Existing Items, or Replace Entire Menu." });
  }
  if (mode === "REPLACE" && req.body.confirmReplace !== true) {
    return res.status(400).json({ error: "Confirm that you want to replace the entire menu." });
  }
  const checked = validateMenuRows(req.body.rows, restaurant._id);
  if (checked.error) return res.status(400).json({ error: checked.error });
  if (mode === "REPLACE" && checked.invalidCount) {
    return res.status(400).json({
      error: "Correct every invalid row before replacing the entire menu. No menu items were changed.",
      rows: checked.rows,
      totalRows: checked.rows.length,
      validCount: checked.validCount,
      invalidCount: checked.invalidCount
    });
  }

  const existingItems = await MenuItem.find({ restaurantId: restaurant._id }).select("_id itemCode name category approvalStatus").lean();
  const rows = checked.rows.map((row) => ({ ...row, existingItemId: "" }));
  let imported = 0;
  let updated = 0;
  let failed = 0;
  const importedIds = [];
  const menuChanges = [];
  const partnerRegistration = await RestaurantRegistration.exists({ restaurantId: restaurant._id, status: "APPROVED" });

  for (const row of rows) {
    if (row.errors.length) {
      failed += 1;
      continue;
    }
    const match = findBulkMenuMatch(existingItems, row);
    if (match && mode === "ADD_NEW") {
      row.errors.push(`This item already exists (menu item ${match.itemCode || match._id}). Choose Update Existing Items to update it.`);
      row.existingItemId = String(match._id);
      failed += 1;
      continue;
    }
    const itemCode = bulkMenuItemCode(row, match);
    const values = {
      restaurantId: restaurant._id,
      itemCode,
      category: row.category,
      name: row.name,
      description: row.description,
      price: roundMoney(row.price),
      discountPrice: row.discountPrice === null ? null : roundMoney(row.discountPrice),
      foodType: row.foodType,
      preparationMinutes: row.preparationMinutes || 15,
      availability: row.availability,
      availabilityWindows: row.availabilityWindows,
      availabilityStart: row.availabilityStart,
      availabilityEnd: row.availabilityEnd,
      imageUrl: row.imageUrl,
      customizationOptions: row.customizationOptions,
      currency: "QAR",
      approvalStatus: partnerRegistration ? "PENDING_REVIEW" : (match?.approvalStatus || "APPROVED"),
      active: true
    };
    const item = match
      ? await MenuItem.findOneAndUpdate(
        { _id: match._id, restaurantId: restaurant._id },
        { $set: values },
        { new: true, runValidators: true }
      )
      : await MenuItem.create(values);
    if (!item) {
      row.errors.push("The matching menu item could not be found. Refresh the menu and try again.");
      failed += 1;
      continue;
    }
    importedIds.push(item._id);
    if (match) updated += 1;
    else imported += 1;
    const changedFields = match
      ? Object.keys(values).filter((field) => JSON.stringify(emailValue(match[field])) !== JSON.stringify(emailValue(values[field])))
      : [];
    if (!match || changedFields.length) {
      menuChanges.push({
        action: match ? "Updated" : "Added",
        name: values.name,
        changes: changedFields.map((field) => ({
          label: field,
          previous: emailValue(match?.[field]),
          next: emailValue(values[field])
        }))
      });
    }
    row.existingItemId = String(item._id);
  }

  const removedMenuNames = [];
  if (mode === "REPLACE" && importedIds.length) {
    removedMenuNames.push(...existingItems
      .filter((item) => item.active && !importedIds.some((id) => String(id) === String(item._id)))
      .map((item) => item.name));
    await MenuItem.updateMany(
      { restaurantId: restaurant._id, active: true, _id: { $nin: importedIds } },
      { $set: { active: false } }
    );
    menuChanges.push(...removedMenuNames.map((name) => ({ action: "Removed", name })));
  }

  const totalRows = rows.length;
  const errorRows = rows.filter((row) => row.errors.length);
  const summary = { totalRows, imported, updated, failed, mode };
  await writeAudit({
    user: req.user,
    action: "MENU_BULK_IMPORT",
    entity: "Restaurant",
    entityId: restaurant._id,
    details: summary
  });
  if (menuChanges.length) {
    const eventDate = new Date();
    await queueRestaurantEmail({
      eventType: "MENU_UPDATED",
      eventId: restaurant._id,
      timestamp: eventDate,
      restaurantId: restaurant._id,
      recipient: adminNotificationEmail(),
      data: {
        restaurantName: restaurant.name,
        actor: req.user.name,
        date: eventDate,
        items: menuChanges,
        summary: { added: imported, updated, removed: removedMenuNames.length }
      }
    });
  }
  res.json({
    summary,
    rows,
    errorReportCsv: errorRows.length
      ? rowsToCsv(errorRows.map((row) => [
        row.rowNumber, row.itemId, row.category, row.name, row.price, row.errors.join("; ")
      ]), ["Row", "Item ID", "Category", "Item Name", "Price (QAR)", "Errors"])
      : ""
  });
}));

app.post(
  "/api/restaurant/menu/bulk/images",
  auth(),
  roles("RESTAURANT_OWNER", "RESTAURANT_MANAGER"),
  menuImportRateLimit,
  menuImageArchiveUpload.single("file"),
  asyncRoute(async (req, res) => {
    const restaurant = await restaurantForUser(req.user);
    if (!req.file) return res.status(400).json({ error: "Choose a ZIP file containing menu item photos." });
    if (!/\.zip$/i.test(req.file.originalname)) return res.status(400).json({ error: "Choose a ZIP archive." });
    const archive = await parseImageArchive(req.file.buffer);
    if (archive.error) return res.status(400).json({ error: archive.error });
    if (!archive.images.length) return res.status(400).json({ error: "The ZIP does not contain supported JPEG, PNG, or WebP images." });
    const items = await MenuItem.find({ restaurantId: restaurant._id, active: true }).select("_id itemCode name category imageData approvalStatus").lean();
    const partnerRegistration = await RestaurantRegistration.exists({ restaurantId: restaurant._id, status: "APPROVED" });
    const keyFor = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const lookup = new Map();
    for (const item of items) {
      for (const key of new Set([item.itemCode, item._id, item.name].map((value) => keyFor(value)))) {
        if (key) {
          const candidates = lookup.get(key) || [];
          candidates.push(item);
          lookup.set(key, candidates);
        }
      }
    }
    const failedFiles = [];
    const uploadedItemIds = new Set();
    const changedMenuItems = [];
    let uploaded = 0;
    for (const image of archive.images) {
      const filenameKey = keyFor(image.fileName.replace(/\.[^.]+$/, ""));
      const matches = lookup.get(filenameKey) || [];
      if (matches.length !== 1) {
        failedFiles.push({ fileName: image.fileName, error: matches.length ? "Filename matches more than one menu item." : "No menu item matches this filename." });
        continue;
      }
      const matchedItemId = String(matches[0]._id);
      if (uploadedItemIds.has(matchedItemId)) {
        failedFiles.push({ fileName: image.fileName, error: "More than one ZIP image matches this menu item." });
        continue;
      }
      const imageData = `data:${image.mimeType};base64,${image.buffer.toString("base64")}`;
      const validation = validateImageDataUrl(imageData);
      if (validation?.error) {
        failedFiles.push({ fileName: image.fileName, error: validation.error });
        continue;
      }
      const updated = await MenuItem.updateOne(
        { _id: matches[0]._id, restaurantId: restaurant._id, active: true },
        { $set: { imageData: validation.imageData, imageUrl: "", ...(partnerRegistration ? { approvalStatus: "PENDING_REVIEW" } : {}) } }
      );
      if (!updated.matchedCount) {
        failedFiles.push({ fileName: image.fileName, error: "The matching menu item is no longer available. Refresh and try again." });
        continue;
      }
      uploadedItemIds.add(matchedItemId);
      uploaded += 1;
      if (matches[0].imageData !== validation.imageData) changedMenuItems.push(matches[0].name);
    }
    await writeAudit({
      user: req.user,
      action: "MENU_BULK_IMAGES_UPLOADED",
      entity: "Restaurant",
      entityId: restaurant._id,
      details: { uploaded, failed: failedFiles.length }
    });
    if (changedMenuItems.length) {
      const eventDate = new Date();
      await queueRestaurantEmail({
        eventType: "MENU_UPDATED",
        eventId: restaurant._id,
        timestamp: eventDate,
        restaurantId: restaurant._id,
        recipient: adminNotificationEmail(),
        data: {
          restaurantName: restaurant.name,
          actor: req.user.name,
          date: eventDate,
          items: changedMenuItems.map((name) => ({ action: "Updated image", name }))
        }
      });
    }
    res.json({ uploaded, failed: failedFiles.length, failedFiles });
  })
);

app.get("/api/admin/summary", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const qatarDateParts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Qatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const qatarPart = (type) => qatarDateParts.find((part) => part.type === type)?.value;
  const year = qatarPart("year");
  const month = qatarPart("month");
  const day = qatarPart("day");
  const today = new Date(`${year}-${month}-${day}T00:00:00+03:00`);
  const monthStart = new Date(`${year}-${month}-01T00:00:00+03:00`);
  const [
    customers, approvedRestaurants, activeRestaurants, pendingRestaurants, ordersToday, ordersThisMonth,
    totalOrders, completedOrders, cancelledOrders, rejectedOrders, gross, commission, monthlyBilling,
    activePromotions, activeAdvertisements, advertisementImpressions, orders, pendingReview, recentAudit, whatsappFailures
  ] = await Promise.all([
    User.countDocuments({ role: "CUSTOMER" }),
    Restaurant.countDocuments({ status: "APPROVED" }),
    Restaurant.countDocuments({ status: "APPROVED", availability: "OPEN" }),
    Restaurant.countDocuments({ status: "PENDING_REVIEW" }),
    Order.countDocuments({ createdAt: { $gte: today } }),
    Order.countDocuments({ createdAt: { $gte: monthStart } }),
    Order.countDocuments(),
    Order.countDocuments({ status: "CLOSED" }),
    Order.countDocuments({ status: "CANCELLED" }),
    Order.countDocuments({ status: { $in: ["REJECTED", "AUTO_REJECTED"] } }),
    Order.aggregate([{ $group: { _id: null, amount: { $sum: "$total" } } }]),
    BillingTransaction.aggregate([{ $group: { _id: null, amount: { $sum: "$commissionAmount" } } }]),
    BillingTransaction.aggregate([
      { $match: { createdAt: { $gte: monthStart } } },
      { $group: { _id: null, grossAmount: { $sum: "$grossAmount" }, commissionAmount: { $sum: "$commissionAmount" } } }
    ]),
    Promotion.countDocuments({ active: true, startsAt: { $lte: new Date() }, $or: [{ endsAt: null }, { endsAt: { $gte: new Date() } }] }),
    Advertisement.countDocuments({ active: true, startsAt: { $lte: new Date() }, $or: [{ endsAt: null }, { endsAt: { $gte: new Date() } }] }),
    AdvertisementEvent.countDocuments({ eventType: "IMPRESSION" }),
    Order.find().sort({ createdAt: -1 }).limit(100).lean(),
    Restaurant.find({ status: "PENDING_REVIEW" }).sort({ createdAt: 1 }).limit(50).lean(),
    AuditLog.find().sort({ createdAt: -1 }).limit(20).lean(),
    MessageLog.countDocuments({ status: "FAILED" })
  ]);
  const metrics = {
    customers,
    approvedRestaurants,
    pendingRestaurants,
    ordersToday,
    ordersThisMonth,
    totalOrders,
    completedOrders,
    cancelledOrders,
    rejectedOrders,
    activePromotions,
    activeAdvertisements,
    advertisementImpressions,
    grossOrderValue: roundMoney(gross[0] ? gross[0].amount : 0),
    revenueThisMonth: roundMoney(monthlyBilling[0] ? monthlyBilling[0].grossAmount : 0),
    commissionThisMonth: roundMoney(monthlyBilling[0] ? monthlyBilling[0].commissionAmount : 0),
    averageOrderValue: totalOrders ? roundMoney((gross[0] ? gross[0].amount : 0) / totalOrders) : 0,
    activeRestaurants,
    commission: roundMoney(commission[0] ? commission[0].amount : 0),
    whatsappFailures
  };
  res.json({ metrics, orders, pendingReview, recentAudit, currency });
}));

app.get("/api/admin/reports/orders", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  return respondWithOrderReport(req, res);
}));

app.get("/api/admin/restaurants", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const query = req.query.status ? { status: String(req.query.status) } : {};
  const restaurants = await Restaurant.find(query).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ restaurants });
}));

app.get("/api/admin/restaurants/:id/orders-feedback", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const restaurant = await Restaurant.findById(req.params.id).select("_id").lean();
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  const page = requestedPage(req.query.page);
  const pageSize = 25;
  const filter = { restaurantId: restaurant._id };
  const [total, orders] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean()
  ]);
  res.json({
    orders: await ordersWithFeedback(orders, restaurant._id),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize)
  });
}));

app.post("/api/admin/restaurants", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const address = String(req.body.address || "").trim();
  const latitude = Number(req.body.latitude);
  const longitude = Number(req.body.longitude);
  const serviceRadiusKm = Number(req.body.serviceRadiusKm);
  const cuisine = Array.isArray(req.body.cuisine)
    ? req.body.cuisine.map((entry) => String(entry).trim()).filter(Boolean)
    : String(req.body.cuisine || "").split(",").map((entry) => entry.trim()).filter(Boolean);
  if (!name || !address || !cuisine.length) {
    return res.status(400).json({ error: "Restaurant name, cuisine and address are required." });
  }
  if (!isValidCoordinate(latitude, -90, 90) || !isValidCoordinate(longitude, -180, 180) || !isValidServiceRadius(serviceRadiusKm)) {
    return res.status(400).json({ error: "Choose the restaurant location on the map and set a delivery radius between 0.5 and 100 km." });
  }
  const image = Object.hasOwn(req.body, "imageData") ? validateImageDataUrl(req.body.imageData) : null;
  if (image?.error) return res.status(400).json({ error: image.error });
  const restaurant = await Restaurant.create({
    name,
    cuisine,
    address,
    latitude,
    longitude,
    serviceRadiusKm,
    description: String(req.body.description || "").trim(),
    phone: String(req.body.phone || "").trim(),
    email: String(req.body.email || "").trim().toLowerCase(),
    imageData: image?.imageData || "",
    status: "APPROVED",
    availability: "CLOSED"
  });
  await writeAudit({ user: req.user, action: "ADMIN_RESTAURANT_CREATED", entity: "Restaurant", entityId: restaurant._id });
  res.status(201).json({ restaurant });
}));

app.patch("/api/admin/restaurants/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const restaurant = await Restaurant.findById(req.params.id);
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  const previousStatus = restaurant.status;
  const previousEmail = restaurant.email;
  const updates = {};
  for (const field of ["name", "description", "address", "phone", "email", "category"]) {
    if (Object.hasOwn(req.body, field)) updates[field] = String(req.body[field] || "").trim();
  }
  if (Object.hasOwn(updates, "name") && !updates.name) return res.status(400).json({ error: "Restaurant name cannot be empty." });
  if (Object.hasOwn(updates, "address") && !updates.address) return res.status(400).json({ error: "Restaurant address cannot be empty." });
  if (Object.hasOwn(updates, "email")) updates.email = updates.email.toLowerCase();
  for (const field of ["searchAliases", "searchKeywords"]) {
    if (!Object.hasOwn(req.body, field)) continue;
    const rawValues = Array.isArray(req.body[field])
      ? req.body[field]
      : typeof req.body[field] === "string"
        ? req.body[field].split(",")
        : req.body[field] == null
          ? []
          : null;
    if (!rawValues || rawValues.length > 30 ||
        rawValues.some((value) => typeof value !== "string" || value.trim().length > 80)) {
      return res.status(400).json({ error: `${field === "searchAliases" ? "Search aliases" : "Search keywords"} must contain up to 30 text values of 80 characters or fewer.` });
    }
    updates[field] = [...new Set(rawValues.map((value) => value.trim()).filter(Boolean))];
  }
  if (Object.hasOwn(updates, "searchAliases") || Object.hasOwn(updates, "searchKeywords")) {
    updates.searchText = [
      ...(updates.searchAliases || restaurant.searchAliases || []),
      ...(updates.searchKeywords || restaurant.searchKeywords || [])
    ].join(" ").slice(0, 5000);
  }
  if (Object.hasOwn(req.body, "cuisine")) {
    const cuisine = Array.isArray(req.body.cuisine)
      ? req.body.cuisine.map((entry) => String(entry).trim()).filter(Boolean)
      : String(req.body.cuisine || "").split(",").map((entry) => entry.trim()).filter(Boolean);
    if (!cuisine.length) return res.status(400).json({ error: "Provide at least one cuisine." });
    updates.cuisine = cuisine;
  }
  if (Object.hasOwn(req.body, "availability")) {
    if (!["OPEN", "CLOSED", "TEMPORARILY_UNAVAILABLE", "PAUSED"].includes(req.body.availability)) {
      return res.status(400).json({ error: "Choose a valid restaurant availability." });
    }
    updates.availability = req.body.availability;
  }
  if (Object.hasOwn(req.body, "status")) {
    if (!["APPROVED", "REJECTED", "SUSPENDED"].includes(req.body.status)) {
      return res.status(400).json({ error: "Choose APPROVED, REJECTED or SUSPENDED." });
    }
    updates.status = req.body.status;
    if (req.body.status !== "APPROVED") updates.availability = "CLOSED";
  }
  if (Object.hasOwn(req.body, "imageData")) {
    const image = validateImageDataUrl(req.body.imageData);
    if (image?.error) return res.status(400).json({ error: image.error });
    updates.imageData = image?.imageData || "";
  }
  if (Object.hasOwn(req.body, "preparationMinutes")) {
    const minutes = Number(req.body.preparationMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) return res.status(400).json({ error: "Preparation time must be from 1 to 240 minutes." });
    updates.preparationMinutes = minutes;
  }
  if (Object.hasOwn(req.body, "minOrder")) {
    const amount = Number(req.body.minOrder);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100000) return res.status(400).json({ error: "Enter a valid minimum order amount." });
    updates.minOrder = roundMoney(amount);
  }
  const hasLatitude = Object.hasOwn(req.body, "latitude");
  const hasLongitude = Object.hasOwn(req.body, "longitude");
  const hasRadius = Object.hasOwn(req.body, "serviceRadiusKm");
  if (hasLatitude || hasLongitude || hasRadius) {
    const latitude = hasLatitude ? Number(req.body.latitude) : restaurant.latitude;
    const longitude = hasLongitude ? Number(req.body.longitude) : restaurant.longitude;
    const serviceRadiusKm = hasRadius ? Number(req.body.serviceRadiusKm) : restaurant.serviceRadiusKm;
    if (!isValidCoordinate(latitude, -90, 90) || !isValidCoordinate(longitude, -180, 180) || !isValidServiceRadius(serviceRadiusKm)) {
      return res.status(400).json({ error: "Choose a valid restaurant map location and set a delivery radius between 0.5 and 100 km." });
    }
    updates.latitude = latitude;
    updates.longitude = longitude;
    updates.serviceRadiusKm = serviceRadiusKm;
  }
  const externallyChangedFields = Object.keys(updates).filter((field) => field !== "searchText");
  const previousValues = Object.fromEntries(Object.keys(updates).map((field) => [field, emailValue(restaurant[field])]));
  const snapshotFields = externallyChangedFields.filter((field) => field !== "imageData");
  const oldData = Object.fromEntries(snapshotFields.map((field) => [field, restaurant[field]]));
  Object.assign(restaurant, updates);
  await restaurant.save();
  await writeAudit({
    user: req.user,
    action: "ADMIN_RESTAURANT_UPDATED",
    entity: "Restaurant",
    entityId: restaurant._id,
    details: { fields: externallyChangedFields },
    oldData,
    newData: Object.fromEntries(snapshotFields.map((field) => [field, restaurant[field]]))
  });
  const changedFields = changedEmailFields(previousValues, restaurant, externallyChangedFields, RESTAURANT_FIELD_LABELS);
  const statusChanged = previousStatus !== restaurant.status;
  const changes = changedFields.map((change) => change.label === "imageData"
    ? { ...change, label: "Restaurant image", previous: change.previous ? "Set" : "Not set", next: change.next ? "Set" : "Removed" }
    : change);
  const recipient = restaurant.email || previousEmail;
  if (statusChanged) {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_STATUS_CHANGED",
      eventId: restaurant._id,
      timestamp: restaurant.updatedAt,
      restaurantId: restaurant._id,
      recipient,
      data: {
        restaurantName: restaurant.name,
        previousStatus,
        status: restaurant.status,
        date: restaurant.updatedAt,
        changes: changes.filter((change) => change.label !== "status" && change.label !== "Status")
      }
    });
  } else if (changes.length) {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_UPDATED",
      eventId: restaurant._id,
      timestamp: restaurant.updatedAt,
      restaurantId: restaurant._id,
      recipient,
      data: { restaurantName: restaurant.name, actor: req.user.name, date: restaurant.updatedAt, changes }
    });
  }
  res.json({ restaurant });
}));

app.get("/api/admin/restaurants/:id/menu", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const restaurant = await Restaurant.findById(req.params.id).select("_id").lean();
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  const items = await MenuItem.find({ restaurantId: restaurant._id }).sort({ active: -1, category: 1, name: 1 }).lean();
  res.json({ items });
}));

app.post("/api/admin/restaurants/:id/menu", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Restaurant not found." });
  const restaurant = await Restaurant.findById(req.params.id);
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  const name = String(req.body.name || "").trim();
  const category = String(req.body.category || "").trim();
  const price = Number(req.body.price);
  if (!name || !category || !Number.isFinite(price) || price <= 0) {
    return res.status(400).json({ error: "Item name, category and a positive price are required." });
  }
  const checkedWindows = validateAvailabilityWindows(req.body.availabilityWindows || []);
  if (checkedWindows.error) return res.status(400).json({ error: checkedWindows.error });
  const customizationOptions = String(req.body.customizationOptions || "").trim();
  if (customizationOptions.length > 1000) return res.status(400).json({ error: "Customization details are too long." });
  const image = Object.hasOwn(req.body, "imageData") ? validateImageDataUrl(req.body.imageData) : null;
  if (image?.error) return res.status(400).json({ error: image.error });
  const item = await MenuItem.create({
    restaurantId: restaurant._id,
    name,
    category,
    description: String(req.body.description || "").trim(),
    customizationOptions,
    availabilityWindows: checkedWindows.windows,
    price: roundMoney(price),
    currency,
    imageData: image?.imageData || ""
  });
  await writeAudit({ user: req.user, action: "ADMIN_MENU_ITEM_CREATED", entity: "MenuItem", entityId: item._id, details: { restaurantId: restaurant._id, name } });
  await queueRestaurantEmail({
    eventType: "MENU_UPDATED",
    eventId: item._id,
    timestamp: item.createdAt,
    restaurantId: restaurant._id,
    recipient: restaurant.email,
    data: {
      restaurantName: restaurant.name,
      actor: req.user.name,
      date: item.createdAt,
      action: "Added",
      itemName: item.name
    }
  });
  res.status(201).json({ item });
}));

app.patch("/api/admin/menu/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Menu item not found." });
  const item = await MenuItem.findById(req.params.id);
  if (!item) return res.status(404).json({ error: "Menu item not found." });
  const restaurant = await Restaurant.findById(item.restaurantId);
  const updates = {};
  for (const field of ["name", "category", "description"]) {
    if (Object.hasOwn(req.body, field)) updates[field] = String(req.body[field] || "").trim();
  }
  const searchMetadata = validateMenuSearchMetadata(req.body);
  if (searchMetadata.error) return res.status(400).json({ error: searchMetadata.error });
  Object.assign(updates, searchMetadata.updates);
  if ((Object.hasOwn(updates, "name") && !updates.name) || (Object.hasOwn(updates, "category") && !updates.category)) {
    return res.status(400).json({ error: "Menu item name and category cannot be empty." });
  }
  if (Object.hasOwn(req.body, "price")) {
    const price = Number(req.body.price);
    if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: "Enter a positive menu item price." });
    updates.price = roundMoney(price);
  }
  if (Object.hasOwn(req.body, "availability")) {
    if (!["AVAILABLE", "UNAVAILABLE", "TEMPORARILY_UNAVAILABLE"].includes(req.body.availability)) {
      return res.status(400).json({ error: "Choose a valid menu item availability." });
    }
    updates.availability = req.body.availability;
  }
  if (Object.hasOwn(req.body, "active")) {
    if (typeof req.body.active !== "boolean") return res.status(400).json({ error: "An active true/false value is required." });
    updates.active = req.body.active;
  }
  if (Object.hasOwn(req.body, "approvalStatus")) {
    if (!["APPROVED", "REJECTED"].includes(req.body.approvalStatus)) {
      return res.status(400).json({ error: "Choose APPROVED or REJECTED for menu review." });
    }
    updates.approvalStatus = req.body.approvalStatus;
  }
  if (Object.hasOwn(req.body, "imageData")) {
    const image = validateImageDataUrl(req.body.imageData);
    if (image?.error) return res.status(400).json({ error: image.error });
    updates.imageData = image?.imageData || "";
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide at least one menu item update." });
  const previousValues = Object.fromEntries(Object.keys(updates).map((field) => [field, emailValue(item[field])]));
  Object.assign(item, updates);
  await item.save();
  await writeAudit({ user: req.user, action: "ADMIN_MENU_ITEM_UPDATED", entity: "MenuItem", entityId: item._id, details: { fields: Object.keys(updates) } });
  const changes = changedEmailFields(previousValues, item, Object.keys(updates)).map((change) => change.label === "imageData"
    ? { ...change, label: "Menu item image", previous: change.previous ? "Set" : "Not set", next: change.next ? "Set" : "Removed" }
    : change);
  if (restaurant && changes.length) {
    await queueRestaurantEmail({
      eventType: "MENU_UPDATED",
      eventId: item._id,
      timestamp: item.updatedAt,
      restaurantId: restaurant._id,
      recipient: restaurant.email,
      data: {
        restaurantName: restaurant.name,
        actor: req.user.name,
        date: item.updatedAt,
        action: "Updated",
        itemName: item.name,
        changes
      }
    });
  }
  res.json({ item });
}));

app.delete("/api/admin/menu/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Menu item not found." });
  const item = await MenuItem.findOneAndUpdate({ _id: req.params.id, active: true }, { $set: { active: false } }, { new: true });
  if (!item) return res.status(404).json({ error: "Menu item not found." });
  const restaurant = await Restaurant.findById(item.restaurantId);
  await writeAudit({ user: req.user, action: "ADMIN_MENU_ITEM_DEACTIVATED", entity: "MenuItem", entityId: item._id, details: { restaurantId: item.restaurantId } });
  if (restaurant) {
    await queueRestaurantEmail({
      eventType: "MENU_UPDATED",
      eventId: item._id,
      timestamp: item.updatedAt,
      restaurantId: restaurant._id,
      recipient: restaurant.email,
      data: {
        restaurantName: restaurant.name,
        actor: req.user.name,
        date: item.updatedAt,
        action: "Removed",
        itemName: item.name
      }
    });
  }
  res.json({ item });
}));

app.get("/api/admin/customers", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const customers = await User.find({ role: "CUSTOMER" }).select("name email phone status createdAt").sort({ createdAt: -1 }).limit(100).lean();
  res.json({ customers });
}));

app.patch("/api/admin/customers/:id/status", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const status = String(req.body.status || "");
  if (!["ACTIVE", "SUSPENDED"].includes(status)) return res.status(400).json({ error: "Choose ACTIVE or SUSPENDED." });
  const customer = await User.findOne({ _id: req.params.id, role: "CUSTOMER" });
  if (!customer) return res.status(404).json({ error: "Customer not found." });
  const previousStatus = customer.status;
  customer.status = status;
  await customer.save();
  await writeAudit({ user: req.user, action: "CUSTOMER_STATUS_CHANGED", entity: "User", entityId: customer._id, details: { previousStatus, status } });
  res.json({ customer: { id: customer._id, name: customer.name, email: customer.email, status: customer.status } });
}));

app.patch("/api/admin/restaurants/:id/status", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const status = String(req.body.status || "");
  if (!["APPROVED", "REJECTED", "SUSPENDED"].includes(status)) return res.status(400).json({ error: "Choose APPROVED, REJECTED or SUSPENDED." });
  const restaurant = await Restaurant.findById(req.params.id);
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  const partnerRegistration = await RestaurantRegistration.findOne({ restaurantId: restaurant._id, status: "APPROVED" });
  if (req.body.status === "APPROVED" && partnerRegistration) {
    const approvedMenuItems = await MenuItem.countDocuments({
      restaurantId: restaurant._id,
      active: true,
      approvalStatus: "APPROVED"
    });
    if (!approvedMenuItems) return res.status(409).json({ error: "Approve at least one menu item before making this partner restaurant customer-visible." });
  }
  const previousStatus = restaurant.status;
  const recipient = restaurant.email;
  restaurant.status = status;
  if (status !== "APPROVED") restaurant.availability = "CLOSED";
  await restaurant.save();
  await writeAudit({ user: req.user, action: "RESTAURANT_REVIEWED", entity: "Restaurant", entityId: restaurant._id, details: { previousStatus, status } });
  if (previousStatus !== restaurant.status) {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_STATUS_CHANGED",
      eventId: restaurant._id,
      timestamp: restaurant.updatedAt,
      restaurantId: restaurant._id,
      recipient,
      data: {
        restaurantName: restaurant.name,
        previousStatus,
        status: restaurant.status,
        date: restaurant.updatedAt
      }
    });
  }
  res.json({ restaurant });
}));

app.patch("/api/admin/restaurants/:id/availability", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const availability = String(req.body.availability || "");
  if (!["OPEN", "CLOSED", "TEMPORARILY_UNAVAILABLE", "PAUSED"].includes(availability)) {
    return res.status(400).json({ error: "Choose a valid restaurant availability." });
  }
  const restaurant = await Restaurant.findById(req.params.id);
  if (!restaurant) return res.status(404).json({ error: "Restaurant not found." });
  if (availability === "OPEN" && restaurant.status !== "APPROVED") {
    return res.status(409).json({ error: "Approve the restaurant before setting it open." });
  }
  const previous = restaurant.availability;
  const recipient = restaurant.email;
  restaurant.availability = availability;
  await restaurant.save();
  await writeAudit({ user: req.user, action: "ADMIN_RESTAURANT_AVAILABILITY_CHANGED", entity: "Restaurant", entityId: restaurant._id, details: { previous, availability } });
  if (previous !== restaurant.availability) {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_UPDATED",
      eventId: restaurant._id,
      timestamp: restaurant.updatedAt,
      restaurantId: restaurant._id,
      recipient,
      data: {
        restaurantName: restaurant.name,
        actor: req.user.name,
        date: restaurant.updatedAt,
        changes: [{ label: "Availability", previous, next: restaurant.availability }]
      }
    });
  }
  res.json({ restaurant });
}));

app.get("/api/admin/orders", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const orders = await Order.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ orders });
}));

app.patch("/api/admin/orders/:id/status", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Order not found." });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ error: "Order not found." });
  const nextStatus = String(req.body.status || "");
  if (!canTransition(order.status, nextStatus)) return res.status(409).json({ error: `This order cannot move from ${order.status} to ${nextStatus}.` });
  const updated = await changeOrderStatus(order, nextStatus, req.user, String(req.body.reason || "").slice(0, 250));
  res.json({ order: updated });
}));

app.get("/api/admin/customer-terms", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  res.json(await currentCustomerTerms());
}));

app.put("/api/admin/customer-terms", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  let updatedTerms;
  try {
    updatedTerms = updateCustomerTerms(await currentCustomerTerms(), req.body.clauses);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  const setting = await PlatformSetting.findOneAndUpdate(
    { key: "customerTerms" },
    {
      $set: {
        value: JSON.stringify({ version: updatedTerms.version, clauses: updatedTerms.clauses }),
        updatedBy: req.user._id
      }
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  if (updatedTerms.changed) {
    await writeAudit({
      user: req.user,
      action: "CUSTOMER_TERMS_UPDATED",
      entity: "PlatformSetting",
      entityId: setting._id,
      details: { version: updatedTerms.version, clauseCount: updatedTerms.clauses.length }
    });
  }
  res.json({ version: updatedTerms.version, clauses: updatedTerms.clauses });
}));

app.get("/api/admin/audit", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ logs });
}));

app.get("/api/admin/brand", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const setting = await PlatformSetting.findOne({ key: "brandLogo" }).select("value").lean();
  res.json({ logoData: setting?.value || "" });
}));

app.put("/api/admin/brand", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (typeof req.body.logoData !== "string") return res.status(400).json({ error: "Provide a valid logo image or an empty value to restore the text logo." });
  const image = validateImageDataUrl(req.body.logoData);
  if (image?.error) return res.status(400).json({ error: image.error });
  const setting = await PlatformSetting.findOneAndUpdate(
    { key: "brandLogo" },
    { $set: { value: image?.imageData || "", updatedBy: req.user._id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await writeAudit({ user: req.user, action: "BRAND_LOGO_UPDATED", entity: "PlatformSetting", entityId: setting._id });
  res.json({ logoData: setting.value });
}));

app.get("/api/admin/partner-registrations", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const registrations = await RestaurantRegistration.find().sort({ createdAt: -1 }).limit(200);
  res.json({ registrations: registrations.map((registration) => publicRegistration(registration, true)) });
}));

app.patch("/api/admin/partner-registrations/:registrationId", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const registration = await RestaurantRegistration.findOne({ registrationId: String(req.params.registrationId).toUpperCase() });
  if (!registration) return res.status(404).json({ error: "Restaurant registration not found." });
  const action = String(req.body.action || "");
  const reason = String(req.body.reason || "").trim().slice(0, 1000);
  let activationUrl = "";
  let actionName = "";
  let approvedRestaurant = null;

  if (action === "UNDER_REVIEW" && registration.status === "PENDING_VERIFICATION") {
    registration.status = "UNDER_REVIEW";
    registration.correctionAllowed = false;
    registration.adminReviewerId = req.user._id;
    registration.reviewedAt = new Date();
    actionName = "PARTNER_REGISTRATION_REVIEW_STARTED";
  } else if (action === "REQUEST_CHANGES" && ["UNDER_REVIEW", "REJECTED"].includes(registration.status)) {
    if (reason.length < 5) return res.status(400).json({ error: "Provide a correction request with at least 5 characters." });
    registration.status = "PENDING_VERIFICATION";
    registration.correctionAllowed = true;
    registration.reviewReason = reason;
    registration.adminReviewerId = req.user._id;
    registration.reviewedAt = new Date();
    actionName = "PARTNER_REGISTRATION_CHANGES_REQUESTED";
  } else if (action === "REJECTED" && ["PENDING_VERIFICATION", "UNDER_REVIEW"].includes(registration.status)) {
    if (reason.length < 5) return res.status(400).json({ error: "Provide a rejection reason with at least 5 characters." });
    registration.status = "REJECTED";
    registration.correctionAllowed = false;
    registration.reviewReason = reason;
    registration.adminReviewerId = req.user._id;
    registration.reviewedAt = new Date();
    actionName = "PARTNER_REGISTRATION_REJECTED";
  } else if (action === "APPROVED" && registration.status === "UNDER_REVIEW") {
    const details = registration.details;
    let restaurant = registration.restaurantId
      ? await Restaurant.findById(registration.restaurantId)
      : await Restaurant.findOne({ partnerRegistrationId: registration.registrationId });
    if (!restaurant) {
      const restaurantDetails = {
        partnerRegistrationId: registration.registrationId,
        name: details.restaurantName,
        imageData: details.coverImageData || details.logoImageData || "",
        hotelName: details.restaurantType === "Hotel Restaurant" ? details.restaurantName : "",
        cuisine: [details.primaryCuisine, ...details.additionalCuisines],
        description: details.description,
        address: details.address,
        latitude: details.latitude,
        longitude: details.longitude,
        serviceRadiusKm: details.serviceRadiusKm,
        phone: details.phone,
        whatsapp: details.whatsapp,
        email: details.email,
        preparationMinutes: details.preparationMinutes,
        minOrder: details.minimumOrderValue ?? 0,
        maxOrder: details.maximumOrderValue ?? 1000,
        category: details.restaurantType,
        status: "PENDING_REVIEW",
        availability: "CLOSED"
      };
      try {
        restaurant = await Restaurant.findOneAndUpdate(
          { partnerRegistrationId: registration.registrationId },
          { $setOnInsert: restaurantDetails },
          { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        );
      } catch (error) {
        if (error.code !== 11000) throw error;
        restaurant = await Restaurant.findOne({ partnerRegistrationId: registration.registrationId });
        if (!restaurant) throw error;
      }
    }
    approvedRestaurant = restaurant;
    registration.restaurantId = restaurant._id;
    registration.status = "APPROVED";
    registration.correctionAllowed = false;
    registration.adminReviewerId = req.user._id;
    registration.reviewedAt = new Date();
    registration.reviewReason = "";
    const activationToken = crypto.randomBytes(32).toString("base64url");
    registration.activationTokenHash = hashSecret(activationToken);
    registration.activationExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    activationUrl = new URL(`/activate-restaurant?token=${encodeURIComponent(activationToken)}`, apiOrigin).toString();
    actionName = "PARTNER_REGISTRATION_APPROVED";
  } else if (action === "SUSPENDED" && registration.status === "APPROVED") {
    registration.status = "SUSPENDED";
    registration.adminReviewerId = req.user._id;
    registration.reviewedAt = new Date();
    registration.reviewReason = reason;
    registration.correctionAllowed = false;
    if (registration.restaurantId) {
      await Restaurant.findByIdAndUpdate(registration.restaurantId, { status: "SUSPENDED", availability: "CLOSED" });
    }
    actionName = "PARTNER_REGISTRATION_SUSPENDED";
  } else {
    return res.status(409).json({ error: `Cannot apply ${action || "that action"} to a ${registration.status} registration.` });
  }

  await registration.save();
  await writeAudit({
    user: req.user,
    action: actionName,
    entity: "RestaurantRegistration",
    entityId: registration.registrationId,
    details: { status: registration.status, restaurantId: registration.restaurantId, reason }
  });
  if (action === "APPROVED") {
    await queueRestaurantEmail({
      eventType: "PARTNER_REGISTRATION_APPROVED",
      eventId: registration._id,
      timestamp: registration.reviewedAt,
      restaurantId: registration.restaurantId,
      recipient: registration.details.email,
      data: {
        restaurantName: approvedRestaurant?.name || registration.details.restaurantName,
        userName: registration.details.ownerName,
        userEmail: registration.details.email,
        userPhone: registration.details.phone,
        status: registration.status,
        restaurantStatus: approvedRestaurant?.status || "PENDING_REVIEW",
        date: registration.reviewedAt
      }
    });
  } else if (action === "REJECTED" || action === "REQUEST_CHANGES") {
    await queueRestaurantEmail({
      eventType: "PARTNER_REGISTRATION_REJECTED",
      eventId: registration._id,
      timestamp: registration.reviewedAt,
      restaurantId: registration.restaurantId,
      recipient: registration.details.email,
      data: {
        restaurantName: registration.details.restaurantName,
        userName: registration.details.ownerName,
        userEmail: registration.details.email,
        userPhone: registration.details.phone,
        status: action === "REQUEST_CHANGES" ? "CHANGES_REQUESTED" : registration.status,
        reason: registration.reviewReason,
        correctionAllowed: registration.correctionAllowed,
        date: registration.reviewedAt
      }
    });
  } else if (action === "SUSPENDED") {
    await queueRestaurantEmail({
      eventType: "RESTAURANT_STATUS_CHANGED",
      eventId: registration._id,
      timestamp: registration.reviewedAt,
      restaurantId: registration.restaurantId,
      recipient: registration.details.email,
      data: {
        restaurantName: registration.details.restaurantName,
        userName: registration.details.ownerName,
        userEmail: registration.details.email,
        userPhone: registration.details.phone,
        previousStatus: "APPROVED",
        status: "SUSPENDED",
        reason: registration.reviewReason,
        date: registration.reviewedAt
      }
    });
  }
  res.json({ registration: publicRegistration(registration, true), activationUrl });
}));

app.get("/api/admin/messages", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.max(1, Math.min(100, Number(req.query.limit || 25)));
  const filter = {};
  if (typeof req.query.status === "string" && req.query.status) filter.status = req.query.status;
  if (typeof req.query.template === "string" && req.query.template) filter.template = req.query.template;
  if (["CUSTOMER", "RESTAURANT", "ADMIN"].includes(req.query.recipientType)) {
    filter.recipientType = req.query.recipientType;
  }
  const [total, messages] = await Promise.all([
    MessageLog.countDocuments(filter),
    MessageLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean()
  ]);
  res.json({
    messages: messages.map((message) => ({ ...message, recipient: maskPhone(message.recipient) })),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit)
  });
}));

async function configuredWhatsAppPhoneNumberId() {
  if (process.env.WHATSAPP_PHONE_NUMBER_ID) return process.env.WHATSAPP_PHONE_NUMBER_ID;
  const setting = await PlatformSetting.findOne({ key: "whatsappPhoneNumberId" }).select("value").lean();
  return setting?.value || "";
}

async function saveWhatsAppPhoneNumberId(phoneNumberId, user) {
  await PlatformSetting.findOneAndUpdate(
    { key: "whatsappPhoneNumberId" },
    { value: String(phoneNumberId), updatedBy: user._id },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  process.env.WHATSAPP_PHONE_NUMBER_ID = String(phoneNumberId);
}

app.get("/api/admin/whatsapp/status", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const configuration = whatsappConfiguration();
  const phoneNumberId = await configuredWhatsAppPhoneNumberId();
  res.set("Cache-Control", "no-store");
  res.json({
    provider: whatsappProviderMode(),
    notificationsEnabled: whatsappNotificationsEnabled(),
    otpEnabled: whatsappOtpEnabled(),
    wabaId: configuration.wabaId,
    businessPhoneNumber: maskPhone(configuration.businessPhoneNumber),
    phoneNumberId,
    graphVersion: configuration.graphVersion,
    templatesConfigured: Boolean(process.env.WHATSAPP_ORDER_PLACED_CUSTOMER_TEMPLATE ||
      process.env.WHATSAPP_ORDER_PLACED_RESTAURANT_TEMPLATE ||
      process.env.WHATSAPP_OTP_TEMPLATE)
  });
}));

app.post("/api/admin/whatsapp/retry/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Message not found." });
  const message = await MessageLog.findOne({ _id: req.params.id, status: "FAILED" }).lean();
  if (!message) return res.status(404).json({ error: "Failed message not found." });
  if (message.orderId && message.eventKey) {
    await Order.updateOne(
      { _id: message.orderId, notificationOutbox: { $elemMatch: { eventKey: message.eventKey } } },
      {
        $set: {
          "notificationOutbox.$.attempts": 0,
          "notificationOutbox.$.nextAttemptAt": new Date(),
          "notificationOutbox.$.processingLeaseUntil": null,
          "notificationOutbox.$.processedAt": null,
          "notificationOutbox.$.lastError": ""
        }
      }
    );
  }
  await MessageLog.updateOne(
    { _id: message._id },
    {
      $set: {
        status: "QUEUED",
        attemptCount: 0,
        nextAttemptAt: new Date(),
        lockUntil: null,
        failedAt: null,
        failureCategory: "",
        error: ""
      }
    }
  );
  await writeAudit({
    user: req.user,
    action: "WHATSAPP_MESSAGE_RETRY_REQUESTED",
    entity: "MessageLog",
    entityId: message._id,
    details: { eventKey: message.eventKey, template: message.template }
  });
  res.json({ retried: true });
}));

function whatsappFailureResponse(res, error, timestamp = new Date(), loggingWarning = false) {
  const status = Number(error.status) || 502;
  return res.status(status).json({
    success: false,
    error: error.message || "WhatsApp Cloud API request failed.",
    timestamp: timestamp.toISOString(),
    ...(error.providerResponse ? { providerError: error.providerResponse } : {}),
    ...(loggingWarning ? { loggingWarning: "Message attempt could not be recorded." } : {})
  });
}

app.get("/api/whatsapp/test-popup-config", auth(), roles("ADMIN", "SUPER_ADMIN"), (req, res) => {
  const configuration = whatsappConfiguration();
  res.set("Cache-Control", "no-store");
  res.json({
    enabled: configuration.enabled && configuration.testMode && configuration.popupEnabled
  });
});

app.get("/api/whatsapp/webhook", (req, res) => {
  const result = webhookVerification({
    mode: req.query["hub.mode"],
    verifyToken: req.query["hub.verify_token"],
    challenge: req.query["hub.challenge"],
    configuredToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || ""
  });
  if (!result.verified) return res.status(403).end();
  res.status(200).send(result.challenge);
});

app.post("/api/whatsapp/webhook", asyncRoute(async (req, res) => {
  const signature = req.get("x-hub-signature-256");
  if (!verifyWebhookSignature(req.rawBody, signature, process.env.WHATSAPP_APP_SECRET || "")) {
    return res.status(403).json({ error: "Invalid webhook signature." });
  }
  await processWebhookPayload(req.body || {}, MessageLog);
  res.status(200).json({ received: true });
}));

app.post(
  "/api/whatsapp/setup",
  auth(),
  roles("ADMIN", "SUPER_ADMIN"),
  whatsappSetupRateLimit,
  asyncRoute(async (req, res) => {
    const configuration = whatsappConfiguration();
    try {
      const setup = await getPhoneNumberSetup(configuration);
      if (setup.phoneNumberId) await saveWhatsAppPhoneNumberId(setup.phoneNumberId, req.user);
      res.set("Cache-Control", "no-store");
      res.json({ setup, phoneNumberIdSaved: Boolean(setup.phoneNumberId) });
    } catch (error) {
      whatsappFailureResponse(res, error);
    }
  })
);

app.post(
  "/api/whatsapp/register",
  auth(),
  roles("ADMIN", "SUPER_ADMIN"),
  whatsappRegistrationRateLimit,
  asyncRoute(async (req, res) => {
    const configuration = whatsappConfiguration();
    try {
      const setup = await getPhoneNumberSetup(configuration);
      if (!setup.phoneNumberId) {
        return res.status(409).json({
          error: "The configured business number was not found in the WABA phone-number list.",
          setup
        });
      }
      await saveWhatsAppPhoneNumberId(setup.phoneNumberId, req.user);
      const result = await registerPhoneNumber(configuration, setup, req.body?.pin);
      await writeAudit({
        user: req.user,
        action: result.alreadyConnected ? "WHATSAPP_REGISTRATION_ALREADY_CONNECTED" : "WHATSAPP_PHONE_NUMBER_REGISTRATION",
        entity: "WhatsAppPhoneNumber",
        entityId: setup.phoneNumberId,
        details: { status: result.setup.status, registrationComplete: result.setup.registrationComplete }
      });
      res.json(result);
    } catch (error) {
      whatsappFailureResponse(res, error);
    }
  })
);

app.post(
  "/api/whatsapp/send-test-message",
  auth(),
  roles("ADMIN", "SUPER_ADMIN"),
  whatsappTestMessageRateLimit,
  asyncRoute(async (req, res) => {
    const timestamp = new Date();
    const submittedRecipient = typeof req.body?.recipient === "string" ? req.body.recipient.trim().slice(0, 40) : "";
    let message;
    try {
      message = buildTestMessagePayload({
        recipient: req.body?.recipient,
        message: req.body?.message,
        messageType: req.body?.messageType || "text"
      });
    } catch (error) {
      return res.status(Number(error.status) || 400).json({
        success: false,
        error: error.message,
        recipient: submittedRecipient,
        timestamp: timestamp.toISOString()
      });
    }

    const configuration = whatsappConfiguration();
    let result;
    try {
      requireWhatsAppEnabled(configuration, { testMessage: true });
      const phoneNumberId = await configuredWhatsAppPhoneNumberId();
      result = await sendTestMessage(configuration, phoneNumberId, {
        recipient: req.body.recipient,
        message: req.body.message,
        messageType: req.body.messageType || "text"
      });
    } catch (error) {
      const loggingWarning = await recordWhatsAppTestAttempt({
        recipient: `+${message.to}`,
        template: message.templateName,
        status: "FAILED",
        error: error.message
      });
      return whatsappFailureResponse(res, error, timestamp, loggingWarning);
    }

    const loggingWarning = await recordWhatsAppTestAttempt({
      recipient: result.recipient,
      template: result.templateName,
      status: "SENT",
      providerMessageId: result.messageId,
      error: ""
    });
    res.json({
      success: true,
      status: "accepted",
      messageId: result.messageId,
      recipient: result.recipient,
      timestamp: timestamp.toISOString(),
      providerResponse: result.providerResponse,
      ...(loggingWarning ? { loggingWarning: "Meta accepted the message, but the message log could not be updated." } : {})
    });
  })
);

async function recordWhatsAppTestAttempt({ recipient, template, status, providerMessageId = "", error }) {
  try {
    await MessageLog.create({
      orderId: null,
      recipient,
      direction: "OUTBOUND",
      template,
      status,
      providerMessageId: providerMessageId || "",
      error: String(error || "").slice(0, 1000)
    });
    return false;
  } catch (logError) {
    console.error("WhatsApp test message attempt could not be recorded.");
    return true;
  }
}

app.get("/api/admin/billing", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const transactions = await BillingTransaction.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ transactions });
}));

app.get("/api/admin/feedback", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const feedbackEntries = await Feedback.find().sort({ submittedAt: -1 }).limit(100).lean();
  const summary = buildFeedbackSummary(feedbackEntries);
  res.json({ feedback: feedbackEntries, summary });
}));

app.get("/api/restaurant/promotions", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const promotions = await Promotion.find({ restaurantId: restaurant._id }).sort({ priority: -1, createdAt: -1 }).lean();
  res.json({ promotions });
}));

app.post("/api/restaurant/promotions", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  let values;
  try {
    values = validatePromotionInput(req.body);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  if (!values.code) return res.status(400).json({ error: "Enter a valid promotion code." });
  const existing = await Promotion.findOne({ code: values.code });
  if (existing) return res.status(409).json({ error: "That promotion code is already in use." });
  const promotion = await Promotion.create({
    ...values,
    restaurantId: restaurant._id,
    status: req.user.role === "RESTAURANT_STAFF" ? "PENDING_APPROVAL" : "APPROVED",
    active: values.active && req.user.role !== "RESTAURANT_STAFF",
    createdBy: req.user._id,
    updatedBy: req.user._id
  });
  await writeAudit({ user: req.user, action: "PROMOTION_CREATED", entity: "Promotion", entityId: promotion._id, details: { code: promotion.code, promotionType: promotion.promotionType, restaurantId: restaurant._id } });
  res.status(201).json({ promotion });
}));

app.patch("/api/restaurant/promotions/:id", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Promotion not found." });
  const promotion = await Promotion.findOne({ _id: req.params.id, restaurantId: restaurant._id });
  if (!promotion) return res.status(404).json({ error: "Promotion not found." });
  if (typeof req.body.active === "boolean" && Object.keys(req.body).length === 1) {
    promotion.active = req.body.active;
  } else {
    let values;
    try {
      values = validatePromotionInput({ ...promotion.toObject(), ...req.body }, { requireCode: true });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
    Object.assign(promotion, values, { restaurantId: restaurant._id, updatedBy: req.user._id });
  }
  promotion.updatedBy = req.user._id;
  await promotion.save();
  await writeAudit({ user: req.user, action: "PROMOTION_UPDATED", entity: "Promotion", entityId: promotion._id, details: { code: promotion.code, active: promotion.active } });
  res.json({ promotion });
}));

app.post("/api/promotions/:id/events", auth(false), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Promotion not found." });
  const allowed = ["VIEW", "CLICK", "OPEN", "RESTAURANT_OPEN", "CART_ADD", "CHECKOUT", "PURCHASE"];
  const eventType = String(req.body.eventType || "").toUpperCase();
  if (!allowed.includes(eventType)) return res.status(400).json({ error: "Unsupported promotion event." });
  const promotion = await Promotion.findById(req.params.id).select("_id restaurantId").lean();
  if (!promotion) return res.status(404).json({ error: "Promotion not found." });
  await PromotionEvent.create({
    promotionId: promotion._id,
    restaurantId: promotion.restaurantId,
    customerId: req.user?.role === "CUSTOMER" ? req.user._id : null,
    eventType,
    orderId: mongoose.isValidObjectId(String(req.body.orderId || "")) ? req.body.orderId : null,
    revenue: Number(req.body.revenue || 0),
    metadata: {}
  });
  res.status(201).json({ recorded: true });
}));

app.get("/api/restaurant/promotions/analytics", auth(), roles(...restaurantRoles), asyncRoute(async (req, res) => {
  const restaurant = await restaurantForUser(req.user);
  const promotions = await Promotion.find({ restaurantId: restaurant._id }).select("_id title code").lean();
  const analytics = await Promise.all(promotions.map(async (promotion) => {
    const rows = await PromotionEvent.aggregate([
      { $match: { promotionId: promotion._id } },
      { $group: { _id: "$eventType", count: { $sum: 1 }, revenue: { $sum: "$revenue" } } }
    ]);
    const byType = Object.fromEntries(rows.map((row) => [row._id, row]));
    const views = byType.VIEW?.count || 0;
    const clicks = byType.CLICK?.count || 0;
    const cartAdds = byType.CART_ADD?.count || 0;
    const orders = byType.PURCHASE?.count || 0;
    const revenue = byType.PURCHASE?.revenue || 0;
    return {
      promotionId: promotion._id,
      title: promotion.title,
      code: promotion.code,
      views,
      clicks,
      ctr: views ? roundMoney(clicks / views * 100) : 0,
      cartAdds,
      orders,
      conversionRate: clicks ? roundMoney(orders / clicks * 100) : 0,
      revenue
    };
  }));
  res.json({ analytics });
}));

app.get("/api/admin/promotions/analytics", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const rows = await PromotionEvent.aggregate([
    { $group: { _id: { promotionId: "$promotionId", eventType: "$eventType" }, count: { $sum: 1 }, revenue: { $sum: "$revenue" } } },
    { $sort: { "_id.promotionId": 1 } }
  ]);
  res.json({ analytics: rows });
}));

app.get("/api/admin/marketing", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  const [promotions, advertisements] = await Promise.all([
    Promotion.find().sort({ createdAt: -1 }).limit(100).lean(),
    Advertisement.find().sort({ createdAt: -1 }).limit(100).lean()
  ]);
  res.json({ promotions, advertisements });
}));

app.get("/api/admin/banners", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (_req, res) => {
  res.set("Cache-Control", "no-store");
  const banners = await Banner.find().sort({ displayOrder: 1, createdAt: 1 }).limit(MAX_BANNERS).lean();
  res.json({ banners });
}));

app.post("/api/admin/banners", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const [lastBanner, bannerCount] = await Promise.all([
    Banner.findOne().sort({ displayOrder: -1 }).select("displayOrder").lean(),
    Banner.countDocuments()
  ]);
  if (bannerCount >= MAX_BANNERS) return res.status(409).json({ error: "The banner limit has been reached. Delete an unused banner before adding another." });
  const validation = normalizeBannerPayload({
    ...req.body,
    displayOrder: req.body.displayOrder ?? (lastBanner ? lastBanner.displayOrder + 1 : 0),
    isActive: req.body.isActive ?? true
  });
  if (validation.error) return res.status(400).json({ error: validation.error });

  const banner = await Banner.create(validation.values);
  await writeAudit({
    user: req.user,
    action: "BANNER_CREATED",
    entity: "Banner",
    entityId: banner._id,
    details: { title: banner.title, displayOrder: banner.displayOrder, isActive: banner.isActive }
  });
  res.status(201).json({ banner });
}));

app.patch("/api/admin/banners/order", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const orderedIds = req.body.orderedIds;
  if (!Array.isArray(orderedIds) || orderedIds.length > MAX_BANNERS ||
      orderedIds.some((id) => !mongoose.isValidObjectId(id)) ||
      new Set(orderedIds.map(String)).size !== orderedIds.length) {
    return res.status(400).json({ error: "Provide a unique ordered list of banner IDs." });
  }
  const currentBanners = await Banner.find().select("_id").lean();
  const currentIds = new Set(currentBanners.map((banner) => String(banner._id)));
  if (orderedIds.length !== currentIds.size || orderedIds.some((id) => !currentIds.has(String(id)))) {
    return res.status(409).json({ error: "The banner list changed. Refresh and try ordering again." });
  }

  const updatedAt = new Date();
  await Banner.bulkWrite(orderedIds.map((id, displayOrder) => ({
    updateOne: { filter: { _id: id }, update: { $set: { displayOrder, updatedAt } } }
  })));
  await writeAudit({
    user: req.user,
    action: "BANNERS_REORDERED",
    entity: "Banner",
    details: { orderedIds: orderedIds.map(String) }
  });
  res.json({ success: true });
}));

app.patch("/api/admin/banners/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Banner not found." });
  const banner = await Banner.findById(req.params.id);
  if (!banner) return res.status(404).json({ error: "Banner not found." });

  const validation = normalizeBannerPayload({ ...banner.toObject(), ...req.body });
  if (validation.error) return res.status(400).json({ error: validation.error });
  const previous = { title: banner.title, displayOrder: banner.displayOrder, isActive: banner.isActive };
  Object.assign(banner, validation.values);
  await banner.save();
  await writeAudit({
    user: req.user,
    action: "BANNER_UPDATED",
    entity: "Banner",
    entityId: banner._id,
    details: { previous, title: banner.title, displayOrder: banner.displayOrder, isActive: banner.isActive }
  });
  res.json({ banner });
}));

app.delete("/api/admin/banners/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Banner not found." });
  const banner = await Banner.findById(req.params.id);
  if (!banner) return res.status(404).json({ error: "Banner not found." });
  await banner.deleteOne();
  await writeAudit({
    user: req.user,
    action: "BANNER_DELETED",
    entity: "Banner",
    entityId: banner._id,
    details: { title: banner.title }
  });
  res.json({ deletedId: String(banner._id) });
}));

app.post("/api/admin/promotions", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  let values;
  try {
    values = validatePromotionInput(req.body);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  if (await Promotion.findOne({ code: values.code })) return res.status(409).json({ error: "That promotion code is already in use." });
  const restaurantId = mongoose.isValidObjectId(String(req.body.restaurantId || "")) ? req.body.restaurantId : null;
  const promotion = await Promotion.create({
    ...values,
    restaurantId,
    status: "APPROVED",
    createdBy: req.user._id,
    updatedBy: req.user._id
  });
  await writeAudit({ user: req.user, action: "PROMOTION_CREATED", entity: "Promotion", entityId: promotion._id, details: { code: values.code, discountType: values.discountType, discountValue: values.discountValue } });
  res.status(201).json({ promotion });
}));

app.patch("/api/admin/promotions/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const promotion = await Promotion.findById(req.params.id);
  if (!promotion) return res.status(404).json({ error: "Promotion not found." });
  const previous = promotion.active;
  if (typeof req.body.active === "boolean") promotion.active = req.body.active;
  if (typeof req.body.featured === "boolean") promotion.featured = req.body.featured;
  if (typeof req.body.sponsored === "boolean") promotion.sponsored = req.body.sponsored;
  if (typeof req.body.status === "string" && ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "SUSPENDED", "EXPIRED"].includes(req.body.status)) {
    promotion.status = req.body.status;
  }
  if (promotion.status === "SUSPENDED" || promotion.status === "REJECTED") promotion.active = false;
  promotion.updatedBy = req.user._id;
  await promotion.save();
  await writeAudit({ user: req.user, action: "PROMOTION_STATUS_CHANGED", entity: "Promotion", entityId: promotion._id, details: { previous, active: promotion.active, status: promotion.status, featured: promotion.featured, sponsored: promotion.sponsored } });
  res.json({ promotion });
}));

app.post("/api/admin/advertisements", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  const title = String(req.body.title || "").trim();
  const description = String(req.body.description || "").trim();
  const priority = Number(req.body.priority || 0);
  if (!title || !description || !Number.isFinite(priority)) return res.status(400).json({ error: "Advertisement title, description and a valid priority are required." });
  const advertisement = await Advertisement.create({ title, description, placement: "HOME_BANNER", priority, active: true });
  await writeAudit({ user: req.user, action: "ADVERTISEMENT_CREATED", entity: "Advertisement", entityId: advertisement._id, details: { title, placement: advertisement.placement } });
  res.status(201).json({ advertisement });
}));

app.patch("/api/admin/advertisements/:id", auth(), roles("ADMIN", "SUPER_ADMIN"), asyncRoute(async (req, res) => {
  if (typeof req.body.active !== "boolean") return res.status(400).json({ error: "An active true/false value is required." });
  const advertisement = await Advertisement.findById(req.params.id);
  if (!advertisement) return res.status(404).json({ error: "Advertisement not found." });
  const previous = advertisement.active;
  advertisement.active = req.body.active;
  await advertisement.save();
  await writeAudit({ user: req.user, action: "ADVERTISEMENT_STATUS_CHANGED", entity: "Advertisement", entityId: advertisement._id, details: { previous, active: advertisement.active } });
  res.json({ advertisement });
}));

registerAdminOperations(app, {
  auth,
  roles,
  models: require("./models"),
  writeAudit,
  emailNotifications,
  adminNotificationEmail
});

registerAdminHistory(app, {
  auth,
  roles,
  models: require("./models"),
  writeAudit
});

app.use((_req, res) => {
  res.locals.historyError = { message: "The requested resource was not found." };
  return res.status(404).json({ error: "The requested resource was not found." });
});
app.use((error, req, res, _next) => {
  res.locals.historyError = { message: error.message, stack: error.stack };
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "The uploaded file exceeds the allowed size limit."
      : error.code === "LIMIT_FILE_COUNT"
        ? "Upload no more than five files at a time."
        : "Upload valid files using the provided attachment field.";
    return res.status(400).json({ error: message });
  }
  if (error.type === "entity.too.large") return res.status(413).json({ error: "The uploaded data exceeds the allowed size limit." });
  if (error.code === 11000) return res.status(409).json({ error: "This request was already processed." });
  if (error.name === "ValidationError") return res.status(400).json({ error: "Some submitted information is invalid." });
  const status = Number(error.status) || 500;
  if (status >= 500) {
    console.error(JSON.stringify({
      level: "error",
      event: "api_request_failed",
      requestId: res.locals.requestId,
      category: error.category || error.code || error.name || "INTERNAL",
      method: req.method,
      path: req.path,
      status,
      message: error.message
    }));
  }
  res.status(status).json({ error: status >= 500 && !error.expose ? "Something went wrong. Please try again." : error.message });
});

app.queueRestaurantEmail = queueRestaurantEmail;
app.changedEmailFields = changedEmailFields;
app.emailEventKey = emailEventKey;
app.adminNotificationEmail = adminNotificationEmail;
app.maskLoginIdentifier = maskLoginIdentifier;
app.RESTAURANT_FIELD_LABELS = RESTAURANT_FIELD_LABELS;
app.MENU_FIELD_LABELS = MENU_FIELD_LABELS;

app.aiSearchPlatform = aiSearchPlatform;
app.whatsappNotificationService = whatsappNotificationService;
module.exports = app;
