const { Order, Restaurant, MenuItem } = require("./models");
const {
  validateScheduledOrderForPreparation,
  validateScheduleDelivery,
  validateScheduledMenu,
  scheduleWorkerLease
} = require("./scheduled-order");
const {
  createScheduleOutboxEntry,
  notificationService
} = require("./notifications");

function retryDelayMs(attempts) {
  return Math.min(60 * 60 * 1000, 2 ** Math.max(0, attempts - 1) * 60 * 1000);
}

async function processScheduledOrders({
  now = new Date(),
  limit = 25,
  logger = console
} = {}) {
  const lease = scheduleWorkerLease(now);
  const claimed = await Order.findOneAndUpdate(
    {
      isScheduled: true,
      schedulingStatus: "CONFIRMED",
      scheduleWorkerNextAttemptAt: { $lte: now },
      $or: [
        { scheduleWorkerLeaseUntil: null },
        { scheduleWorkerLeaseUntil: { $lte: now } }
      ]
    },
    {
      $set: {
        scheduleWorkerLeaseId: lease.leaseId,
        scheduleWorkerLeaseUntil: lease.leaseUntil
      },
      $inc: { scheduleWorkerAttempts: 1 }
    },
    { new: true, sort: { scheduleWorkerNextAttemptAt: 1 } }
  );
  if (!claimed) return { processed: 0, claimed: 0 };

  try {
    const restaurant = await Restaurant.findById(claimed.restaurantId).lean();
    if (!restaurant || restaurant.status !== "APPROVED") {
      throw new Error("The restaurant is no longer approved.");
    }
    const preparationCheck = validateScheduledOrderForPreparation(
      restaurant,
      claimed.scheduledDeliveryAt,
      now
    );
    if (!preparationCheck.valid) throw new Error(preparationCheck.reason);
    const deliveryCheck = validateScheduleDelivery(
      restaurant,
      claimed.latitude,
      claimed.longitude
    );
    if (!deliveryCheck.valid) throw new Error(deliveryCheck.reason);
    const quantities = new Map(claimed.items.map((item) =>
      [String(item.menuItemId), item.quantity]
    ));
    const menuItems = await MenuItem.find({
      _id: { $in: [...quantities.keys()] },
      restaurantId: restaurant._id,
      active: true,
      $or: [{ approvalStatus: "APPROVED" }, { approvalStatus: { $exists: false } }]
    }).lean();
    const menuCheck = validateScheduledMenu(menuItems, quantities, claimed.scheduledDeliveryAt);
    if (!menuCheck.valid) throw new Error(menuCheck.reason);

    await Order.updateOne(
      { _id: claimed._id, scheduleWorkerLeaseId: lease.leaseId },
      {
        $set: {
          schedulingStatus: "READY_FOR_PREPARATION",
          lastScheduleValidationAt: now,
          scheduleWorkerProcessedAt: now,
          scheduleWorkerLeaseId: "",
          scheduleWorkerLeaseUntil: null,
          scheduleWorkerNextAttemptAt: null
        }
      }
    );
    const readyEntry = createScheduleOutboxEntry(claimed, "CUSTOMER", "READY_FOR_PREPARATION");
    if (readyEntry) {
      await Order.updateOne(
        { _id: claimed._id },
        { $push: { notificationOutbox: readyEntry } }
      );
      await notificationService.attemptOrderNotifications(claimed._id);
    }
    return { processed: 1, claimed: 1 };
  } catch (error) {
    const attempts = claimed.scheduleWorkerAttempts + 1;
    const retryable = attempts < 5;
    await Order.updateOne(
      { _id: claimed._id, scheduleWorkerLeaseId: lease.leaseId },
      {
        $set: {
          schedulingStatus: retryable ? "CONFIRMED" : "AT_RISK",
          scheduleWorkerLeaseId: "",
          scheduleWorkerLeaseUntil: null,
          scheduleWorkerNextAttemptAt: retryable
            ? new Date(now.getTime() + retryDelayMs(attempts))
            : null,
          lastScheduleValidationAt: now
        }
      }
    );
    const atRiskEntry = createScheduleOutboxEntry(
      claimed,
      "CUSTOMER",
      retryable ? "CONFIRMED" : "AT_RISK"
    );
    if (atRiskEntry && !retryable) {
      await Order.updateOne(
        { _id: claimed._id },
        { $push: { notificationOutbox: atRiskEntry } }
      );
      await notificationService.attemptOrderNotifications(claimed._id);
    }
    logger.error("Scheduled order processing failed.", {
      orderId: String(claimed._id),
      attempts,
      error: error.message
    });
    return { processed: 0, claimed: 1, failed: 1 };
  }
}

async function processScheduledOrderBatch(options = {}) {
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 25));
  let processed = 0;
  let failed = 0;
  let claimed = 0;
  for (let index = 0; index < limit; index += 1) {
    const result = await processScheduledOrders(options);
    claimed += result.claimed;
    processed += result.processed;
    failed += result.failed || 0;
    if (!result.claimed) break;
  }
  return { processed, failed, claimed };
}

module.exports = {
  processScheduledOrders,
  processScheduledOrderBatch
};
