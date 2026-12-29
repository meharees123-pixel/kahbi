const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeSchedulingSettings,
  validateScheduleSlot,
  validateScheduleDelivery,
  validateScheduledMenu,
  capacityKey,
  scheduleWorkerLease
} = require("../src/scheduled-order");
const { Order, Restaurant, ScheduledOrderCapacity } = require("../src/models");

test("scheduled settings normalize Qatar-time configuration safely", () => {
  const settings = normalizeSchedulingSettings({
    enabled: true,
    maxAdvanceDays: 45,
    minLeadMinutes: 90,
    availableDays: [1, 1, 7],
    windows: [{ start: "12:00", end: "15:00" }],
    maxCapacity: 10,
    cutoffMinutes: 30,
    acceptancePreference: "AUTO"
  });
  assert.equal(settings.enabled, true);
  assert.deepEqual(settings.availableDays, [1]);
  assert.deepEqual(settings.windows, [{ start: "12:00", end: "15:00" }]);
  assert.equal(settings.maxCapacity, 10);
  assert.equal(settings.acceptancePreference, "AUTO");
});

test("schedule slot validation uses Qatar day, lead time, windows, and blackout periods", () => {
  const restaurant = {
    scheduling: {
      enabled: true,
      maxAdvanceDays: 30,
      minLeadMinutes: 60,
      availableDays: [1],
      windows: [{ start: "12:00", end: "14:00" }],
      maxCapacity: 20,
      cutoffMinutes: 30,
      blackouts: []
    }
  };
  const now = new Date("2026-12-28T08:00:00Z");
  const valid = validateScheduleSlot(restaurant, "2026-12-28T10:00:00Z", now);
  assert.equal(valid.valid, true);
  assert.equal(valid.qatar.time, "13:00");
  assert.equal(validateScheduleSlot(restaurant, "2026-12-28T08:30:00Z", now).valid, false);

  const blocked = {
    ...restaurant,
    scheduling: {
      ...restaurant.scheduling,
      blackouts: [{ startAt: "2026-12-28T09:30:00Z", endAt: "2026-12-28T10:30:00Z" }]
    }
  };
  assert.equal(validateScheduleSlot(blocked, "2026-12-28T10:00:00Z", now).valid, false);
});

test("scheduled delivery and menu checks enforce current service radius and future availability", () => {
  const restaurant = {
    latitude: 25.2854,
    longitude: 51.531,
    serviceRadiusKm: 10
  };
  assert.equal(validateScheduleDelivery(restaurant, 25.2854, 51.531).valid, true);
  assert.equal(validateScheduleDelivery(restaurant, 25.4, 51.6).valid, false);

  const scheduledAt = new Date("2026-12-28T10:00:00Z");
  const quantities = new Map([["item-a", 2]]);
  const menuItems = [{
    _id: "item-a",
    active: true,
    availability: "AVAILABLE",
    approvalStatus: "APPROVED",
    availabilityWindows: [{ start: "12:00", end: "14:00" }]
  }];
  assert.equal(validateScheduledMenu(menuItems, quantities, scheduledAt).valid, true);
  assert.equal(validateScheduledMenu([], quantities, scheduledAt).valid, false);
});

test("schedule capacity keys are deterministic for a Qatar date and time", () => {
  assert.equal(
    capacityKey("restaurant-a", "2026-12-28T10:00:00Z"),
    "restaurant-a:2026-12-28:13:00"
  );
});

test("scheduled worker lease IDs and expiry are bounded and opaque", () => {
  const now = new Date("2026-12-28T10:00:00Z");
  const first = scheduleWorkerLease(now);
  const second = scheduleWorkerLease(now);
  assert.match(first.leaseId, /^[a-f0-9]{32}$/);
  assert.notEqual(first.leaseId, second.leaseId);
  assert.equal(first.leaseUntil.getTime(), now.getTime() + 2 * 60 * 1000);
});

test("scheduled order schema and capacity collection are additive", () => {
  assert.ok(Order.schema.path("isScheduled"));
  assert.ok(Order.schema.path("scheduledDeliveryAt"));
  assert.ok(Order.schema.path("schedulingStatus"));
  assert.ok(Order.schema.path("scheduleWorkerLeaseUntil"));
  assert.ok(Restaurant.schema.path("scheduling"));
  assert.ok(ScheduledOrderCapacity.schema.path("capacityKey"));
  assert.ok(ScheduledOrderCapacity.schema.path("reservedUnits"));
});
