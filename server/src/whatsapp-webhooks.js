const crypto = require("crypto");

const STATUS_RANK = {
  QUEUED: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
  FAILED: 4
};

function verifyWebhookSignature(rawBody, signature, appSecret) {
  if (!appSecret || typeof rawBody !== "string" && !Buffer.isBuffer(rawBody)) return false;
  const supplied = String(signature || "");
  if (!/^sha256=[a-f0-9]{64}$/i.test(supplied)) return false;
  const expected = `sha256=${crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  return suppliedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(suppliedBuffer, expectedBuffer);
}

function webhookVerification({ mode, verifyToken, challenge, configuredToken }) {
  if (mode === "subscribe" && verifyToken === configuredToken && configuredToken) {
    return { verified: true, challenge: String(challenge || "") };
  }
  return { verified: false, challenge: "" };
}

function webhookStatusEvents(payload) {
  const events = [];
  for (const entry of Array.isArray(payload?.entry) ? payload.entry : []) {
    for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
      const statuses = change?.value?.statuses;
      if (!Array.isArray(statuses)) continue;
      for (const status of statuses) {
        const providerMessageId = typeof status?.id === "string" ? status.id : "";
        const statusName = String(status?.status || "").toLowerCase();
        if (!providerMessageId || !["sent", "delivered", "read", "failed"].includes(statusName)) continue;
        const timestamp = String(status?.timestamp || "");
        events.push({
          providerMessageId,
          status: statusName.toUpperCase(),
          timestamp,
          eventId: `${providerMessageId}:${statusName}:${timestamp}`,
          failureCode: status?.errors?.[0]?.code ? String(status.errors[0].code) : "",
          failureTitle: status?.errors?.[0]?.title ? String(status.errors[0].title).slice(0, 160) : ""
        });
      }
    }
  }
  return events;
}

async function processWebhookPayload(payload, MessageLogModel, logger = console) {
  let processed = 0;
  for (const event of webhookStatusEvents(payload)) {
    try {
      const message = await MessageLogModel.findOne({ providerMessageId: event.providerMessageId }).lean();
      if (!message) continue;
      if (message.webhookEventIds?.includes(event.eventId)) continue;
      const currentRank = STATUS_RANK[message.status] ?? 0;
      const nextRank = STATUS_RANK[event.status] ?? 0;
      if (event.status !== "FAILED" && nextRank < currentRank) continue;
      const update = {
        $set: {
          status: event.status,
          failureCategory: event.status === "FAILED" ? "PROVIDER" : "",
          error: event.status === "FAILED" ? event.failureTitle || "Meta reported message failure." : ""
        },
        $addToSet: { webhookEventIds: event.eventId }
      };
      if (event.status === "DELIVERED") update.$set.deliveredAt = new Date();
      if (event.status === "READ") update.$set.readAt = new Date();
      if (event.status === "FAILED") update.$set.failedAt = new Date();
      const result = await MessageLogModel.updateOne({
        _id: message._id,
        webhookEventIds: { $ne: event.eventId }
      }, update);
      if (result.matchedCount) processed += 1;
    } catch (error) {
      logger.error("WhatsApp webhook status update failed.", {
        providerMessageId: event.providerMessageId,
        error: error.message
      });
    }
  }
  return processed;
}

module.exports = {
  verifyWebhookSignature,
  webhookVerification,
  webhookStatusEvents,
  processWebhookPayload
};
