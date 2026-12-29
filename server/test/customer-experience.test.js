const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeFoodPreferences,
  serializeCustomerProfile,
  isPreviousOrderQuery,
  findPreviousOrder,
  buildReorderPreview
} = require("../src/customer-experience");
const { User } = require("../src/models");

test("customer profile serialization exposes only approved profile fields", () => {
  const profile = serializeCustomerProfile({
    _id: "customer-a",
    name: "Customer A",
    email: "customer@example.test",
    phone: "+97455551212",
    preferredLanguage: "ar",
    notificationPreferences: {
      whatsappOrderUpdates: true,
      whatsappPromotions: false
    },
    primaryAddressId: "address-a",
    foodPreferences: ["HEALTHY"],
    favoriteRestaurantIds: ["restaurant-a"],
    favoriteMenuItemIds: ["item-a"],
    passwordHash: "never-expose-this"
  }, [{ id: "address-a", isPrimary: true }], [{ reference: "KAB-1" }]);

  assert.equal(profile.id, "customer-a");
  assert.equal(profile.email, "customer@example.test");
  assert.equal(profile.preferredLanguage, "ar");
  assert.deepEqual(profile.foodPreferences, ["HEALTHY"]);
  assert.deepEqual(profile.recentOrders, [{ reference: "KAB-1" }]);
  assert.equal(Object.hasOwn(profile, "passwordHash"), false);
});

test("food preferences are explicit, unique, and validated", () => {
  assert.deepEqual(normalizeFoodPreferences(["HEALTHY", "SPICY", "HEALTHY"]), ["HEALTHY", "SPICY"]);
  assert.equal(normalizeFoodPreferences(["HEALTHY", "UNKNOWN"]), null);
  assert.equal(normalizeFoodPreferences("HEALTHY"), null);
});

test("AI previous-order references resolve only authenticated order history", () => {
  const orders = [
    {
      _id: "order-biryani",
      restaurantName: "Indian Kitchen",
      createdAt: "2026-12-20T10:00:00Z",
      items: [{ name: "Chicken Biryani" }]
    },
    {
      _id: "order-burger",
      restaurantName: "Burger House",
      createdAt: "2026-12-21T10:00:00Z",
      items: [{ name: "Cheese Burger" }]
    }
  ];
  assert.equal(isPreviousOrderQuery("Show me my previous biryani order"), true);
  assert.equal(findPreviousOrder(orders, "Show me my previous biryani order").order._id, "order-biryani");
  assert.equal(findPreviousOrder(orders, "same as last time").order._id, "order-burger");
  assert.equal(findPreviousOrder([], "same as last time").order, null);
});

test("customer schema adds preferences and Qatar address fields without replacing existing address records", () => {
  const addressSchema = User.schema.path("addresses").schema;
  assert.ok(addressSchema.path("streetName"));
  assert.ok(addressSchema.path("city"));
  assert.ok(addressSchema.path("country"));
  assert.ok(addressSchema.path("recipientName"));
  assert.ok(addressSchema.path("landmark"));
  assert.ok(addressSchema.path("deliveryInstructions"));
  assert.ok(User.schema.path("favoriteRestaurantIds"));
  assert.ok(User.schema.path("favoriteMenuItemIds"));
  assert.ok(User.schema.path("foodPreferences"));
});

test("reorder preview uses current menu prices and identifies unavailable dishes", () => {
  const order = {
    _id: "order-a",
    restaurantId: "restaurant-a",
    promotionCode: "SAVE10",
    latitude: 25.2854,
    longitude: 51.531,
    subtotal: 25,
    items: [
      { menuItemId: "item-a", name: "Chicken Biryani", unitPrice: 10, quantity: 2, lineTotal: 20 },
      { menuItemId: "item-b", name: "Old Dessert", unitPrice: 5, quantity: 1, lineTotal: 5 }
    ]
  };
  const restaurant = {
    _id: "restaurant-a",
    name: "Test Restaurant",
    status: "APPROVED",
    availability: "OPEN",
    latitude: 25.2854,
    longitude: 51.531,
    serviceRadiusKm: 10
  };
  const menuItems = [{
    _id: "item-a",
    name: "Chicken Biryani",
    category: "Biryani",
    price: 12,
    discountPrice: null,
    active: true,
    availability: "AVAILABLE",
    approvalStatus: "APPROVED"
  }];
  const preview = buildReorderPreview(order, restaurant, menuItems, {
    currentPromotion: {
      code: "SAVE10",
      promotionType: "DISCOUNT",
      discountType: "PERCENT",
      discountValue: 10
    }
  });

  assert.equal(preview.canPrepareCart, true);
  assert.equal(preview.deliveryEligible, true);
  assert.equal(preview.priceChanged, true);
  assert.equal(preview.currentSubtotal, 24);
  assert.deepEqual(preview.items.map((item) => item.name), ["Chicken Biryani"]);
  assert.deepEqual(preview.unavailableItems.map((item) => item.name), ["Old Dessert"]);
  assert.equal(preview.promotion.code, "SAVE10");
});

test("reorder preview rejects delivery outside the current restaurant radius", () => {
  const preview = buildReorderPreview({
    restaurantId: "restaurant-a",
    latitude: 25.2854,
    longitude: 51.531,
    subtotal: 10,
    items: [{ menuItemId: "item-a", name: "Dish", unitPrice: 10, quantity: 1, lineTotal: 10 }]
  }, {
    _id: "restaurant-a",
    name: "Test Restaurant",
    status: "APPROVED",
    availability: "OPEN",
    latitude: 25.2854,
    longitude: 51.531,
    serviceRadiusKm: 1
  }, [{
    _id: "item-a",
    name: "Dish",
    price: 10,
    active: true,
    availability: "AVAILABLE",
    approvalStatus: "APPROVED"
  }], {
    deliveryLatitude: 25.4,
    deliveryLongitude: 51.6
  });

  assert.equal(preview.deliveryEligible, false);
  assert.equal(preview.canPrepareCart, true);
});
