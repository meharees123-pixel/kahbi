const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createWhatsAppOrderOutboxEntries,
  createWhatsAppStatusOutboxEntries,
  createWhatsAppNotificationService
} = require("../src/whatsapp-notifications");

const env = {
  WHATSAPP_PROVIDER: "META",
  WHATSAPP_NOTIFICATIONS_ENABLED: "true",
  WHATSAPP_ENABLED: "true",
  WHATSAPP_ACCESS_TOKEN: "test-token",
  WHATSAPP_PHONE_NUMBER_ID: "123456789",
  WHATSAPP_GRAPH_API_VERSION: "v23.0",
  CLIENT_ORIGIN: "https://kabhiofficial.com"
};

test("creates deduplicated customer and restaurant WhatsApp order jobs", () => {
  const entries = createWhatsAppOrderOutboxEntries(
    "order-1",
    "customer-1",
    "restaurant-1",
    env
  );
  assert.equal(entries.length, 2);
  assert.deepEqual(entries.map((entry) => entry.recipientRole), ["CUSTOMER", "RESTAURANT"]);
  assert.ok(entries.every((entry) => entry.channel === "WHATSAPP"));
  assert.ok(entries.every((entry) => entry.eventKey.startsWith("whatsapp:order-1")));
  assert.deepEqual(createWhatsAppStatusOutboxEntries({
    _id: "order-1",
    customerId: "customer-1",
    restaurantId: "restaurant-1"
  }, "RESTAURANT_PENDING", "ACCEPTED", env).map((entry) => entry.status), ["ORDER_ACCEPTED"]);
});

test("worker claims and sends pending WhatsApp events through Meta", async () => {
  const sent = [];
  const createdLogs = [];
  const order = {
    _id: "order-1",
    customerId: "customer-1",
    restaurantId: "restaurant-1",
    reference: "KAB-TEST",
    restaurantName: "Doha Kitchen",
    guest: { phone: "+97455551212" },
    items: [{ name: "Biryani", quantity: 1 }],
    currency: "QAR",
    total: 20,
    notificationOutbox: createWhatsAppOrderOutboxEntries(
      "order-1",
      "customer-1",
      "restaurant-1",
      env
    ).map((entry, index) => ({ ...entry, _id: `event-${index}`, attempts: 0 }))
  };
  const service = createWhatsAppNotificationService({
    env,
    logger: { error: assert.fail },
    OrderModel: {
      updateMany: async () => ({ matchedCount: 0 }),
      find: () => ({
        select() { return this; },
        sort() { return this; },
        limit() { return this; },
        lean: async () => [order]
      }),
      updateOne: async () => ({ matchedCount: 1 })
    },
    MessageLogModel: {
      create: async (entry) => createdLogs.push(entry),
      updateOne: async () => ({ matchedCount: 1 })
    },
    RestaurantModel: {
      findById: () => ({
        lean: async () => ({
          _id: "restaurant-1",
          name: "Doha Kitchen",
          whatsapp: "+97444441212",
          notificationPreferences: {
            whatsappNewOrders: true,
            whatsappCancellations: true
          }
        })
      })
    },
    UserModel: {
      findById: () => ({
        select() { return this; },
        lean: async () => ({
          notificationPreferences: { whatsappOrderUpdates: true }
        })
      })
    },
    metaSend: async (_configuration, _phoneNumberId, request) => {
      sent.push(request);
      return { messageId: `wamid-${sent.length}` };
    },
    twilioSend: async () => assert.fail("Twilio should not be used.")
  });

  assert.equal(await service.processPending(10), 2);
  assert.equal(sent.length, 2);
  assert.equal(createdLogs.length, 2);
  assert.deepEqual(createdLogs.map((entry) => entry.status), ["SENT", "SENT"]);
});
