const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const { Schema } = mongoose;
const { SEARCH_INTENTS, SEARCH_LANGUAGES } = require("./ai-search-intelligence");

const CustomerAddressSchema = new Schema({
  labelType: { type: String, enum: ["HOME", "OFFICE", "OTHER"], default: "HOME" },
  customLabel: { type: String, default: "", trim: true, maxlength: 60 },
  floorNumber: { type: String, default: "", trim: true, maxlength: 20 },
  roomNumber: { type: String, default: "", trim: true, maxlength: 20 },
  buildingNumber: { type: String, default: "", trim: true, maxlength: 50 },
  streetNumber: { type: String, default: "", trim: true, maxlength: 60 },
  streetName: { type: String, default: "", trim: true, maxlength: 120 },
  zone: { type: String, default: "", trim: true, maxlength: 50 },
  area: { type: String, default: "", trim: true, maxlength: 100 },
  city: { type: String, default: "", trim: true, maxlength: 100 },
  country: { type: String, default: "", trim: true, maxlength: 100 },
  recipientName: { type: String, default: "", trim: true, maxlength: 100 },
  landmark: { type: String, default: "", trim: true, maxlength: 160 },
  deliveryInstructions: { type: String, default: "", trim: true, maxlength: 500 },
  latitude: { type: Number, default: null },
  longitude: { type: Number, default: null },
  isPrimary: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { _id: true });

const RestaurantSchedulingSchema = new Schema({
  enabled: { type: Boolean, default: false },
  maxAdvanceDays: { type: Number, default: 30, min: 1, max: 90 },
  minLeadMinutes: { type: Number, default: 60, min: 15, max: 1440 },
  availableDays: { type: [Number], default: [] },
  windows: [{
    start: { type: String, required: true },
    end: { type: String, required: true }
  }],
  maxCapacity: { type: Number, default: 20, min: 1, max: 1000 },
  cutoffMinutes: { type: Number, default: 30, min: 0, max: 1440 },
  blackouts: [{
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true }
  }],
  acceptancePreference: {
    type: String,
    enum: ["MANUAL", "AUTO"],
    default: "MANUAL"
  }
}, { _id: false });

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: "" },
    whatsappVerifiedAt: { type: Date, default: null },
    phoneVerifiedAt: { type: Date, default: null },
    notificationPreferences: {
      whatsappOrderUpdates: { type: Boolean, default: true },
      whatsappPromotions: { type: Boolean, default: false }
    },
    preferredLanguage: { type: String, enum: ["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"], default: "en" },
    foodPreferences: {
      type: [String],
      enum: ["VEGETARIAN", "VEGAN", "NON_VEGETARIAN", "SPICY", "HEALTHY", "LOW_CALORIE", "LOW_CARB", "HIGH_PROTEIN", "GLUTEN_FREE", "MILD", "SOUR", "HOT"],
      default: []
    },
    favoriteRestaurantIds: [{ type: Schema.Types.ObjectId, ref: "Restaurant", default: [] }],
    favoriteMenuItemIds: [{ type: Schema.Types.ObjectId, ref: "MenuItem", default: [] }],
    customerTermsVersion: { type: String, default: "" },
    customerTermsAcceptedAt: { type: Date, default: null },
    addresses: { type: [CustomerAddressSchema], default: [] },
    primaryAddressId: { type: Schema.Types.ObjectId, default: null },
    passwordHash: { type: String, required: true, select: false },
    passwordChangedAt: { type: Date, default: null },
    role: {
      type: String,
      enum: ["CUSTOMER", "RESTAURANT_OWNER", "RESTAURANT_MANAGER", "RESTAURANT_STAFF", "ADMIN", "SUPER_ADMIN"],
      required: true
    },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED", "DEACTIVATED"], default: "ACTIVE" },
    demo: { type: Boolean, default: false }
  },
  { timestamps: true }
);
UserSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 12);
};
UserSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

const RestaurantSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    imageData: { type: String, default: "", maxlength: 350100 },
    hotelName: { type: String, default: "" },
    searchAliases: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    searchKeywords: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    searchText: { type: String, default: "", maxlength: 5000 },
    cuisine: { type: [String], default: [] },
    description: { type: String, default: "" },
    address: { type: String, required: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    serviceRadiusKm: { type: Number, default: null },
    phone: { type: String, default: "" },
    whatsapp: { type: String, default: "" },
    notificationPreferences: {
      whatsappNewOrders: { type: Boolean, default: true },
      whatsappCancellations: { type: Boolean, default: true },
      whatsappOperationalAlerts: { type: Boolean, default: true }
    },
    email: { type: String, default: "" },
    preparationMinutes: { type: Number, default: 35, min: 1 },
    minOrder: { type: Number, default: 0, min: 0 },
    maxOrder: { type: Number, default: 1000, min: 1 },
    paymentMethods: { type: [String], enum: ["CASH_TO_RESTAURANT", "POS_MACHINE"], default: ["CASH_TO_RESTAURANT"] },
    status: {
      type: String,
      enum: ["DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"],
      default: "PENDING_REVIEW"
    },
    availability: { type: String, enum: ["OPEN", "CLOSED", "TEMPORARILY_UNAVAILABLE", "PAUSED"], default: "OPEN" },
    demo: { type: Boolean, default: false },
    category: { type: String, default: "Restaurant" },
    partnerRegistrationId: { type: String, default: undefined, unique: true, sparse: true },
    ratingAverage: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    scheduling: { type: RestaurantSchedulingSchema, default: () => ({}) }
  },
  { timestamps: true }
);
RestaurantSchema.index({ status: 1, availability: 1, ratingAverage: -1, ratingCount: -1 });
RestaurantSchema.index(
  { name: "text", hotelName: "text", searchText: "text" },
  { name: "restaurant_search_text", weights: { name: 10, hotelName: 8, searchText: 6 } }
);

const MenuItemSchema = new Schema(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
    category: { type: String, required: true, trim: true },
    subcategory: { type: String, default: "", trim: true, maxlength: 100 },
    tags: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    ingredients: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
    name: { type: String, required: true, trim: true },
    imageData: { type: String, default: "", maxlength: 350100 },
    imageUrl: { type: String, default: "", maxlength: 2048 },
    itemCode: { type: String, default: undefined, trim: true, maxlength: 100 },
    availabilityStart: { type: String, default: "" },
    availabilityEnd: { type: String, default: "" },
    availabilityWindows: {
      type: [{ start: { type: String, required: true }, end: { type: String, required: true } }],
      default: []
    },
    description: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, default: null, min: 0 },
    foodType: { type: String, enum: ["VEGETARIAN", "NON_VEGETARIAN", "VEGAN", null], default: null },
    customizationOptions: { type: String, default: "", maxlength: 1000 },
    currency: { type: String, default: "QAR" },
    availability: { type: String, enum: ["AVAILABLE", "UNAVAILABLE", "TEMPORARILY_UNAVAILABLE"], default: "AVAILABLE" },
    approvalStatus: { type: String, enum: ["PENDING_REVIEW", "APPROVED", "REJECTED"], default: "APPROVED", index: true },
    active: { type: Boolean, default: true },
    bestSeller: { type: Boolean, default: false },
    chefRecommended: { type: Boolean, default: false },
    preparationMinutes: { type: Number, default: 15, min: 1 },
    demo: { type: Boolean, default: false }
  },
  { timestamps: true }
);
MenuItemSchema.index({ restaurantId: 1, itemCode: 1 }, {
  unique: true,
  partialFilterExpression: { itemCode: { $type: "string" } }
});
MenuItemSchema.index({ name: "text", category: "text", description: "text" }, {
  name: "menuitem_food_text",
  weights: { name: 10, category: 5, description: 1 }
});

const CustomerCartSchema = new Schema({
  customerId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
  items: [{
    menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
    quantity: { type: Number, required: true, min: 1, max: 20 }
  }]
}, { timestamps: true });

const OrderNotificationOutboxSchema = new Schema({
  eventKey: { type: String, required: true },
  recipientId: { type: Schema.Types.ObjectId, required: true },
  recipientRole: { type: String, enum: ["CUSTOMER", "RESTAURANT"], required: true },
  notificationType: { type: String, enum: ["NEW_ORDER", "ORDER_STATUS_CHANGED", "SCHEDULE_STATUS_CHANGED"], required: true },
  channel: { type: String, enum: ["IN_APP", "WHATSAPP"], default: "IN_APP" },
  template: { type: String, default: "", maxlength: 128 },
  provider: { type: String, enum: ["META", "TWILIO", "DISABLED", ""], default: "" },
  recipientType: { type: String, enum: ["CUSTOMER", "RESTAURANT", ""], default: "" },
  status: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
  processedAt: { type: Date, default: null },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  processingLeaseUntil: { type: Date, default: null },
  lastError: { type: String, default: "" }
});

const OrderSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    guest: {
      name: { type: String, default: "" },
      phone: { type: String, default: "" }
    },
    sourceSearchEventId: { type: Schema.Types.ObjectId, ref: "AiSearchEvent", default: null },
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
    restaurantName: { type: String, required: true },
    items: [{
      menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
      name: { type: String, required: true },
      unitPrice: { type: Number, required: true },
      quantity: { type: Number, required: true, min: 1 },
      lineTotal: { type: Number, required: true },
      instructions: { type: String, default: "" }
    }],
    address: { type: String, required: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    deliveryFee: { type: Number, default: 0 },
    adminFee: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: "QAR" },
    promotionCode: { type: String, default: "" },
    promotionId: { type: Schema.Types.ObjectId, ref: "Promotion", default: null },
    promotionSnapshot: { type: Schema.Types.Mixed, default: null },
    paymentMethod: { type: String, enum: ["CASH_TO_RESTAURANT", "POS_MACHINE"], default: "CASH_TO_RESTAURANT" },
    paymentStatus: { type: String, enum: ["NOT_REQUIRED", "PENDING", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"], default: "NOT_REQUIRED" },
    status: { type: String, default: "RESTAURANT_PENDING", index: true },
    estimatedPreparationMinutes: { type: Number, default: 35 },
    cancellationReason: { type: String, default: "" },
    rejectionReason: { type: String, default: "" },
    commissionRate: { type: Number, default: 0 },
    commissionAmount: { type: Number, default: 0 },
    statusHistory: [{
      previousStatus: { type: String, default: "" },
      status: { type: String, required: true },
      changedBy: { type: String, default: "SYSTEM" },
      role: { type: String, default: "SYSTEM" },
      reason: { type: String, default: "" },
      createdAt: { type: Date, default: Date.now }
    }],
    notificationOutbox: { type: [OrderNotificationOutboxSchema], default: [], select: false },
    customerTermsVersion: { type: String, default: "" },
    customerTermsAcceptedAt: { type: Date, default: null },
    isScheduled: { type: Boolean, default: false, index: true },
    scheduledDeliveryAt: { type: Date, default: null, index: true },
    scheduledPreparationAt: { type: Date, default: null },
    schedulingStatus: {
      type: String,
      enum: ["NONE", "REQUESTED", "CONFIRMED", "REJECTED", "CANCELLED", "AT_RISK", "READY_FOR_PREPARATION"],
      default: "NONE",
      index: true
    },
    scheduleConfirmedAt: { type: Date, default: null },
    scheduleConfirmedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    scheduleRejectedAt: { type: Date, default: null },
    scheduleRejectionReason: { type: String, default: "", maxlength: 500 },
    scheduleCancelledAt: { type: Date, default: null },
    scheduleCancellationReason: { type: String, default: "", maxlength: 500 },
    scheduleVersion: { type: Number, default: 0 },
    lastScheduleValidationAt: { type: Date, default: null },
    scheduleCapacityKey: { type: String, default: "", maxlength: 200 },
    scheduleCapacityUnits: { type: Number, default: 0, min: 0 },
    scheduleWorkerLeaseId: { type: String, default: "", maxlength: 100 },
    scheduleWorkerLeaseUntil: { type: Date, default: null },
    scheduleWorkerAttempts: { type: Number, default: 0, min: 0 },
    scheduleWorkerNextAttemptAt: { type: Date, default: null },
    scheduleWorkerProcessedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);
OrderSchema.index({ customerId: 1, createdAt: -1 });
OrderSchema.index({ restaurantId: 1, status: 1, createdAt: -1 });
OrderSchema.index({ createdAt: 1 }, { name: "order_created_at_report" });
OrderSchema.index({ restaurantId: 1, createdAt: 1 }, { name: "order_restaurant_created_at_report" });
OrderSchema.index({ "notificationOutbox.processedAt": 1, createdAt: 1 });
OrderSchema.index(
  { restaurantId: 1, scheduledDeliveryAt: 1, schedulingStatus: 1 },
  { name: "order_scheduled_delivery" }
);
OrderSchema.index(
  { schedulingStatus: 1, scheduleWorkerNextAttemptAt: 1, scheduleWorkerLeaseUntil: 1 },
  { name: "order_schedule_worker" }
);

const ScheduledOrderCapacitySchema = new Schema({
  capacityKey: { type: String, required: true, unique: true, maxlength: 200 },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
  scheduledAt: { type: Date, required: true, index: true },
  capacity: { type: Number, required: true, min: 1 },
  reservedUnits: { type: Number, required: true, min: 0 }
}, { timestamps: true });
ScheduledOrderCapacitySchema.index(
  { restaurantId: 1, scheduledAt: 1 },
  { name: "scheduled_capacity_window" }
);

const NotificationSchema = new Schema({
  eventKey: { type: String, required: true, unique: true },
  recipientId: { type: Schema.Types.ObjectId, required: true },
  recipientRole: { type: String, enum: ["CUSTOMER", "RESTAURANT"], required: true },
  notificationType: { type: String, enum: ["NEW_ORDER", "ORDER_STATUS_CHANGED", "SCHEDULE_STATUS_CHANGED"], required: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
  status: { type: String, default: "" },
  title: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 300 },
  isRead: { type: Boolean, default: false },
  readAt: { type: Date, default: null }
}, { timestamps: true });
NotificationSchema.index({ recipientId: 1, recipientRole: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, recipientRole: 1, isRead: 1, createdAt: -1 });

const BillingTransactionSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
  customerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  transactionType: { type: String, default: "ORDER_COMPLETED" },
  grossAmount: { type: Number, required: true },
  commissionRate: { type: Number, required: true },
  commissionAmount: { type: Number, required: true },
  adminFee: { type: Number, default: 0 },
  advertisementFee: { type: Number, default: 0 },
  promotionFee: { type: Number, default: 0 },
  netRestaurantAmount: { type: Number, required: true },
  currency: { type: String, default: "QAR" },
  status: { type: String, default: "RECORDED" }
}, { timestamps: true });
BillingTransactionSchema.index({ createdAt: 1 }, { name: "billing_created_at_report" });
BillingTransactionSchema.index({ restaurantId: 1, createdAt: 1 }, { name: "billing_restaurant_created_at_report" });

const PromotionSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  title: { type: String, required: true },
  description: { type: String, default: "" },
  promotionType: {
    type: String,
    enum: ["PERCENTAGE", "FIXED_AMOUNT", "BUY_X_GET_Y", "COMBO", "HAPPY_HOUR", "DAY_BASED", "WEEKEND", "FREE_DELIVERY", "FIRST_ORDER", "LOYALTY", "FLASH_SALE", "RESTAURANT_WIDE", "CATEGORY", "SPONSORED", "FEATURED"],
    default: "PERCENTAGE"
  },
  discountType: { type: String, enum: ["PERCENTAGE", "FIXED_AMOUNT", "FREE_DELIVERY", "BUY_X_GET_Y", "COMBO"], default: "PERCENTAGE" },
  discountValue: { type: Number, required: true, min: 0 },
  minimumOrder: { type: Number, default: 0 },
  maximumDiscount: { type: Number, default: 1000 },
  originalPrice: { type: Number, default: null, min: 0 },
  promotionalPrice: { type: Number, default: null, min: 0 },
  applicableItems: [{ type: Schema.Types.ObjectId, ref: "MenuItem", default: [] }],
  applicableCategories: [{ type: String, trim: true, maxlength: 80, default: [] }],
  comboItems: [{ type: Schema.Types.ObjectId, ref: "MenuItem", default: [] }],
  buyQuantity: { type: Number, default: null, min: 1, max: 100 },
  getQuantity: { type: Number, default: null, min: 1, max: 100 },
  offerBanner: { type: String, default: "", maxlength: 350100 },
  offerImage: { type: String, default: "", maxlength: 350100 },
  usageLimit: { type: Number, default: 0 },
  usageCount: { type: Number, default: 0 },
  startsAt: { type: Date, default: Date.now },
  endsAt: { type: Date, default: null },
  activeDays: [{ type: Number, min: 0, max: 6, default: [] }],
  startTime: { type: String, default: "" },
  endTime: { type: String, default: "" },
  priority: { type: Number, default: 0, min: 0 },
  featured: { type: Boolean, default: false },
  sponsored: { type: Boolean, default: false },
  status: { type: String, enum: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "REJECTED", "SUSPENDED", "EXPIRED"], default: "APPROVED" },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  active: { type: Boolean, default: true },
  demo: { type: Boolean, default: false }
}, { timestamps: true });
PromotionSchema.index({ active: 1, restaurantId: 1, startsAt: 1, endsAt: 1, status: 1 });
PromotionSchema.index({ status: 1, featured: -1, sponsored: -1, priority: -1 });
PromotionSchema.index({ title: "text", description: "text", code: "text" });

const PromotionEventSchema = new Schema({
  promotionId: { type: Schema.Types.ObjectId, ref: "Promotion", required: true, index: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null, index: true },
  customerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  eventType: {
    type: String,
    enum: ["VIEW", "CLICK", "OPEN", "RESTAURANT_OPEN", "CART_ADD", "CHECKOUT", "PURCHASE"],
    required: true,
    index: true
  },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
  revenue: { type: Number, default: 0, min: 0 },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
PromotionEventSchema.index({ promotionId: 1, eventType: 1, createdAt: -1 });
PromotionEventSchema.index({ restaurantId: 1, createdAt: -1 });

const AdvertisementSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: "", maxlength: 500 },
  placement: { type: String, enum: ["HOME_BANNER", "RESTAURANT_LISTING", "RESTAURANT_PAGE"], default: "HOME_BANNER" },
  priority: { type: Number, default: 0 },
  sponsoredLabel: { type: String, default: "Sponsored" },
  startsAt: { type: Date, default: Date.now },
  endsAt: { type: Date, default: null },
  active: { type: Boolean, default: true },
  demo: { type: Boolean, default: false }
}, { timestamps: true });

const BannerSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  subtitle: { type: String, default: "", trim: true, maxlength: 300 },
  imageUrl: { type: String, required: true, maxlength: 350100 },
  tabletImageUrl: { type: String, default: "", maxlength: 350100 },
  mobileImageUrl: { type: String, default: "", maxlength: 350100 },
  ctaText: { type: String, default: "", trim: true, maxlength: 60 },
  ctaLink: { type: String, default: "", trim: true, maxlength: 2048 },
  displayOrder: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true, index: true },
  startDate: { type: Date, default: null },
  endDate: { type: Date, default: null }
}, { timestamps: true });
BannerSchema.index({ isActive: 1, displayOrder: 1, startDate: 1, endDate: 1 });

const AdvertisementEventSchema = new Schema({
  advertisementId: { type: Schema.Types.ObjectId, ref: "Advertisement", required: true, index: true },
  eventType: { type: String, enum: ["IMPRESSION", "CLICK"], required: true },
  createdAt: { type: Date, default: Date.now, index: true }
}, { versionKey: false });

const RatingSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
  customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true },
  stars: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: "", maxlength: 1000 }
}, { timestamps: true });

const FeedbackSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, unique: true, index: true },
  customerId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  customerContact: { type: String, default: "", trim: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
  overallRating: { type: Number, required: true, min: 1, max: 5 },
  foodRating: { type: Number, default: null, min: 1, max: 5 },
  deliveryRating: { type: Number, default: null, min: 1, max: 5 },
  comment: { type: String, default: "", maxlength: 500 },
  submittedAt: { type: Date, default: Date.now }
}, { timestamps: true });

const AuditSchema = new Schema({
  timestamp: { type: Date, default: Date.now },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  role: { type: String, default: "SYSTEM" },
  userRole: { type: String, default: "SYSTEM" },
  userName: { type: String, default: "" },
  userEmail: { type: String, default: "" },
  action: { type: String, required: true },
  actionType: { type: String, default: "" },
  module: { type: String, default: "" },
  description: { type: String, default: "" },
  entity: { type: String, required: true },
  entityId: { type: String, default: "" },
  details: { type: Schema.Types.Mixed, default: {} },
  oldData: { type: Schema.Types.Mixed, default: null },
  newData: { type: Schema.Types.Mixed, default: null },
  requestMethod: { type: String, default: "" },
  requestUrl: { type: String, default: "" },
  ipAddress: { type: String, default: "" },
  userAgent: { type: String, default: "" },
  deviceType: { type: String, default: "UNKNOWN" },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
  ticketId: { type: Schema.Types.ObjectId, ref: "SupportTicket", default: null },
  policyId: { type: Schema.Types.ObjectId, ref: "Policy", default: null },
  status: { type: String, default: "SUCCESS" },
  severity: { type: String, default: "INFO" },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true });
AuditSchema.index({ createdAt: -1 });
AuditSchema.index({ userId: 1, createdAt: -1 }, { name: "audit_user_created" });
AuditSchema.index({ module: 1, actionType: 1, createdAt: -1 });
AuditSchema.index({ timestamp: 1 }, {
  name: "audit_timestamp_retention",
  expireAfterSeconds: retentionSeconds("AUDIT_LOG_RETENTION_DAYS", 365)
});

function retentionSeconds(variable, defaultDays) {
  const days = Number(process.env[variable] || defaultDays);
  return Math.max(1, Number.isFinite(days) ? days : defaultDays) * 24 * 60 * 60;
}

function createHistorySchema(fields, retentionVariable, defaultRetentionDays, indexes = [], retentionIndexName) {
  const schema = new Schema(fields, { timestamps: true, versionKey: false });
  schema.index({ createdAt: 1 }, {
    ...(retentionIndexName ? { name: retentionIndexName } : {}),
    expireAfterSeconds: retentionSeconds(retentionVariable, defaultRetentionDays)
  });
  for (const index of indexes) schema.index(index.key, index.options || {});
  return schema;
}

const ErrorLogSchema = createHistorySchema({
  timestamp: { type: Date, default: Date.now, index: true },
  errorMessage: { type: String, required: true, maxlength: 2000 },
  errorStack: { type: String, default: "", maxlength: 12000 },
  module: { type: String, default: "api", maxlength: 80 },
  endpoint: { type: String, default: "", maxlength: 300 },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  requestBody: { type: Schema.Types.Mixed, default: {} },
  queryParams: { type: Schema.Types.Mixed, default: {} },
  headers: { type: Schema.Types.Mixed, default: {} },
  severity: { type: String, default: "ERROR", enum: ["INFO", "WARNING", "ERROR", "CRITICAL"] },
  statusCode: { type: Number, default: 500, min: 100, max: 599 },
  fixed: { type: Boolean, default: false }
}, "ERROR_LOG_RETENTION_DAYS", 180, [
  { key: { statusCode: 1, createdAt: -1 }, options: { name: "error_status_created" } },
  { key: { module: 1, createdAt: -1 } }
], "error_created_retention");

const EmailHistorySchema = createHistorySchema({
  timestamp: { type: Date, default: Date.now, index: true },
  eventKey: { type: String, default: "", maxlength: 300, index: true },
  recipient: { type: String, required: true, maxlength: 320 },
  cc: { type: [String], default: [] },
  bcc: { type: [String], default: [] },
  subject: { type: String, default: "", maxlength: 998 },
  templateName: { type: String, default: "", maxlength: 120 },
  emailBody: { type: String, default: "", maxlength: 200000 },
  triggeredBy: { type: String, default: "SYSTEM", maxlength: 120 },
  module: { type: String, default: "email", maxlength: 80 },
  status: { type: String, required: true, enum: ["QUEUED", "SENT", "FAILED"] },
  smtpResponse: { type: String, default: "", maxlength: 1000 },
  errorMessage: { type: String, default: "", maxlength: 1000 }
}, "EMAIL_HISTORY_RETENTION_DAYS", 365, [
  { key: { recipient: 1, createdAt: -1 }, options: { name: "email_recipient_created" } },
  { key: { status: 1, createdAt: -1 }, options: { name: "email_status_created" } },
  { key: { subject: "text", recipient: "text" } }
], "email_created_retention");

const AIChatHistorySchema = createHistorySchema({
  timestamp: { type: Date, default: Date.now, index: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  feature: { type: String, default: "", maxlength: 80 },
  userQuestion: { type: String, default: "", maxlength: 2000 },
  aiResponse: { type: String, default: "", maxlength: 5000 },
  intent: { type: String, default: "", maxlength: 120 },
  confidence: { type: Number, default: null, min: 0, max: 1 },
  responseTime: { type: Number, default: 0, min: 0 },
  matchingRestaurant: { type: String, default: "", maxlength: 200 },
  matchingMenuItem: { type: String, default: "", maxlength: 200 },
  resultCount: { type: Number, default: 0, min: 0 },
  success: { type: Boolean, default: false },
  feedback: { type: String, default: "", maxlength: 500 },
  tokensUsed: { type: Number, default: 0, min: 0 }
}, "AI_CHAT_HISTORY_RETENTION_DAYS", 180, [
  { key: { feature: 1, timestamp: -1 }, options: { name: "ai_history_feature_timestamp" } },
  { key: { success: 1, timestamp: -1 } },
  { key: { userId: 1, timestamp: -1 } }
], "ai_history_timestamp_retention");

const SecurityLogSchema = createHistorySchema({
  timestamp: { type: Date, default: Date.now, index: true },
  eventType: { type: String, required: true, maxlength: 100 },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  userRole: { type: String, default: "GUEST", maxlength: 60 },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  endpoint: { type: String, default: "", maxlength: 300 },
  ipAddress: { type: String, default: "", maxlength: 100 },
  userAgent: { type: String, default: "", maxlength: 500 },
  statusCode: { type: Number, default: 0 },
  details: { type: Schema.Types.Mixed, default: {} }
}, "SECURITY_LOG_RETENTION_DAYS", 365, [
  { key: { eventType: 1, timestamp: -1 }, options: { name: "security_event_timestamp" } },
  { key: { userId: 1, timestamp: -1 } }
], "security_created_retention");

const UserActivitySchema = createHistorySchema({
  timestamp: { type: Date, default: Date.now, index: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  userRole: { type: String, default: "GUEST", maxlength: 60 },
  userName: { type: String, default: "", maxlength: 120 },
  action: { type: String, required: true, maxlength: 120 },
  module: { type: String, default: "", maxlength: 80 },
  details: { type: Schema.Types.Mixed, default: {} },
  status: { type: String, default: "SUCCESS", maxlength: 30 },
  requestMethod: { type: String, default: "", maxlength: 10 },
  requestUrl: { type: String, default: "", maxlength: 300 },
  ipAddress: { type: String, default: "", maxlength: 100 }
}, "USER_ACTIVITY_RETENTION_DAYS", 365, [
  { key: { userId: 1, timestamp: -1 }, options: { name: "activity_user_timestamp" } },
  { key: { module: 1, timestamp: -1 } }
], "activity_created_retention");

const AiUsageLogSchema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  actorRole: { type: String, default: "GUEST" },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null, index: true },
  feature: { type: String, required: true, maxlength: 60 },
  model: { type: String, required: true, maxlength: 100 },
  inputTokens: { type: Number, default: null, min: 0 },
  outputTokens: { type: Number, default: null, min: 0 },
  estimatedCostUsd: { type: Number, default: null, min: 0 },
  durationMs: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["SUCCEEDED", "FAILED"], required: true },
  errorCode: { type: String, default: "", maxlength: 60 }
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
AiUsageLogSchema.index({ createdAt: -1 });
AiUsageLogSchema.index({ restaurantId: 1, createdAt: -1 });
AiUsageLogSchema.index({ feature: 1, status: 1, createdAt: -1 });

const AiSearchEventSchema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  actorRole: { type: String, default: "GUEST" },
  originalQuery: { type: String, default: "", maxlength: 500 },
  normalizedQuery: { type: String, default: "", maxlength: 500 },
  detectedIntent: { type: String, enum: [...SEARCH_INTENTS], default: "FOOD_SEARCH" },
  detectedIntentConfidence: { type: Number, default: 0, min: 0, max: 1 },
  entities: { type: Schema.Types.Mixed, default: {} },
  language: { type: String, enum: ["en", "ar", "hi", "ml", "ta", "ur", "fil", "ne"], default: "en" },
  deviceType: { type: String, enum: ["mobile", "tablet", "desktop", "Other"], default: "Other" },
  source: { type: String, enum: ["TEXT", "VOICE"], default: "TEXT" },
  queryKey: { type: String, default: "", maxlength: 120 },
  intentType: {
    type: String,
    enum: ["RESTAURANT_SEARCH", "MENU_ITEM_SEARCH", "CUISINE_SEARCH", "MEAL_SEARCH", "PROMOTION_SEARCH", "LOCATION_SEARCH", "FUZZY_SEARCH", "GENERAL_DISCOVERY"],
    default: "GENERAL_DISCOVERY"
  },
  intentConfidence: { type: Number, default: 0, min: 0, max: 1 },
  keywords: { type: [String], default: [] },
  cuisines: { type: [String], default: [] },
  mealTime: { type: String, default: null },
  minPrice: { type: Number, default: null },
  maxPrice: { type: Number, default: null },
  peopleCount: { type: Number, default: null },
  restaurantIds: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }],
  menuItemIds: [{ type: Schema.Types.ObjectId, ref: "MenuItem" }],
  restaurantCount: { type: Number, required: true, min: 0 },
  itemCount: { type: Number, required: true, min: 0 },
  matchingItemCount: { type: Number, default: 0, min: 0 },
  topRelevanceScore: { type: Number, default: null, min: 0, max: 100 },
  qualitySignal: { type: String, enum: ["NO_RESULTS", "WEAK_MATCH", "GOOD_MATCH"], default: "NO_RESULTS" },
  searchMode: { type: String, enum: ["RULE_BASED", "OPENAI", "SEMANTIC"], default: "OPENAI" },
  searchDurationMs: { type: Number, default: null, min: 0 },
  promotionCount: { type: Number, default: 0, min: 0 },
  clickedAt: { type: Date, default: null },
  clickedRestaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  dishClickedAt: { type: Date, default: null },
  clickedMenuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", default: null },
  convertedOrderCount: { type: Number, default: 0, min: 0 }
}, { timestamps: true, versionKey: false });
AiSearchEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });
AiSearchEventSchema.index({ restaurantIds: 1, createdAt: -1 });
AiSearchEventSchema.index({ qualitySignal: 1, createdAt: -1 });
AiSearchEventSchema.index({ detectedIntent: 1, createdAt: -1 });
AiSearchEventSchema.index({ language: 1, createdAt: -1 });

const AiSearchTrainingRecordSchema = new Schema({
  recordHash: { type: String, required: true, maxlength: 64 },
  datasetVersion: { type: String, required: true, maxlength: 30 },
  query: { type: String, required: true, maxlength: 500 },
  normalizedQuery: { type: String, required: true, maxlength: 500 },
  intent: { type: String, enum: [...SEARCH_INTENTS], required: true },
  confidence: { type: Number, required: true, min: 0, max: 1 },
  language: { type: String, enum: [...SEARCH_LANGUAGES], required: true },
  source: { type: String, enum: ["CATALOG_SYNTHETIC", "DOMAIN_SYNTHETIC", "LIVE_NO_RESULT"], required: true },
  queryStyle: { type: String, enum: ["TEXT", "VOICE"], default: "TEXT" },
  reviewStatus: { type: String, enum: ["NEEDS_REVIEW", "APPROVED", "REJECTED"], default: "NEEDS_REVIEW" },
  entities: { type: Schema.Types.Mixed, default: {} },
  catalogRefs: [{
    type: { type: String, required: true, maxlength: 30 },
    id: { type: String, default: "", maxlength: 100 },
    restaurantId: { type: String, default: "", maxlength: 100 }
  }]
}, { timestamps: true, versionKey: false });
AiSearchTrainingRecordSchema.index({ recordHash: 1 }, { unique: true, name: "ai_training_record_hash" });
AiSearchTrainingRecordSchema.index({ intent: 1, language: 1, reviewStatus: 1 });
AiSearchTrainingRecordSchema.index({ query: "text", normalizedQuery: "text" }, { name: "ai_training_query_text" });

const AiSearchDailyAnalyticsSchema = new Schema({
  dateKey: { type: String, required: true, maxlength: 10 },
  searchCount: { type: Number, required: true, min: 0 },
  noResultCount: { type: Number, required: true, min: 0 },
  resultClickCount: { type: Number, required: true, min: 0 },
  orderCount: { type: Number, required: true, min: 0 },
  averageLatencyMs: { type: Number, default: null, min: 0 },
  topSearches: { type: Schema.Types.Mixed, default: [] },
  topCuisines: { type: Schema.Types.Mixed, default: [] },
  topAreas: { type: Schema.Types.Mixed, default: [] },
  intentBreakdown: { type: Schema.Types.Mixed, default: [] }
}, { timestamps: true, versionKey: false });
AiSearchDailyAnalyticsSchema.index({ dateKey: 1 }, { unique: true, name: "ai_search_daily_date" });

const AiSearchAutocompleteSchema = new Schema({
  term: { type: String, required: true, maxlength: 120 },
  normalizedTerm: { type: String, required: true, maxlength: 120 },
  type: { type: String, enum: ["FOOD", "RESTAURANT", "AREA", "OFFER", "CUISINE", "POPULAR_SEARCH"], required: true },
  language: { type: String, enum: [...SEARCH_LANGUAGES], required: true },
  catalogId: { type: String, default: "", maxlength: 100 },
  popularity: { type: Number, default: 0, min: 0 },
  active: { type: Boolean, default: true },
  lastUsedAt: { type: Date, default: null }
}, { timestamps: true, versionKey: false });
AiSearchAutocompleteSchema.index(
  { language: 1, type: 1, normalizedTerm: 1 },
  { unique: true, name: "ai_search_autocomplete_entity" }
);
AiSearchAutocompleteSchema.index(
  { normalizedTerm: 1, language: 1, active: 1, popularity: -1 },
  { name: "ai_search_autocomplete_prefix" }
);

const AiSearchRecommendationProfileSchema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  preferredLanguage: { type: String, enum: [...SEARCH_LANGUAGES], default: "en" },
  preferredBudget: { type: Number, default: null, min: 0 },
  preferredLocation: { type: String, default: "", maxlength: 120 },
  preferredTime: { type: String, enum: ["", "morning", "afternoon", "evening", "late-night"], default: "" },
  orderMenuItemIds: [{ type: Schema.Types.ObjectId, ref: "MenuItem" }],
  orderRestaurantIds: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }],
  favoriteRestaurantIds: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }],
  recentSearchTerms: { type: [String], default: [] },
  recommendations: { type: Schema.Types.Mixed, default: [] }
}, { timestamps: true, versionKey: false });
AiSearchRecommendationProfileSchema.index({ actorId: 1 }, { unique: true, name: "ai_search_recommendation_actor" });

const AiSearchJobRunSchema = new Schema({
  jobKey: { type: String, required: true, maxlength: 120 },
  jobName: { type: String, required: true, maxlength: 100 },
  status: { type: String, enum: ["RUNNING", "SUCCEEDED", "FAILED"], required: true },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
  metrics: { type: Schema.Types.Mixed, default: {} },
  error: { type: String, default: "", maxlength: 1000 }
}, { timestamps: false, versionKey: false });
AiSearchJobRunSchema.index({ jobKey: 1 }, { unique: true, name: "ai_search_job_key" });
AiSearchJobRunSchema.index({ status: 1, startedAt: -1 });

const AiFoodSearchEmbeddingSchema = new Schema({
  catalogType: {
    type: String,
    enum: ["MENU_ITEM", "RESTAURANT", "PROMOTION", "CATEGORY", "BLOG", "MARKETPLACE_LISTING"],
    required: true
  },
  catalogId: { type: String, required: true, maxlength: 100 },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  content: { type: String, required: true, maxlength: 8000 },
  contentHash: { type: String, required: true, maxlength: 64 },
  model: { type: String, required: true, maxlength: 100 },
  dimensions: { type: Number, required: true, min: 1 },
  embedding: { type: [Number], required: true },
  active: { type: Boolean, default: true },
  approved: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });
AiFoodSearchEmbeddingSchema.index(
  { catalogType: 1, catalogId: 1 },
  { unique: true, name: "ai_food_embedding_catalog_entity" }
);
AiFoodSearchEmbeddingSchema.index(
  { catalogType: 1, restaurantId: 1, active: 1, approved: 1 },
  { name: "ai_food_embedding_catalog_filter" }
);

const AiSearchContentSchema = new Schema({
  sourceKey: { type: String, required: true, maxlength: 120 },
  catalogType: { type: String, enum: ["BLOG", "MARKETPLACE_LISTING"], required: true },
  title: { type: String, required: true, maxlength: 240 },
  description: { type: String, default: "", maxlength: 1000 },
  content: { type: String, default: "", maxlength: 8000 },
  category: { type: String, default: "", maxlength: 120 },
  location: { type: String, default: "", maxlength: 120 },
  sourceUrl: { type: String, default: "", maxlength: 500 },
  active: { type: Boolean, default: true }
}, { timestamps: true, versionKey: false });
AiSearchContentSchema.index({ sourceKey: 1 }, { unique: true, name: "ai_search_content_source" });
AiSearchContentSchema.index({ catalogType: 1, active: 1, updatedAt: -1 });

const AiConversationSnapshotSchema = new Schema({
  currentIntent: { type: String, default: "" },
  filters: { type: Schema.Types.Mixed, default: {} },
  lastResults: { type: Schema.Types.Mixed, default: {} },
  excludedRestaurantIds: { type: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }], default: [] }
}, { _id: false });

const AiConversationResultSchema = new Schema({
  menuItemId: { type: String, default: "" },
  dishName: { type: String, default: "" },
  restaurantId: { type: String, default: "" },
  restaurantName: { type: String, default: "" },
  cuisine: { type: [String], default: [] },
  category: { type: String, default: "" },
  price: { type: Number, default: null, min: 0 },
  currency: { type: String, default: "QAR" },
  location: { type: String, default: "" }
}, { _id: false });

const AiConversationSchema = new Schema({
  conversationId: { type: String, required: true, minlength: 64, maxlength: 64 },
  customerId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  latestNormalizedQuery: { type: String, default: "", maxlength: 500 },
  openAiResponseId: { type: String, default: "", maxlength: 200 },
  context: {
    currentIntent: { type: String, default: "" },
    previousIntent: { type: String, default: "" },
    filters: {
      keywords: { type: [String], default: [] },
      cuisines: { type: [String], default: [] },
      minPrice: { type: Number, default: null },
      maxPrice: { type: Number, default: null },
      dietaryTerms: { type: [String], default: [] },
      mealTime: { type: String, default: null },
      locationQuery: { type: String, default: "" }
    },
    lastResults: {
      type: { type: String, enum: ["RESTAURANT", "MENU_ITEM", "PROMOTION", ""], default: "" },
      restaurantIds: { type: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }], default: [] },
      menuItemIds: { type: [{ type: Schema.Types.ObjectId, ref: "MenuItem" }], default: [] },
      promotionIds: { type: [{ type: Schema.Types.ObjectId, ref: "Promotion" }], default: [] },
      results: { type: [AiConversationResultSchema], default: [] }
    },
    excludedRestaurantIds: { type: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }], default: [] },
    excludedMenuItemIds: { type: [{ type: Schema.Types.ObjectId, ref: "MenuItem" }], default: [] },
    contextHistory: { type: [AiConversationSnapshotSchema], default: [] },
    selectedRestaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
    selectedMenuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", default: null },
    pendingLocationSearch: { type: Schema.Types.Mixed, default: null }
  },
  expiresAt: { type: Date, required: true }
}, { timestamps: true, versionKey: false });
AiConversationSchema.index({ conversationId: 1 }, { unique: true, name: "ai_conversation_id" });
AiConversationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "ai_conversation_expiry" });
const MessageLogSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", default: null },
  eventKey: { type: String, default: undefined, maxlength: 160 },
  recipient: { type: String, required: true },
  recipientType: { type: String, enum: ["CUSTOMER", "RESTAURANT", "ADMIN", ""], default: "" },
  recipientReference: { type: String, default: "", maxlength: 100 },
  direction: { type: String, default: "OUTBOUND" },
  channel: { type: String, enum: ["WHATSAPP"], default: "WHATSAPP" },
  provider: { type: String, enum: ["META", "TWILIO", "UNKNOWN"], default: "UNKNOWN" },
  template: { type: String, required: true },
  templateLanguage: { type: String, default: "en_US", maxlength: 20 },
  status: { type: String, enum: ["NOT_CONFIGURED", "QUEUED", "PROCESSING", "SENT", "DELIVERED", "READ", "FAILED"], default: "NOT_CONFIGURED" },
  providerMessageId: { type: String, default: "", index: true },
  attemptCount: { type: Number, default: 0, min: 0 },
  lastAttemptAt: { type: Date, default: null },
  nextAttemptAt: { type: Date, default: null },
  lockUntil: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  readAt: { type: Date, default: null },
  failedAt: { type: Date, default: null },
  failureCategory: { type: String, default: "", maxlength: 60 },
  webhookEventIds: { type: [String], default: [] },
  error: { type: String, default: "WhatsApp provider is not configured; demo mode only." }
}, { timestamps: true });
MessageLogSchema.index({ eventKey: 1 }, { unique: true, sparse: true, name: "whatsapp_message_event_key" });
MessageLogSchema.index({ status: 1, nextAttemptAt: 1, createdAt: 1 });
MessageLogSchema.index({ recipientType: 1, createdAt: -1 });

const EmailNotificationSchema = new Schema({
  eventKey: { type: String, required: true, unique: true },
  eventType: { type: String, required: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null, index: true },
  recipient: { type: String, required: true },
  subject: { type: String, required: true },
  text: { type: String, required: true },
  html: { type: String, required: true },
  status: { type: String, enum: ["QUEUED", "SENDING", "SENT", "FAILED"], default: "QUEUED", index: true },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now, index: true },
  lockUntil: { type: Date, default: null },
  sentAt: { type: Date, default: null },
  providerMessageId: { type: String, default: "" },
  lastError: { type: String, default: "" }
}, { timestamps: true });

EmailNotificationSchema.index({ status: 1, nextAttemptAt: 1, createdAt: 1 });

const PhoneAuthChallengeSchema = new Schema({
  phone: { type: String, required: true, index: true },
  purpose: {
    type: String,
    enum: [
      "RESTAURANT_LOGIN_ID_RECOVERY",
      "RESTAURANT_PASSWORD_RECOVERY",
      "CUSTOMER_WHATSAPP_LOGIN",
      "CUSTOMER_WHATSAPP_REGISTRATION"
    ],
    required: true
  },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
  verifiedAt: { type: Date, default: null },
  recoveryTokenHash: { type: String, default: "", select: false },
  otpHash: { type: String, default: "", select: false },
  lastSentAt: { type: Date, default: null },
  resendAt: { type: Date, default: null },
  maxAttempts: { type: Number, default: 5, min: 1, max: 10 },
  providerMessageId: { type: String, default: "", maxlength: 120 },
  deliveryMode: { type: String, enum: ["WHATSAPP", "DEVELOPMENT", "SUPPRESSED"], default: "WHATSAPP" },
  requestIpHash: { type: String, default: "", maxlength: 64 },
  deleteAt: { type: Date, required: true }
}, { timestamps: true });
PhoneAuthChallengeSchema.index({ phone: 1, purpose: 1, createdAt: -1 });
PhoneAuthChallengeSchema.index({ deleteAt: 1 }, { expireAfterSeconds: 0 });

const RestaurantRegistrationSchema = new Schema({
  registrationId: { type: String, required: true, unique: true },
  requestId: { type: String, required: true, unique: true },
  details: { type: Schema.Types.Mixed, required: true },
  termsVersion: { type: String, required: true },
  termsAcceptedAt: { type: Date, required: true },
  status: {
    type: String,
    enum: ["PENDING_VERIFICATION", "UNDER_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"],
    default: "PENDING_VERIFICATION",
    index: true
  },
  accessTokenHash: { type: String, required: true, select: false },
  activationTokenHash: { type: String, default: "", select: false },
  activationExpiresAt: { type: Date, default: null },
  activatedAt: { type: Date, default: null },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null },
  adminReviewerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
  reviewReason: { type: String, default: "" },
  correctionAllowed: { type: Boolean, default: false }
}, { timestamps: true });
RestaurantRegistrationSchema.index({ status: 1, createdAt: -1 });

const PlatformSettingSchema = new Schema({
  key: { type: String, required: true, unique: true },
  value: { type: String, default: "" },
  updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null }
}, { timestamps: true });

const MarketplaceLeadSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  phone: { type: String, default: "", trim: true, maxlength: 30 },
  leadType: { type: String, enum: ["Restaurant", "Customer", "Other business"], required: true },
  businessType: { type: String, default: "", trim: true, maxlength: 80 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ["NEW", "CONTACTED", "CLOSED"], default: "NEW" }
}, { timestamps: true });
MarketplaceLeadSchema.index({ status: 1, createdAt: -1 });

const PrivacyRequestSchema = new Schema({
  requestId: { type: String, required: true, unique: true, maxlength: 40 },
  requestType: {
    type: String,
    enum: ["ACCESS", "CORRECT", "DELETE", "OTHER"],
    required: true
  },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  phone: { type: String, default: "", trim: true, maxlength: 30 },
  accountPhone: { type: String, default: "", trim: true, maxlength: 30 },
  details: { type: String, required: true, trim: true, maxlength: 2000 },
  verificationAcknowledged: { type: Boolean, required: true },
  status: {
    type: String,
    enum: ["NEW", "VERIFICATION_REQUIRED", "CONTACTED", "CLOSED"],
    default: "NEW"
  }
}, { timestamps: true });
PrivacyRequestSchema.index({ status: 1, createdAt: -1 });

const AnalyticsEventSchema = new Schema({
  eventType: { type: String, required: true, maxlength: 80, index: true },
  userId: { type: String, default: null, maxlength: 64 },
  sessionId: { type: String, required: true, maxlength: 36, index: true },
  timestamp: { type: Date, default: Date.now },
  deviceType: { type: String, default: "desktop", maxlength: 20 },
  browser: { type: String, default: "Other", maxlength: 30 },
  os: { type: String, default: "Other", maxlength: 30 },
  page: { type: String, default: "/", maxlength: 200 },
  metadata: { type: Schema.Types.Mixed, default: {} }
}, { versionKey: false });
AnalyticsEventSchema.index({ timestamp: -1, eventType: 1 });
AnalyticsEventSchema.index({ timestamp: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

const AdminNoteSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, default: "", trim: true, maxlength: 12000 },
  category: { type: String, required: true, trim: true, maxlength: 80 },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  isPinned: { type: Boolean, default: false },
  tags: { type: [{ type: String, trim: true, maxlength: 40 }], default: [] }
}, { timestamps: true });
AdminNoteSchema.index({ isPinned: -1, updatedAt: -1 });
AdminNoteSchema.index({ title: "text", description: "text", category: "text", tags: "text" });

const PolicySchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, default: "", trim: true, maxlength: 1000 },
  content: { type: String, required: true, maxlength: 100000 },
  category: {
    type: String,
    enum: [
      "Restaurant Agreement", "Terms & Conditions", "Commission Policy", "Delivery Policy",
      "Food Safety Policy", "Advertising Policy", "Platform Rules", "Refund Policy",
      "Operational Guidelines"
    ],
    required: true
  },
  version: { type: String, required: true, default: "1.0", maxlength: 20 },
  versionGroupId: { type: Schema.Types.ObjectId, default: null, index: true },
  supersedesPolicyId: { type: Schema.Types.ObjectId, ref: "Policy", default: null },
  targetScope: { type: String, enum: ["GLOBAL", "SELECTED"], default: "GLOBAL", index: true },
  targetRestaurantIds: { type: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }], default: [] },
  applyToFutureRestaurants: { type: Boolean, default: false },
  status: { type: String, enum: ["Draft", "Published", "Archived"], default: "Draft", index: true },
  publishedAt: { type: Date, default: null },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  effectiveDate: { type: Date, default: null },
  expiresAt: { type: Date, default: null },
  mandatory: { type: Boolean, default: false },
  requiresAcceptance: { type: Boolean, default: false }
}, { timestamps: true });
PolicySchema.index({ status: 1, category: 1, updatedAt: -1 });
PolicySchema.index({ status: 1, targetScope: 1, targetRestaurantIds: 1, publishedAt: -1 });
PolicySchema.index({ title: "text", description: "text", content: "text" });

const PolicyAcceptanceSchema = new Schema({
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
  policyId: { type: Schema.Types.ObjectId, ref: "Policy", required: true, index: true },
  policyVersion: { type: String, required: true, maxlength: 20 },
  action: { type: String, enum: ["ACCEPTED", "REJECTED", "ACKNOWLEDGED"], required: true },
  acceptedAt: { type: Date, default: Date.now },
  acceptedBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });
PolicyAcceptanceSchema.index({ restaurantId: 1, policyId: 1, policyVersion: 1, createdAt: -1 });

const PolicyViewSchema = new Schema({
  policyId: { type: Schema.Types.ObjectId, ref: "Policy", required: true, index: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });
PolicyViewSchema.index({ policyId: 1, createdAt: -1 });

const SupportTicketSchema = new Schema({
  ticketNumber: { type: String, required: true, unique: true, index: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
  restaurantName: { type: String, required: true, maxlength: 160 },
  subject: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, required: true, trim: true, maxlength: 12000 },
  priority: { type: String, enum: ["Low", "Medium", "High", "Critical"], default: "Medium", index: true },
  category: {
    type: String,
    enum: [
      "Technical Issue", "Order Problem", "Payment Issue", "Account Issue", "Menu Issue",
      "Agreement Question", "Commission Issue", "General Inquiry", "Feature Request", "Complaint"
    ],
    required: true,
    index: true
  },
  status: {
    type: String,
    enum: ["Open", "In Progress", "Waiting Response", "Resolved", "Closed"],
    default: "Open",
    index: true
  },
  assignedAdminId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
  resolvedAt: { type: Date, default: null },
  closedAt: { type: Date, default: null }
}, { timestamps: true });
SupportTicketSchema.index({ restaurantId: 1, updatedAt: -1 });
SupportTicketSchema.index({ status: 1, priority: 1, updatedAt: -1 });
SupportTicketSchema.index({ ticketNumber: "text", restaurantName: "text", subject: "text", description: "text" });

const SupportMessageSchema = new Schema({
  ticketId: { type: Schema.Types.ObjectId, ref: "SupportTicket", required: true, index: true },
  authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  authorRole: { type: String, required: true },
  authorName: { type: String, required: true, maxlength: 100 },
  content: { type: String, required: true, trim: true, maxlength: 12000 },
  isInternal: { type: Boolean, default: false }
}, { timestamps: true });
SupportMessageSchema.index({ ticketId: 1, createdAt: 1 });

const SupportAttachmentSchema = new Schema({
  ticketId: { type: Schema.Types.ObjectId, ref: "SupportTicket", required: true, index: true },
  messageId: { type: Schema.Types.ObjectId, ref: "SupportMessage", required: true, index: true },
  restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
  filename: { type: String, required: true, maxlength: 180 },
  mimeType: { type: String, required: true, maxlength: 100 },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  data: { type: Buffer, required: true, select: false }
}, { timestamps: true });

const PortalNotificationSchema = new Schema({
  eventKey: { type: String, required: true, unique: true },
  recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  recipientRole: { type: String, enum: ["ADMIN", "SUPER_ADMIN", "RESTAURANT"], required: true },
  title: { type: String, required: true, maxlength: 160 },
  message: { type: String, required: true, maxlength: 500 },
  resourceType: { type: String, enum: ["POLICY", "TICKET"], required: true },
  resourceId: { type: Schema.Types.ObjectId, required: true },
  isRead: { type: Boolean, default: false },
  readAt: { type: Date, default: null }
}, { timestamps: true });
PortalNotificationSchema.index({ recipientId:  1, isRead: 1, createdAt: -1 });

module.exports = {
  CustomerAddress: mongoose.model("CustomerAddress", CustomerAddressSchema),
  User: mongoose.model("User", UserSchema),
  Restaurant: mongoose.model("Restaurant", RestaurantSchema),
  MenuItem: mongoose.model("MenuItem", MenuItemSchema),
  CustomerCart: mongoose.model("CustomerCart", CustomerCartSchema),
  Order: mongoose.model("Order", OrderSchema),
  ScheduledOrderCapacity: mongoose.model("ScheduledOrderCapacity", ScheduledOrderCapacitySchema),
  Notification: mongoose.model("Notification", NotificationSchema),
  BillingTransaction: mongoose.model("BillingTransaction", BillingTransactionSchema),
  Promotion: mongoose.model("Promotion", PromotionSchema),
  PromotionEvent: mongoose.model("PromotionEvent", PromotionEventSchema),
  Advertisement: mongoose.model("Advertisement", AdvertisementSchema),
  Banner: mongoose.model("Banner", BannerSchema),
  AdvertisementEvent: mongoose.model("AdvertisementEvent", AdvertisementEventSchema),
  Rating: mongoose.model("Rating", RatingSchema),
  Feedback: mongoose.model("Feedback", FeedbackSchema),
  AuditLog: mongoose.model("AuditLog", AuditSchema),
  ErrorLog: mongoose.model("ErrorLog", ErrorLogSchema, "ErrorLogs"),
  EmailHistory: mongoose.model("EmailHistory", EmailHistorySchema, "EmailHistory"),
  AIChatHistory: mongoose.model("AIChatHistory", AIChatHistorySchema, "AIChatHistory"),
  SecurityLog: mongoose.model("SecurityLog", SecurityLogSchema, "SecurityLogs"),
  UserActivity: mongoose.model("UserActivity", UserActivitySchema, "UserActivityHistory"),
  AiUsageLog: mongoose.model("AiUsageLog", AiUsageLogSchema),
  AiSearchEvent: mongoose.model("AiSearchEvent", AiSearchEventSchema),
  AiSearchTrainingRecord: mongoose.model("AiSearchTrainingRecord", AiSearchTrainingRecordSchema),
  AiSearchDailyAnalytics: mongoose.model("AiSearchDailyAnalytics", AiSearchDailyAnalyticsSchema),
  AiSearchAutocomplete: mongoose.model("AiSearchAutocomplete", AiSearchAutocompleteSchema),
  AiSearchRecommendationProfile: mongoose.model("AiSearchRecommendationProfile", AiSearchRecommendationProfileSchema),
  AiSearchJobRun: mongoose.model("AiSearchJobRun", AiSearchJobRunSchema),
  AiFoodSearchEmbedding: mongoose.model("AiFoodSearchEmbedding", AiFoodSearchEmbeddingSchema),
  AiSearchContent: mongoose.model("AiSearchContent", AiSearchContentSchema),
  AiConversation: mongoose.model("AiConversation", AiConversationSchema),
  MessageLog: mongoose.model("MessageLog", MessageLogSchema),
  EmailNotification: mongoose.model("EmailNotification", EmailNotificationSchema),
  PhoneAuthChallenge: mongoose.model("PhoneAuthChallenge", PhoneAuthChallengeSchema),
  RestaurantRegistration: mongoose.model("RestaurantRegistration", RestaurantRegistrationSchema),
  PlatformSetting: mongoose.model("PlatformSetting", PlatformSettingSchema),
  MarketplaceLead: mongoose.model("MarketplaceLead", MarketplaceLeadSchema),
  PrivacyRequest: mongoose.model("PrivacyRequest", PrivacyRequestSchema),
  AnalyticsEvent: mongoose.model("AnalyticsEvent", AnalyticsEventSchema),
  AdminNote: mongoose.model("AdminNote", AdminNoteSchema),
  Policy: mongoose.model("Policy", PolicySchema),
  PolicyAcceptance: mongoose.model("PolicyAcceptance", PolicyAcceptanceSchema),
  PolicyView: mongoose.model("PolicyView", PolicyViewSchema),
  SupportTicket: mongoose.model("SupportTicket", SupportTicketSchema),
  SupportMessage: mongoose.model("SupportMessage", SupportMessageSchema),
  SupportAttachment: mongoose.model("SupportAttachment", SupportAttachmentSchema),
  PortalNotification: mongoose.model("PortalNotification", PortalNotificationSchema)
};
