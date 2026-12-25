const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validatePromotionInput,
  isPromotionActive,
  calculatePromotionDiscount,
  qatarScheduleNow
} = require("../src/promotion-engine");

test("promotion input validates and normalizes campaign configuration", () => {
  const promotion = validatePromotionInput({
    code: " weekend_deal ",
    title: "Weekend burger offer",
    promotionType: "WEEKEND",
    discountType: "PERCENTAGE",
    discountValue: 25,
    minimumOrder: 30,
    activeDays: [4, 5, 5],
    featured: true
  });
  assert.equal(promotion.code, "WEEKEND_DEAL");
  assert.equal(promotion.discountType, "PERCENTAGE");
  assert.deepEqual(promotion.activeDays, [4, 5]);
  assert.equal(promotion.featured, true);
});

test("promotion engine calculates fixed and percentage discounts with limits", () => {
  const percentage = validatePromotionInput({ code: "SAVE20", title: "Save 20", discountType: "PERCENTAGE", discountValue: 20, maximumDiscount: 12 });
  const fixed = validatePromotionInput({ code: "FIXED10", title: "Fixed 10", discountType: "FIXED_AMOUNT", discountValue: 10 });
  const percentageResult = calculatePromotionDiscount({ ...percentage, active: true, status: "APPROVED", startsAt: new Date(0), endsAt: null }, { subtotal: 100, menuItems: [], quantities: new Map() });
  const fixedResult = calculatePromotionDiscount({ ...fixed, active: true, status: "APPROVED", startsAt: new Date(0), endsAt: null }, { subtotal: 8, menuItems: [], quantities: new Map() });
  assert.equal(percentageResult.discount, 12);
  assert.equal(fixedResult.discount, 8);
});

test("promotion activity supports Qatar active days and time windows", () => {
  const now = new Date("2026-12-12T18:30:00.000Z"); // Saturday in Doha
  assert.equal(qatarScheduleNow(now).day, 6);
  const promotion = {
    active: true,
    status: "APPROVED",
    startsAt: new Date("2026-12-01T00:00:00.000Z"),
    endsAt: null,
    activeDays: [6],
    startTime: "22:00",
    endTime: "23:00"
  };
  assert.equal(isPromotionActive(promotion, now), false);
});

test("buy-one-get-one discounts only free units and respects item scope", () => {
  const promotion = {
    active: true,
    status: "APPROVED",
    startsAt: new Date(0),
    endsAt: null,
    minimumOrder: 0,
    discountType: "BUY_X_GET_Y",
    buyQuantity: 1,
    getQuantity: 1,
    applicableItems: ["burger"]
  };
  const result = calculatePromotionDiscount(promotion, {
    subtotal: 72,
    menuItems: [{ _id: "burger", name: "Burger", price: 24, category: "Burgers" }],
    quantities: new Map([["burger", 3]])
  });
  assert.equal(result.valid, true);
  assert.equal(result.discount, 24);
});

test("category scope limits percentage discounts to eligible items", () => {
  const promotion = {
    active: true,
    status: "APPROVED",
    startsAt: new Date(0),
    endsAt: null,
    minimumOrder: 0,
    discountType: "PERCENTAGE",
    discountValue: 50,
    maximumDiscount: 100,
    applicableCategories: ["Burgers"]
  };
  const result = calculatePromotionDiscount(promotion, {
    subtotal: 54,
    menuItems: [
      { _id: "burger", name: "Burger", price: 24, category: "Burgers" },
      { _id: "drink", name: "Drink", price: 6, category: "Drinks" }
    ],
    quantities: new Map([["burger", 2], ["drink", 1]])
  });
  assert.equal(result.discount, 24);
});

test("percentage promotions honor a zero maximum discount", () => {
  const promotion = {
    active: true,
    status: "APPROVED",
    startsAt: new Date(0),
    endsAt: null,
    minimumOrder: 0,
    discountType: "PERCENTAGE",
    discountValue: 50,
    maximumDiscount: 0
  };
  const result = calculatePromotionDiscount(promotion, { subtotal: 100, menuItems: [], quantities: new Map() });
  assert.equal(result.valid, true);
  assert.equal(result.discount, 0);
});

test("combo promotions are rejected when they do not reduce the total", () => {
  const promotion = {
    active: true,
    status: "APPROVED",
    startsAt: new Date(0),
    endsAt: null,
    minimumOrder: 0,
    discountType: "COMBO",
    promotionalPrice: 60
  };
  const result = calculatePromotionDiscount(promotion, { subtotal: 50, menuItems: [], quantities: new Map() });
  assert.equal(result.valid, false);
  assert.equal(result.discount, 0);
});
