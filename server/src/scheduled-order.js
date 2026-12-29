const crypto = require("crypto");
const { isValidCoordinate, isValidServiceRadius, isWithinServiceArea } = require("./rules");
const { isMenuItemWithinAvailability } = require("./bulk-menu");
const { ScheduledOrderCapacity } = require("./models");

const SCHEDULE_STATUSES = [
  "NONE",
  "REQUESTED",
  "CONFIRMED",
  "REJECTED",
  "CANCELLED",
  "AT_RISK",
  "READY_FOR_PREPARATION"
];

function qatarParts(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Qatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    dateKey: `${values.year}-${values.month}-${values.day}`,
    day: new Date(`${values.year}-${values.month}-${values.day}T12:00:00Z`).getUTCDay(),
    time: `${values.hour}:${values.minute}`
  };
}

function normalizeSchedulingSettings(raw = {}) {
  raw = raw && typeof raw === "object" ? raw : {};
  const enabled = raw.enabled === true;
  const availableDays = Array.isArray(raw.availableDays)
    ? [...new Set(raw.availableDays.map(Number).filter((value) =>
      Number.isInteger(value) && value >= 0 && value <= 6
    ))]
    : [];
  const windows = Array.isArray(raw.windows)
    ? raw.windows
      .map((window) => ({
        start: String(window?.start || "").trim(),
        end: String(window?.end || "").trim()
      }))
      .filter((window) => /^([01]\d|2[0-3]):[0-5]\d$/.test(window.start) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(window.end))
    : [];
  const blackouts = Array.isArray(raw.blackouts)
    ? raw.blackouts
      .map((blackout) => ({
        startAt: blackout?.startAt ? new Date(blackout.startAt) : null,
        endAt: blackout?.endAt ? new Date(blackout.endAt) : null
      }))
      .filter((blackout) =>
        blackout.startAt && blackout.endAt &&
        Number.isFinite(blackout.startAt.getTime()) &&
        Number.isFinite(blackout.endAt.getTime()) &&
        blackout.endAt > blackout.startAt
      )
    : [];
  return {
    enabled,
    maxAdvanceDays: Math.min(90, Math.max(1, Number(raw.maxAdvanceDays) || 30)),
    minLeadMinutes: Math.min(1440, Math.max(15, Number(raw.minLeadMinutes) || 60)),
    availableDays,
    windows,
    maxCapacity: Math.min(1000, Math.max(1, Number(raw.maxCapacity) || 20)),
    cutoffMinutes: Math.min(1440, Math.max(0, Number(raw.cutoffMinutes) || 30)),
    blackouts,
    acceptancePreference: ["MANUAL", "AUTO"].includes(raw.acceptancePreference)
      ? raw.acceptancePreference
      : "MANUAL"
  };
}

function validateScheduleSlot(restaurant, scheduledAt, now = new Date()) {
  const settings = normalizeSchedulingSettings(restaurant.scheduling);
  if (!settings.enabled) return { valid: false, reason: "This restaurant does not accept scheduled orders." };
  const requested = new Date(scheduledAt);
  if (!Number.isFinite(requested.getTime())) return { valid: false, reason: "Choose a valid future date and time." };
  if (requested <= now) return { valid: false, reason: "The scheduled time must be in the future." };
  const leadMs = settings.minLeadMinutes * 60 * 1000;
  if (requested.getTime() - now.getTime() < leadMs) {
    return { valid: false, reason: `Schedule at least ${settings.minLeadMinutes} minutes in advance.` };
  }

  const maxMs = settings.maxAdvanceDays * 24 * 60 * 60 * 1000;
  if (requested.getTime() - now.getTime() > maxMs) {
    return { valid: false, reason: `Schedule no more than ${settings.maxAdvanceDays} days in advance.` };
  }
  const qatar = qatarParts(requested);
  if (!settings.availableDays.includes(qatar.day)) {
    return { valid: false, reason: "This restaurant does not accept scheduled orders on the selected day." };
  }
  const inWindow = settings.windows.some((window) =>
    window.start <= window.end
      ? qatar.time >= window.start && qatar.time <= window.end
      : qatar.time >= window.start || qatar.time <= window.end
  );
  if (!inWindow) return { valid: false, reason: "The selected time is outside the restaurant's scheduling windows." };
  if (settings.blackouts.some((blackout) => requested >= blackout.startAt && requested <= blackout.endAt)) {
    return { valid: false, reason: "The restaurant has a scheduling blackout at the selected time." };
  }
  const cutoffMs = settings.cutoffMinutes * 60 * 1000;
  if (requested.getTime() - now.getTime() < cutoffMs + leadMs) {
    return { valid: false, reason: "The scheduling cutoff for this slot has passed." };
  }
  return {
    valid: true,
    settings,
    qatar,
    scheduledAt: requested
  };
}

function validateScheduledOrderForPreparation(restaurant, scheduledAt, now = new Date()) {
  const settings = normalizeSchedulingSettings(restaurant.scheduling);
  if (!settings.enabled) return { valid: false, reason: "Scheduled ordering is disabled." };
  const requested = new Date(scheduledAt);
  if (!Number.isFinite(requested.getTime()) || requested <= now) {
    return { valid: false, reason: "The scheduled fulfillment time has passed." };
  }
  const qatar = qatarParts(requested);
  if (!settings.availableDays.includes(qatar.day)) {
    return { valid: false, reason: "The restaurant is not scheduled to operate on this day." };
  }
  const inWindow = settings.windows.some((window) =>
    window.start <= window.end
      ? qatar.time >= window.start && qatar.time <= window.end
      : qatar.time >= window.start || qatar.time <= window.end
  );
  if (!inWindow) return { valid: false, reason: "The scheduled time is outside restaurant operating windows." };
  if (settings.blackouts.some((blackout) => requested >= blackout.startAt && requested <= blackout.endAt)) {
    return { valid: false, reason: "The scheduled time is blocked by a restaurant blackout." };
  }
  return { valid: true, settings, qatar };
}

function validateScheduleDelivery(restaurant, latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!isValidCoordinate(lat, -90, 90) || !isValidCoordinate(lon, -180, 180) ||
      !isValidCoordinate(restaurant.latitude, -90, 90) ||
      !isValidCoordinate(restaurant.longitude, -180, 180) ||
      !isValidServiceRadius(restaurant.serviceRadiusKm)) {
    return { valid: false, reason: "Choose a valid delivery location and restaurant service area." };
  }
  if (!isWithinServiceArea(lat, lon, restaurant.latitude, restaurant.longitude, restaurant.serviceRadiusKm)) {
    return { valid: false, reason: "The delivery location is outside the restaurant's current service area." };
  }
  return { valid: true, latitude: lat, longitude: lon };
}

function validateScheduledMenu(menuItems, quantities, scheduledAt) {
  const scheduled = new Date(scheduledAt);
  const allAvailable = menuItems.length === quantities.size &&
    menuItems.every((item) => item.active !== false &&
      item.availability === "AVAILABLE" &&
      (item.approvalStatus === "APPROVED" || item.approvalStatus === undefined) &&
      isMenuItemWithinAvailability(item, scheduled));
  return allAvailable
    ? { valid: true }
    : { valid: false, reason: "One or more items are unavailable at the requested scheduled time." };
}

function capacityKey(restaurantId, scheduledAt) {
  const qatar = qatarParts(new Date(scheduledAt));
  return `${String(restaurantId)}:${qatar.dateKey}:${qatar.time}`;
}

async function reserveScheduledCapacity({ restaurantId, scheduledAt, units, capacity }) {
  const key = capacityKey(restaurantId, scheduledAt);
  const normalizedUnits = Math.max(1, Math.floor(Number(units) || 1));
  const normalizedCapacity = Math.max(normalizedUnits, Math.floor(Number(capacity) || normalizedUnits));
  try {
    const updated = await ScheduledOrderCapacity.findOneAndUpdate(
      { capacityKey: key, reservedUnits: { $lte: normalizedCapacity - normalizedUnits } },
      {
        $set: { restaurantId, scheduledAt: new Date(scheduledAt), capacity: normalizedCapacity },
        $inc: { reservedUnits: normalizedUnits }
      },
      { new: true, upsert: false }
    ).lean();
    if (updated) return { reserved: true, capacityKey: key };
    await ScheduledOrderCapacity.create({
      capacityKey: key,
      restaurantId,
      scheduledAt: new Date(scheduledAt),
      capacity: normalizedCapacity,
      reservedUnits: normalizedUnits
    });
    return { reserved: true, capacityKey: key };
  } catch (error) {
    if (error?.code === 11000) {
      const retry = await ScheduledOrderCapacity.findOneAndUpdate(
        { capacityKey: key, reservedUnits: { $lte: normalizedCapacity - normalizedUnits } },
        {
          $set: { capacity: normalizedCapacity },
          $inc: { reservedUnits: normalizedUnits }
        },
        { new: true }
      ).lean();
      if (retry) return { reserved: true, capacityKey: key };
    }

    throw error;
  }
}

async function scheduledCapacityAvailable({ restaurantId, scheduledAt, units, capacity }) {
  const key = capacityKey(restaurantId, scheduledAt);
  const normalizedUnits = Math.max(1, Math.floor(Number(units) || 1));
  const normalizedCapacity = Math.max(normalizedUnits, Math.floor(Number(capacity) || normalizedUnits));
  const existing = await ScheduledOrderCapacity.findOne({ capacityKey: key }).lean();
  return !existing || existing.reservedUnits + normalizedUnits <= normalizedCapacity;
}

async function releaseScheduledCapacity({ capacityKey: key, units }) {
  if (!key) return;
  await ScheduledOrderCapacity.findOneAndUpdate(
    { capacityKey: key },
    { $inc: { reservedUnits: -Math.max(1, Math.floor(Number(units) || 1)) } }
  );
}

function scheduleIdempotencyKey(value) {
  const normalized = String(value || "").trim();
  if (normalized) return normalized.slice(0, 100);
  return `schedule:${crypto.randomBytes(16).toString("hex")}`;
}

function scheduleWorkerLease(now = new Date(), leaseMs = 2 * 60 * 1000) {
  return {
    leaseId: crypto.randomBytes(16).toString("hex"),
    leaseUntil: new Date(now.getTime() + leaseMs)
  };
}

module.exports = {
  SCHEDULE_STATUSES,
  qatarParts,
  normalizeSchedulingSettings,
  validateScheduleSlot,
  validateScheduledOrderForPreparation,
  validateScheduleDelivery,
  validateScheduledMenu,
  capacityKey,
  reserveScheduledCapacity,
  scheduledCapacityAvailable,
  releaseScheduledCapacity,
  scheduleIdempotencyKey,
  scheduleWorkerLease
};
