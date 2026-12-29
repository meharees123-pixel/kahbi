const { isMenuItemWithinAvailability } = require("./bulk-menu");
const { isWithinServiceArea } = require("./rules");
const { parseRuleBasedIntent, normalizeFoodText } = require("./food-search");

const CUSTOMER_FOOD_PREFERENCES = [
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

function normalizeFoodPreferences(value) {
  if (!Array.isArray(value)) return null;
  const preferences = [...new Set(value.filter((entry) => typeof entry === "string"))];
  if (preferences.some((entry) => !CUSTOMER_FOOD_PREFERENCES.includes(entry))) return null;
  return preferences;
}

function serializeCustomerProfile(user, addresses = [], recentOrders = []) {
  return {
    id: String(user._id),
    name: user.name,
    email: String(user.email || "").endsWith("@customer.kahbi.invalid") ? "" : user.email,
    phone: user.phone || "",
    preferredLanguage: user.preferredLanguage || "en",
    notificationPreferences: {
      whatsappOrderUpdates: user.notificationPreferences?.whatsappOrderUpdates !== false,
      whatsappPromotions: user.notificationPreferences?.whatsappPromotions === true
    },
    primaryAddressId: user.primaryAddressId ? String(user.primaryAddressId) : null,
    addresses,
    foodPreferences: Array.isArray(user.foodPreferences) ? user.foodPreferences : [],
    favoriteRestaurantIds: (user.favoriteRestaurantIds || []).map(String),
    favoriteMenuItemIds: (user.favoriteMenuItemIds || []).map(String),
    recentOrders
  };
}

function isPreviousOrderQuery(query) {
  return /\b(?:my\s+)?(?:previous|last|latest|most recent|same as last time)\b/.test(
    normalizeFoodText(query)
  );
}

function findPreviousOrder(orders, query) {
  const intent = parseRuleBasedIntent(query);
  const terms = intent.keywords;
  const normalizedQuery = normalizeFoodText(query);
  const latestReference = /\b(?:same as last time|last time|most recent|latest)\b/.test(normalizedQuery);
  const ordered = [...(orders || [])].sort((left, right) =>
    new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );
  if (latestReference && !terms.length) {
    return { order: ordered[0] || null, ambiguous: false };
  }
  const matches = terms.length
    ? ordered.filter((order) => {
      const orderText = normalizeFoodText([
        order.restaurantName,
        ...(order.items || []).map((item) => item.name)
      ].join(" "));
      return terms.every((term) => orderText.includes(normalizeFoodText(term)));
    })
    : ordered;
  if (matches.length === 1) return { order: matches[0], ambiguous: false };
  if (matches.length > 1 && !latestReference) return { order: null, ambiguous: true };
  return { order: matches[0] || null, ambiguous: false };
}

function buildReorderPreview(order, restaurant, menuItems, {
  deliveryLatitude = null,
  deliveryLongitude = null,
  currentPromotion = null,
  now = new Date()
} = {}) {
  const currentById = new Map(menuItems.map((item) => [String(item._id), item]));
  const availableItems = [];
  const unavailableItems = [];
  let currentSubtotal = 0;

  for (const historicalItem of order.items || []) {
    const current = currentById.get(String(historicalItem.menuItemId));
    const available = current &&
      current.active !== false &&
      current.availability === "AVAILABLE" &&
      (current.approvalStatus === "APPROVED" || current.approvalStatus === undefined) &&
      isMenuItemWithinAvailability(current, now);
    if (!available) {
      unavailableItems.push({
        menuItemId: String(historicalItem.menuItemId),
        name: historicalItem.name,
        quantity: historicalItem.quantity,
        reason: "UNAVAILABLE"
      });
      continue;
    }
    const unitPrice = current.discountPrice !== null && current.discountPrice !== undefined
      ? Number(current.discountPrice)
      : Number(current.price);
    const quantity = Math.min(20, Math.max(1, historicalItem.quantity));
    const lineTotal = Math.round(unitPrice * quantity * 100) / 100;
    currentSubtotal += lineTotal;
    availableItems.push({
      menuItemId: String(current._id),
      name: current.name,
      quantity,
      unitPrice,
      lineTotal,
      historicalUnitPrice: historicalItem.unitPrice,
      priceChanged: Number(historicalItem.unitPrice) !== unitPrice,
      category: current.category || "",
      imageUrl: current.imageUrl || ""
    });
  }

  const latitude = deliveryLatitude ?? order.latitude;
  const longitude = deliveryLongitude ?? order.longitude;
  const hasDeliveryCoordinates = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));
  const deliveryEligible = hasDeliveryCoordinates &&
    isWithinServiceArea(
      Number(latitude),
      Number(longitude),
      restaurant.latitude,
      restaurant.longitude,
      restaurant.serviceRadiusKm
    );
  const promotionEligible = Boolean(
    currentPromotion &&
    order.promotionCode &&
    currentPromotion.code === order.promotionCode
  );

  return {
    restaurant: {
      _id: String(restaurant._id),
      name: restaurant.name,
      availability: restaurant.availability,
      status: restaurant.status,
      serviceRadiusKm: restaurant.serviceRadiusKm
    },
    items: availableItems,
    unavailableItems,
    currentSubtotal: Math.round(currentSubtotal * 100) / 100,
    historicalSubtotal: order.subtotal,
    priceChanged: availableItems.some((item) => item.priceChanged),
    deliveryEligible,
    deliveryLatitude: hasDeliveryCoordinates ? Number(latitude) : null,
    deliveryLongitude: hasDeliveryCoordinates ? Number(longitude) : null,
    promotion: promotionEligible ? {
      code: currentPromotion.code,
      promotionType: currentPromotion.promotionType,
      discountType: currentPromotion.discountType,
      discountValue: currentPromotion.discountValue
    } : null,
    promotionCode: promotionEligible ? order.promotionCode : "",
    canPrepareCart: availableItems.length > 0 &&
      restaurant.status === "APPROVED" &&
      restaurant.availability === "OPEN"
  };
}

module.exports = {
  CUSTOMER_FOOD_PREFERENCES,
  normalizeFoodPreferences,
  serializeCustomerProfile,
  isPreviousOrderQuery,
  findPreviousOrder,
  buildReorderPreview
};
