const test = require("node:test");
const assert = require("node:assert/strict");
const {
  twilioWhatsappConfiguration,
  buildOrderWhatsappContentVariables,
  sendOrderWhatsappMessages
} = require("../src/whatsapp-twilio");

const env = {
  TWILIO_WHATSAPP_ENABLED: "true",
  TWILIO_ACCOUNT_SID: `AC${"0".repeat(32)}`,
  TWILIO_AUTH_TOKEN: "test-auth-token",
  TWILIO_WHATSAPP_FROM: "whatsapp:+97451444302",
  TWILIO_WHATSAPP_CUSTOMER_CONTENT_SID: "HX0123456789abcdef0123456789abcdef",
  TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID: "HX1123456789abcdef0123456789abcdef"
};

const order = {
  _id: "order-1",
  reference: "KAB-20261125-AB12CD34",
  guest: { name: "Customer Name", phone: "+974 5555 1212" },
  items: [{ name: "Chicken Wrap", quantity: 2 }],
  address: "Zone 12, Doha",
  total: 45.5,
  currency: "QAR"
};
const restaurant = { name: "Cafe Doha", whatsapp: "+974 4444 1212", phone: "+974 4333 1212" };

function logModel(logs) {
  return { create: async (entry) => logs.push(entry) };
}

test("Twilio WhatsApp config validates sender and credentials without exposing secrets", () => {
  assert.deepEqual(twilioWhatsappConfiguration(env), {
    enabled: true,
    accountSid: env.TWILIO_ACCOUNT_SID,
    authToken: env.TWILIO_AUTH_TOKEN,
    sender: "whatsapp:+97451444302",
    customerContentSid: env.TWILIO_WHATSAPP_CUSTOMER_CONTENT_SID,
    restaurantContentSid: env.TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID,
    configurationError: ""
  });
  assert.match(twilioWhatsappConfiguration({ ...env, TWILIO_WHATSAPP_FROM: "whatsapp:++97451444302" }).configurationError, /TWILIO_WHATSAPP_FROM/);
  assert.match(twilioWhatsappConfiguration({ ...env, TWILIO_ACCOUNT_SID: "" }).configurationError, /TWILIO_ACCOUNT_SID/);
});

test("order template variables map the right data to each approved template", () => {
  assert.deepEqual(buildOrderWhatsappContentVariables(order, restaurant, "CUSTOMER"), {
    "1": "KAB-20261125-AB12CD34",
    "2": "Cafe Doha",
    "3": "2 x Chicken Wrap",
    "4": "QAR 45.50"
  });
  assert.deepEqual(buildOrderWhatsappContentVariables(order, restaurant, "RESTAURANT"), {
    "1": "KAB-20261125-AB12CD34",
    "2": "Customer Name",
    "3": "+974 5555 1212",
    "4": "2 x Chicken Wrap",
    "5": "Zone 12, Doha",
    "6": "QAR 45.50"
  });
});

test("sends and logs separate WhatsApp order messages to customer and restaurant", async () => {
  const logs = [];
  const sends = [];
  const client = {
    messages: {
      create: async (request) => {
        sends.push(request);
        return { sid: `SM${sends.length}` };
      }
    }
  };
  const results = await sendOrderWhatsappMessages(order, restaurant, {
    env,
    client,
    MessageLogModel: logModel(logs),
    logger: { error: assert.fail }
  });

  assert.deepEqual(results.map(({ audience, status }) => ({ audience, status })), [
    { audience: "CUSTOMER", status: "SENT" },
    { audience: "RESTAURANT", status: "SENT" }
  ]);
  assert.deepEqual(sends, [
    {
      to: "whatsapp:+97455551212",
      from: "whatsapp:+97451444302",
      contentSid: env.TWILIO_WHATSAPP_CUSTOMER_CONTENT_SID,
      contentVariables: JSON.stringify({
        "1": "KAB-20261125-AB12CD34",
        "2": "Cafe Doha",
        "3": "2 x Chicken Wrap",
        "4": "QAR 45.50"
      })
    },
    {
      to: "whatsapp:+97444441212",
      from: "whatsapp:+97451444302",
      contentSid: env.TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID,
      contentVariables: JSON.stringify({
        "1": "KAB-20261125-AB12CD34",
        "2": "Customer Name",
        "3": "+974 5555 1212",
        "4": "2 x Chicken Wrap",
        "5": "Zone 12, Doha",
        "6": "QAR 45.50"
      })
    }
  ]);
  assert.ok(sends.every((send) => !Object.hasOwn(send, "body")));
  assert.deepEqual(logs.map(({ status, providerMessageId }) => ({ status, providerMessageId })), [
    { status: "SENT", providerMessageId: "SM1" },
    { status: "SENT", providerMessageId: "SM2" }
  ]);
});

test("records provider failures and still attempts the other recipient", async () => {
  const logs = [];
  const errors = [];
  let attempts = 0;
  const results = await sendOrderWhatsappMessages(order, restaurant, {
    env,
    client: {
      messages: {
        create: async () => {
          attempts += 1;
          if (attempts === 1) {
            const error = new Error("Rejected");
            error.code = 21608;
            throw error;
          }
          return { sid: "SM2" };
        }
      }
    },
    MessageLogModel: logModel(logs),
    logger: { error: (...args) => errors.push(args) }
  });

  assert.deepEqual(results.map(({ status }) => status), ["FAILED", "SENT"]);
  assert.match(logs[0].error, /21608/);
  assert.equal(logs[0].error.includes(env.TWILIO_AUTH_TOKEN), false);
  assert.equal(errors.length, 1);
  assert.equal(attempts, 2);
});

test("disabled Twilio order messages are recorded as not configured", async () => {
  const logs = [];
  const results = await sendOrderWhatsappMessages(order, restaurant, {
    env: { ...env, TWILIO_WHATSAPP_ENABLED: "false" },
    MessageLogModel: logModel(logs),
    logger: { error: assert.fail }
  });

  assert.deepEqual(results.map(({ status }) => status), ["NOT_CONFIGURED", "NOT_CONFIGURED"]);
  assert.equal(logs.length, 2);
  assert.ok(logs.every(({ status }) => status === "NOT_CONFIGURED"));
});

test("missing recipient template Content SID is recorded and that message is skipped", async () => {
  const logs = [];
  const sends = [];
  const results = await sendOrderWhatsappMessages(order, restaurant, {
    env: { ...env, TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID: "" },
    client: { messages: { create: async (request) => { sends.push(request); return { sid: "SM1" }; } } },
    MessageLogModel: logModel(logs),
    logger: { error: assert.fail }
  });

  assert.deepEqual(results.map(({ status }) => status), ["SENT", "NOT_CONFIGURED"]);
  assert.equal(sends.length, 1);
  assert.equal(logs[1].status, "NOT_CONFIGURED");
  assert.match(logs[1].error, /TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID/);
});
