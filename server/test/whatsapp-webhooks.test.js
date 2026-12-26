const test = require("node:test");
const assert = require("node:assert/strict");
const {
  verifyWebhookSignature,
  webhookVerification,
  webhookStatusEvents,
  processWebhookPayload
} = require("../src/whatsapp-webhooks");

test("verifies Meta webhook challenge and HMAC signature", () => {
  const rawBody = Buffer.from("{\"entry\":[]}");
  const secret = "test-app-secret";
  const signature = `sha256=${require("crypto").createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  assert.equal(verifyWebhookSignature(rawBody, signature, secret), true);
  assert.equal(verifyWebhookSignature(rawBody, "sha256=bad", secret), false);
  assert.deepEqual(webhookVerification({
    mode: "subscribe",
    verifyToken: "verify-token",
    challenge: "123",
    configuredToken: "verify-token"
  }), { verified: true, challenge: "123" });
});

test("processes delivery status idempotently and ignores out-of-order regressions", async () => {
  const updates = [];
  const message = {
    _id: "message-1",
    providerMessageId: "wamid-1",
    status: "DELIVERED",
    webhookEventIds: []
  };
  const model = {
    findOne: () => ({ lean: async () => message }),
    updateOne: async (filter, update) => {
      updates.push({ filter, update });
      return { matchedCount: 1 };
    }
  };
  const payload = {
    entry: [{
      changes: [{
        value: {
          statuses: [
            { id: "wamid-1", status: "sent", timestamp: "100" },
            { id: "wamid-1", status: "delivered", timestamp: "200" },
            { id: "wamid-1", status: "read", timestamp: "300" }
          ]
        }
      }]
    }]
  };
  assert.equal(webhookStatusEvents(payload).length, 3);
  assert.equal(await processWebhookPayload(payload, model), 2);
  assert.equal(updates.length, 2);
  assert.equal(updates[0].update.$set.status, "DELIVERED");
  assert.equal(updates[1].update.$set.status, "READ");
});
