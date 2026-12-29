const mongoose = require("mongoose");

const PROMOTION_TYPES = [
  "PERCENTAGE", "FIXED_AMOUNT", "BUY_X_GET_Y", "COMBO", "HAPPY_HOUR",
  "DAY_BASED", "WEEKEND", "FREE_DELIVERY", "FIRST_ORDER", "LOYALTY",
  "FLASH_SALE", "RESTAURANT_WIDE", "CATEGORY", "SPONSORED", "FEATURED"
];

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function normalizeTime(value) {
  return String(value || "").trim();
}

function qatarScheduleNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Qatar",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type)?.value || "";
  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    day: weekdayMap[get("weekday")] ?? 0,
    time: `${get("hour")}:${get("minute")}`
  };
}

function validatePromotionInput(body, { requireCode = true } = {}) {
  const code = String(body.code || "").trim().toUpperCase();
  const title = String(body.title || "").trim();
  if (requireCode && !/^[A-Z0-9_-]{3,24}$/.test(code)) throw new Error("Enter a valid promotion code of 3–24 letters or numbers.");
  if (!title || title.length > 160) throw new Error("Enter a promotion title of 1–160 characters.");

  const requestedPromotionType = String(body.promotionType || body.discountType || "PERCENTAGE").toUpperCase();
  const promotionType = PROMOTION_TYPES.includes(requestedPromotionType) ? requestedPromotionType : "PERCENTAGE";
  const discountType = String(body.discountType || (promotionType === "FIXED_AMOUNT" ? "FIXED_AMOUNT" : promotionType === "FREE_DELIVERY" ? "FREE_DELIVERY" : promotionType === "BUY_X_GET_Y" ? "BUY_X_GET_Y" : promotionType === "COMBO" ? "COMBO" : "PERCENTAGE")).toUpperCase();
  const discountValue = Number(body.discountValue || 0);
  if (discountType === "PERCENTAGE" && (!Number.isFinite(discountValue) || discountValue <= 0 || discountValue > 100)) throw new Error("Percentage discounts must be from 1 to 100.");
  if (discountType === "FIXED_AMOUNT" && (!Number.isFinite(discountValue) || discountValue <= 0)) throw new Error("Fixed discounts must be greater than zero.");
  if (["PERCENTAGE", "FIXED_AMOUNT", "FREE_DELIVERY", "BUY_X_GET_Y", "COMBO"].includes(discountType) === false) throw new Error("Choose a supported discount type.");
  if (discountType === "BUY_X_GET_Y" && (!Number.isInteger(Number(body.buyQuantity)) || Number(body.buyQuantity) < 1 || !Number.isInteger(Number(body.getQuantity)) || Number(body.getQuantity) < 1)) {
    throw new Error("Buy-X/Get-Y promotions require positive whole-number quantities.");
  }
  if (discountType === "COMBO" && (!Number.isFinite(Number(body.promotionalPrice)) || Number(body.promotionalPrice) < 0)) {
    throw new Error("Combo promotions require a valid promotional price.");
  }

  const minimumOrder = Number(body.minimumOrder || body.minOrderAmount || 0);
  const maximumDiscount = Number(body.maximumDiscount || 1000);
  if (!Number.isFinite(minimumOrder) || minimumOrder < 0) throw new Error("Minimum order must be zero or greater.");
  if (!Number.isFinite(maximumDiscount) || maximumDiscount < 0) throw new Error("Maximum discount must be zero or greater.");

  const startsAtValue = body.startsAt || body.startDate;
  const endsAtValue = body.endsAt || body.endDate;
  const startsAt = startsAtValue ? new Date(startsAtValue) : new Date();
  const endsAt = endsAtValue ? new Date(endsAtValue) : null;
  if (Number.isNaN(startsAt.getTime())) throw new Error("Enter a valid start date.");
  if (endsAt && Number.isNaN(endsAt.getTime())) throw new Error("Enter a valid end date.");
  if (endsAt && endsAt < startsAt) throw new Error("The end date must be after the start date.");
  if (body.startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.startTime))) throw new Error("Start time must use HH:mm format.");
  if (body.endTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.endTime))) throw new Error("End time must use HH:mm format.");
  if (!Number.isFinite(Number(body.usageLimit || 0)) || Number(body.usageLimit || 0) < 0) throw new Error("Usage limit must be zero or greater.");
  if (!Number.isFinite(Number(body.priority || 0)) || Number(body.priority || 0) < 0) throw new Error("Priority must be zero or greater.");

  const activeDays = Array.isArray(body.activeDays)
    ? [...new Set(body.activeDays.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))]
    : [];
  const applicableItems = Array.isArray(body.applicableItems)
    ? body.applicableItems.filter((id) => mongoose.isValidObjectId(String(id))).map(String)
    : [];
  const applicableCategories = Array.isArray(body.applicableCategories)
    ? body.applicableCategories.map((value) => String(value).trim()).filter(Boolean).slice(0, 50)
    : [];
  const comboItems = Array.isArray(body.comboItems)
    ? body.comboItems.filter((id) => mongoose.isValidObjectId(String(id))).map(String)
    : [];
  const usageLimit = Number(body.usageLimit || 0);
  if (!Number.isInteger(usageLimit)) throw new Error("Usage limit must be a whole number.");
  if (body.originalPrice != null && (!Number.isFinite(Number(body.originalPrice)) || Number(body.originalPrice) < 0)) throw new Error("Original price must be zero or greater.");
  if (body.promotionalPrice != null && (!Number.isFinite(Number(body.promotionalPrice)) || Number(body.promotionalPrice) < 0)) throw new Error("Promotional price must be zero or greater.");

  return {
    code,
    title,
    description: String(body.description || "").trim().slice(0, 500),
    promotionType,
    discountType,
    discountValue,
    minimumOrder,
    maximumDiscount,
    originalPrice: body.originalPrice == null ? null : roundMoney(Number(body.originalPrice)),
    promotionalPrice: body.promotionalPrice == null ? null : roundMoney(Number(body.promotionalPrice)),
    applicableItems,
    applicableCategories,
    comboItems,
    buyQuantity: body.buyQuantity == null ? null : Number(body.buyQuantity),
    getQuantity: body.getQuantity == null ? null : Number(body.getQuantity),
    offerBanner: String(body.offerBanner || "").slice(0, 350100),
    offerImage: String(body.offerImage || "").slice(0, 350100),
    usageLimit,
    startsAt,
    endsAt,
    activeDays,
    startTime: normalizeTime(body.startTime),
    endTime: normalizeTime(body.endTime),
    priority: Number(body.priority || 0),
    featured: body.featured === true,
    sponsored: body.sponsored === true,
    status: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "SUSPENDED", "EXPIRED"].includes(String(body.status || "").toUpperCase()) ? String(body.status).toUpperCase() : "APPROVED",
    active: body.active !== false
  };
}

function isPromotionActive(promotion, now = new Date()) {
  if (!promotion || promotion.active !== true) return false;
  if (!["APPROVED", undefined, null].includes(promotion.status)) return false;
  if (promotion.startsAt && new Date(promotion.startsAt) > now) return false;
  if (promotion.endsAt && new Date(promotion.endsAt) < now) return false;
  if (promotion.usageLimit > 0 && promotion.usageCount >= promotion.usageLimit) return false;
  const schedule = qatarScheduleNow(now);
  if (Array.isArray(promotion.activeDays) && promotion.activeDays.length && !promotion.activeDays.includes(schedule.day)) return false;
  const startTime = normalizeTime(promotion.startTime);
  const endTime = normalizeTime(promotion.endTime);
  if (startTime && endTime) {
    if (startTime <= endTime ? (schedule.time < startTime || schedule.time > endTime) : (schedule.time < startTime && schedule.time > endTime)) return false;
  }
  return true;
}

function calculatePromotionDiscount(promotion, {
  subtotal,
  menuItems = [],
  quantities = new Map(),
  restaurantMinOrder = 0,
  subtotalBeforeDiscount = 0,
  now = new Date()
}) {
  if (!isPromotionActive(promotion, now)) return { discount: 0, valid: false, reason: "This promotion is not active." };
  const baseSubtotal = roundMoney(subtotalBeforeDiscount || subtotal);
  const minimumOrder = Number(promotion.minimumOrder || 0);
  if (baseSubtotal < minimumOrder || baseSubtotal < Number(restaurantMinOrder || 0)) return { discount: 0, valid: false, reason: "The minimum order for this promotion has not been reached." };
  const scopedItems = menuItems.filter((item) => {
    if (promotion.applicableItems?.length && !promotion.applicableItems.map(String).includes(String(item._id))) return false;
    if (promotion.applicableCategories?.length && !promotion.applicableCategories.includes(String(item.category || ""))) return false;
    return true;
  });
  const hasScope = promotion.applicableItems?.length || promotion.applicableCategories?.length;
  const scopedSubtotal = hasScope
    ? roundMoney(scopedItems.reduce((sum, item) => {
      const quantity = quantities instanceof Map ? quantities.get(String(item._id)) : Number(quantities?.[String(item._id)] || 0);
      return sum + Number(item.price || 0) * Number(quantity || 0);
    }, 0))
    : baseSubtotal;

  if (promotion.discountType === "FREE_DELIVERY" || promotion.promotionType === "FREE_DELIVERY") {
    return { discount: 0, valid: true, freeDelivery: true };
  }
  if (promotion.discountType === "FIXED_AMOUNT") {
    return { discount: roundMoney(Math.min(Number(promotion.discountValue || 0), scopedSubtotal)), valid: true };
  }
  if (promotion.discountType === "PERCENTAGE") {
    const maximumDiscount = promotion.maximumDiscount == null ? 1000 : Number(promotion.maximumDiscount);
    const discount = roundMoney(Math.min(scopedSubtotal * Number(promotion.discountValue || 0) / 100, maximumDiscount));
    return { discount, valid: true };
  }
  if (promotion.discountType === "BUY_X_GET_Y" || promotion.promotionType === "BUY_X_GET_Y") {
    const buy = Number(promotion.buyQuantity || 0);
    const get = Number(promotion.getQuantity || 0);
    if (!buy || !get) return { discount: 0, valid: false, reason: "This buy-and-get promotion is not configured." };
    let discount = 0;
    for (const item of menuItems) {
      const id = String(item._id);
      if (promotion.applicableItems?.length && !promotion.applicableItems.map(String).includes(id)) continue;
      if (promotion.applicableCategories?.length && !promotion.applicableCategories.includes(String(item.category || ""))) continue;
      const quantity = quantities instanceof Map ? quantities.get(id) : Number(quantities?.[id] || 0);
      const freeUnits = Math.floor(quantity / (buy + get)) * get;
      discount += roundMoney(freeUnits * Number(item.price || 0));
    }
    return { discount: Math.min(discount, baseSubtotal), valid: discount > 0 };
  }
  if (promotion.discountType === "COMBO" || promotion.promotionType === "COMBO") {
    if (promotion.promotionalPrice == null) return { discount: 0, valid: false, reason: "This combo promotion is not configured." };
    if (promotion.comboItems?.length) {
      const itemById = new Map(menuItems.map((item) => [String(item._id), item]));
      const comboEligible = promotion.comboItems.every((id) => {
        const item = itemById.get(String(id));
        if (!item) return false;
        const quantity = quantities instanceof Map ? quantities.get(String(id)) : Number(quantities?.[String(id)] || 0);
        return quantity >= 1;
      });
      if (!comboEligible) return { discount: 0, valid: false, reason: "Add all combo items to use this promotion." };
      const comboOriginal = promotion.comboItems.reduce((sum, id) => {
        const item = itemById.get(String(id));
        return sum + (item ? Number(item.price || 0) : 0);
      }, 0);
      const discount = roundMoney(Math.max(0, comboOriginal - Number(promotion.promotionalPrice)));
      if (discount <= 0) return { discount: 0, valid: false, reason: "This combo promotion does not reduce the order total." };
      return { discount: Math.min(discount, baseSubtotal), valid: true };
    }
    const discount = roundMoney(Math.max(0, baseSubtotal - Number(promotion.promotionalPrice)));
    if (discount <= 0) return { discount: 0, valid: false, reason: "This combo promotion does not reduce the order total." };
    return { discount, valid: true };
  }
  return { discount: 0, valid: true };
}

module.exports = {
  PROMOTION_TYPES,
  roundMoney,
  qatarScheduleNow,
  validatePromotionInput,
  isPromotionActive,
  calculatePromotionDiscount
};
