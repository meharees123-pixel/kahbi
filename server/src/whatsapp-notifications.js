const mongoose = require("mongoose");
const { Order, MessageLog, Restaurant, User } = require("./models");
const {
  whatsappConfiguration,
  whatsappProviderMode,
  whatsappNotificationsEnabled,
  sendTemplateMessage,
  isRetryableWhatsAppError
} = require("./whatsapp-cloud");
const { sendOrderWhatsappMessage } = require("./whatsapp-twilio");
const {
  templateNameForEvent,
  templateLanguage,
  orderTemplateParameters
} = require("./whatsapp-templates");

const STATUS_EVENT_TYPES = {
  ACCEPTED: "ORDER_ACCEPTED",
  REJECTED: "ORDER_REJECTED",
  AUTO_REJECTED: "ORDER_REJECTED",
  PREPARING: "ORDER_PREPARING",
  READY: "ORDER_READY",
  OUT_FOR_DELIVERY: "ORDER_OUT_FOR_DELIVERY",
  DELIVERED: "ORDER_DELIVERED",
  CANCELLED: "ORDER_CANCELLED"
};

function whatsappOutboxEntry({
  orderId,
  recipientId,
  recipientRole,
  eventType,
  notificationType,
  status = "",
  previousStatus = "",
  nextStatus = "",
  env = process.env
}) {
  if (!recipientId) return null;
  const provider = whatsappProviderMode(env);
  if (!whatsappNotificationsEnabled(env) || provider === "DISABLED") return null;
  const eventSuffix = previousStatus
    ? `status:${previousStatus}:${nextStatus}`
    : "ORDER_PLACED";
  return {
    eventKey: `whatsapp:${orderId}:${eventSuffix}:${recipientRole}`,
    recipientId,
    recipientRole,
    recipientType: recipientRole,
    notificationType,
    channel: "WHATSAPP",
    status,
    template: templateNameForEvent(eventType, recipientRole, env),
    provider,
    createdAt: new Date(),
    processedAt: null,
    attempts: 0,
    nextAttemptAt: new Date(),
    processingLeaseUntil: null,
    lastError: ""
  };
}

function createWhatsAppOrderOutboxEntries(orderId, customerId, restaurantId, env = process.env) {
  const entries = [];
  if (customerId) {
    const customerEntry = whatsappOutboxEntry({
      orderId,
      recipientId: customerId,
      recipientRole: "CUSTOMER",
      eventType: "ORDER_PLACED",
      notificationType: "NEW_ORDER",
      status: "ORDER_PLACED",
      env
    });
    if (customerEntry) entries.push(customerEntry);
  }
  if (restaurantId) {
    const restaurantEntry = whatsappOutboxEntry({
      orderId,
      recipientId: restaurantId,
      recipientRole: "RESTAURANT",
      eventType: "ORDER_PLACED",
      notificationType: "NEW_ORDER",
      status: "ORDER_PLACED",
      env
    });
    if (restaurantEntry) entries.push(restaurantEntry);
  }
  return entries;
}

function createWhatsAppStatusOutboxEntries(order, previousStatus, nextStatus, env = process.env) {
  const eventType = STATUS_EVENT_TYPES[nextStatus];
  if (!eventType) return [];
  const entries = [];
  const customerEntry = whatsappOutboxEntry({
    orderId: order._id,
    recipientId: order.customerId,
    recipientRole: "CUSTOMER",
    eventType,
    notificationType: "ORDER_STATUS_CHANGED",
    status: eventType,
    previousStatus,
    nextStatus,
    env
  });
  if (customerEntry) entries.push(customerEntry);
  if (nextStatus === "CANCELLED") {
    const restaurantEntry = whatsappOutboxEntry({
      orderId: order._id,
      recipientId: order.restaurantId,
      recipientRole: "RESTAURANT",
      eventType,
      notificationType: "ORDER_STATUS_CHANGED",
      status: eventType,
      previousStatus,
      nextStatus,
      env
    });
    if (restaurantEntry) entries.push(restaurantEntry);
  }
  return entries;
}

function retryDelayMs(attempts) {
  return Math.min(24 * 60 * 60 * 1000, 30 * 1000 * (2 ** Math.max(0, attempts - 1)));
}

function createWhatsAppNotificationService({
  OrderModel = Order,
  MessageLogModel = MessageLog,
  RestaurantModel = Restaurant,
  UserModel = User,
  env = process.env,
  logger = console,
  metaSend = sendTemplateMessage,
  twilioSend = sendOrderWhatsappMessage
} = {}) {
  async function recoverAbandoned(now = new Date()) {
    await OrderModel.updateMany({
      "notificationOutbox.channel": "WHATSAPP",
      "notificationOutbox.processingLeaseUntil": { $lt: now }
    }, {
      $set: { "notificationOutbox.$[event].processingLeaseUntil": null }
    }, {
      arrayFilters: [{ "event.channel": "WHATSAPP", "event.processingLeaseUntil": { $lt: now } }]
    });
  }

  async function claimEvent(orderId, eventId, now) {
    const leaseUntil = new Date(now.getTime() + 2 * 60 * 1000);
    const result = await OrderModel.updateOne({
      _id: orderId,
      notificationOutbox: {
        $elemMatch: {
          _id: eventId,
          channel: "WHATSAPP",
          processedAt: null,
          processingLeaseUntil: null
        }
      }
    }, {
      $set: { "notificationOutbox.$.processingLeaseUntil": leaseUntil, "notificationOutbox.$.lastError": "" },
      $inc: { "notificationOutbox.$.attempts": 1 }
    });
    return result.matchedCount === 1;
  }

  async function recordMessageLog({ order, event, recipient, providerMessageId, status, error = "", failureCategory = "" }) {
    const entry = {
      orderId: order._id,
      eventKey: event.eventKey,
      recipient,
      recipientType: event.recipientType,
      recipientReference: String(event.recipientId || ""),
      direction: "OUTBOUND",
      channel: "WHATSAPP",
      provider: event.provider,
      template: event.template,
      templateLanguage: templateLanguage(env),
      status,
      providerMessageId,
      attemptCount: event.attempts || 1,
      lastAttemptAt: new Date(),
      failureCategory,
      error: String(error || "").slice(0, 1000)
    };
    try {
      await MessageLogModel.create(entry);
    } catch (error) {
      if (error?.code !== 11000) throw error;
      await MessageLogModel.updateOne(
        { eventKey: event.eventKey },
        { $set: entry }
      );
    }
  }

  async function sendEvent(order, event, restaurant) {
    const recipientType = event.recipientType;
    const recipient = recipientType === "RESTAURANT"
      ? restaurant.whatsapp || restaurant.phone
      : order.guest?.phone;
    if (!recipient) {
      const error = new Error("The WhatsApp recipient number is unavailable.");
      error.status = 400;
      error.retryable = false;
      throw error;
    }
    const eventType = event.status || "ORDER_PLACED";
    const parameters = orderTemplateParameters(eventType, recipientType, order, restaurant, env);
    if (event.provider === "META") {
      const configuration = whatsappConfiguration(env);
      const result = await metaSend(configuration, env.WHATSAPP_PHONE_NUMBER_ID, {
        recipient,
        templateName: event.template,
        language: templateLanguage(env),
        parameters
      });
      return result.messageId;
    }
    if (event.provider === "TWILIO") {
      const result = await twilioSend(order, restaurant, recipientType, { env });
      return result.providerMessageId;
    }
    const error = new Error("No WhatsApp provider is configured.");
    error.status = 503;
    error.retryable = false;
    throw error;
  }

  async function processEvent(order, event, now) {
    const restaurant = await RestaurantModel.findById(order.restaurantId).lean();
    if (!restaurant) {
      const error = new Error("The restaurant is unavailable.");
      error.status = 404;
      error.retryable = false;
      throw error;
    }
    if (event.recipientType === "CUSTOMER" && order.customerId) {
      const customer = await UserModel.findById(order.customerId).select("notificationPreferences").lean();
      if (customer && customer.notificationPreferences?.whatsappOrderUpdates === false) {
        await OrderModel.updateOne(
          { _id: order._id, notificationOutbox: { $elemMatch: { _id: event._id } } },
          { $set: { "notificationOutbox.$.processedAt": now, "notificationOutbox.$.lastError": "" } }
        );
        return "SKIPPED";
      }
    }
    if (event.recipientType === "RESTAURANT") {
      const preference = event.status === "ORDER_CANCELLED"
        ? restaurant.notificationPreferences?.whatsappCancellations
        : restaurant.notificationPreferences?.whatsappNewOrders;
      if (preference === false) {
        await OrderModel.updateOne(
          { _id: order._id, notificationOutbox: { $elemMatch: { _id: event._id } } },
          { $set: { "notificationOutbox.$.processedAt": now, "notificationOutbox.$.lastError": "" } }
        );
        return "SKIPPED";
      }
    }
    const providerMessageId = await sendEvent(order, event, restaurant);
    await recordMessageLog({
      order,
      event,
      recipient: event.recipientType === "RESTAURANT"
        ? restaurant.whatsapp || restaurant.phone
        : order.guest?.phone,
      providerMessageId,
      status: "SENT"
    });
    await OrderModel.updateOne(
      { _id: order._id, notificationOutbox: { $elemMatch: { _id: event._id } } },
      { $set: { "notificationOutbox.$.processedAt": now, "notificationOutbox.$.lastError": "" } }
    );
    return "SENT";
  }

  async function processPending(limit = 100) {
    const now = new Date();
    await recoverAbandoned(now);
    const orders = await OrderModel.find({
      "notificationOutbox.channel": "WHATSAPP",
      "notificationOutbox.processedAt": null
    }).select("+notificationOutbox").sort({ createdAt: 1 }).limit(limit).lean();
    let processed = 0;
    for (const order of orders) {
      for (const event of order.notificationOutbox || []) {
        if (event.channel !== "WHATSAPP" || event.processedAt || event.attempts >= 5) continue;
        if (event.nextAttemptAt && event.nextAttemptAt > now) continue;
        if (event.processingLeaseUntil && event.processingLeaseUntil > now) continue;
        const claimed = await claimEvent(order._id, event._id, now);
        if (!claimed) continue;
        const attemptCount = (event.attempts || 0) + 1;
        const claimedEvent = { ...event, attempts: attemptCount };
        try {
          const result = await processEvent(order, claimedEvent, now);
          if (result === "SENT") processed += 1;
        } catch (error) {
          const retryable = isRetryableWhatsAppError(error);
          const failureCategory = retryable ? "TRANSIENT" : "PERMANENT";
          await recordMessageLog({
            order,
            event: claimedEvent,
            recipient: claimedEvent.recipientType === "RESTAURANT"
              ? "restaurant"
              : order.guest?.phone || "customer",
            providerMessageId: "",
            status: retryable && attemptCount < 5 ? "QUEUED" : "FAILED",
            error: error.message,
            failureCategory
          }).catch((logError) => logger.error("Could not record WhatsApp failure.", { error: logError.message }));
          await OrderModel.updateOne(
            { _id: order._id, notificationOutbox: { $elemMatch: { _id: event._id } } },
            {
              $set: {
                "notificationOutbox.$.processingLeaseUntil": null,
                "notificationOutbox.$.lastError": String(error.message || error).slice(0, 1000),
                "notificationOutbox.$.nextAttemptAt": retryable && attemptCount < 5
                  ? new Date(now.getTime() + retryDelayMs(attemptCount))
                  : new Date(now.getTime() + 24 * 60 * 60 * 1000)
              }
            }
          );
          logger.error("WhatsApp notification processing failed.", {
            orderId: String(order._id),
            eventKey: event.eventKey,
            retryable,
            error: error.message
          });
        }
      }
    }
    return processed;
  }

  function startWorker(intervalMs = 5000) {
    const timer = setInterval(() => {
      processPending().catch((error) => logger.error("WhatsApp notification worker failed.", { error: error.message }));
    }, intervalMs);
    if (typeof timer.unref === "function") timer.unref();
    return timer;
  }

  return { processPending, startWorker, recoverAbandoned };
}

module.exports = {
  STATUS_EVENT_TYPES,
  createWhatsAppOrderOutboxEntries,
  createWhatsAppStatusOutboxEntries,
  createWhatsAppNotificationService
};
