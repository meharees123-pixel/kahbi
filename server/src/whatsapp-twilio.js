const twilio = require("twilio");
const { normalizeWhatsappPhone } = require("./whatsapp");

const CONTENT_SID_PATTERN = /^HX[0-9a-f]{32}$/i;
const CONTENT_VARIABLE_LIMIT = 1024;

function twilioWhatsappConfiguration(env = process.env) {
  const senderValue = String(env.TWILIO_WHATSAPP_FROM || "").trim();
  const senderPhone = senderValue.replace(/^whatsapp:/i, "");
  const sender = normalizeWhatsappPhone(senderPhone);
  return {
    enabled: env.TWILIO_WHATSAPP_ENABLED === "true",
    accountSid: env.TWILIO_ACCOUNT_SID || "",
    authToken: env.TWILIO_AUTH_TOKEN || "",
    sender: sender ? `whatsapp:${sender}` : "",
    customerContentSid: env.TWILIO_WHATSAPP_CUSTOMER_CONTENT_SID || "",
    restaurantContentSid: env.TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID || "",
    configurationError: !sender
      ? "TWILIO_WHATSAPP_FROM must be a WhatsApp address such as whatsapp:+97451444302."
      : !/^AC[0-9a-f]{32}$/i.test(env.TWILIO_ACCOUNT_SID || "")
        ? "TWILIO_ACCOUNT_SID is missing or invalid."
        : !env.TWILIO_AUTH_TOKEN
          ? "TWILIO_AUTH_TOKEN is required."
          : ""
  };
}

function formatOrderItems(items = []) {
  return items.map((item) => `${item.quantity} x ${item.name}`).join(", ");
}

function contentVariable(value) {
  const text = String(value ?? "");
  return text.length > CONTENT_VARIABLE_LIMIT
    ? `${text.slice(0, CONTENT_VARIABLE_LIMIT - 3)}...`
    : text;
}

function buildOrderWhatsappContentVariables(order, restaurant, recipientType) {
  const total = `${order.currency || "QAR"} ${Number(order.total).toFixed(2)}`;
  const items = formatOrderItems(order.items);
  const values = recipientType === "CUSTOMER"
    ? [order.reference, restaurant.name, items, total]
    : [
      order.reference,
      order.guest?.name || "Customer",
      order.guest?.phone || "Not provided",
      items,
      order.address,
      total
    ];
  return Object.fromEntries(values.map((value, index) => [String(index + 1), contentVariable(value)]));
}

function notificationError(error, configuration) {
  const code = error?.code ? ` (code ${error.code})` : "";
  let message = `Twilio WhatsApp send failed${code}.`;
  for (const secret of [configuration.accountSid, configuration.authToken]) {
    if (secret) message = message.split(secret).join("[redacted]");
  }
  return message;
}

async function recordMessage(MessageLogModel, entry, logger, order, audience) {
  try {
    await MessageLogModel.create(entry);
  } catch (error) {
    logger.error("Could not save Twilio WhatsApp order message log.", {
      orderId: String(order._id),
      audience,
      error: error.name
    });
  }
}

async function sendOrderWhatsappMessage(order, restaurant, recipientType, {
  env = process.env,
  client
} = {}) {
    const configuration = twilioWhatsappConfiguration(env);
    const recipient = recipientType === "RESTAURANT"
      ? { audience: "RESTAURANT", phone: restaurant.whatsapp || restaurant.phone, contentSid: configuration.restaurantContentSid, contentSidEnv: "TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID" }
      : { audience: "CUSTOMER", phone: order.guest?.phone, contentSid: configuration.customerContentSid, contentSidEnv: "TWILIO_WHATSAPP_CUSTOMER_CONTENT_SID" };
    if (!configuration.enabled || configuration.configurationError) {
      const error = new Error(!configuration.enabled ? "Twilio WhatsApp order notifications are disabled." : configuration.configurationError);
      error.status = 503;
      error.retryable = false;
      throw error;
    }
    if (!recipient.contentSid || !CONTENT_SID_PATTERN.test(recipient.contentSid)) {
      const error = new Error(`${recipient.contentSidEnv} must be configured with a valid Twilio Content SID.`);
      error.status = 503;
      error.retryable = false;
      throw error;
    }
    const phone = normalizeWhatsappPhone(recipient.phone);
    if (!phone) {
      const error = new Error(`The ${recipient.audience.toLowerCase()} WhatsApp number is missing or invalid.`);
      error.status = 400;
      error.retryable = false;
      throw error;
    }
    const twilioClient = client || twilio(configuration.accountSid, configuration.authToken);
    const response = await twilioClient.messages.create({
      contentSid: recipient.contentSid,
      contentVariables: JSON.stringify(buildOrderWhatsappContentVariables(order, restaurant, recipient.audience)),
      from: configuration.sender,
      to: `whatsapp:${phone}`
    });
  return { providerMessageId: response.sid || "", recipient: `whatsapp:${phone}` };
}

async function sendOrderWhatsappMessages(order, restaurant, {
  env = process.env,
  MessageLogModel,
  logger = console,
  client
} = {}) {
  const configuration = twilioWhatsappConfiguration(env);
  const recipients = [
    {
      audience: "CUSTOMER",
      phone: order.guest?.phone,
      contentSid: configuration.customerContentSid,
      contentSidEnv: "TWILIO_WHATSAPP_CUSTOMER_CONTENT_SID"
    },
    {
      audience: "RESTAURANT",
      phone: restaurant.whatsapp || restaurant.phone,
      contentSid: configuration.restaurantContentSid,
      contentSidEnv: "TWILIO_WHATSAPP_RESTAURANT_CONTENT_SID"
    }
  ];
  const configured = configuration.enabled && !configuration.configurationError;
  const twilioClient = configured ? (client || twilio(configuration.accountSid, configuration.authToken)) : null;
  const results = [];

  for (const recipient of recipients) {
    const phone = normalizeWhatsappPhone(recipient.phone);
    const to = phone ? `whatsapp:${phone}` : "";
    const template = `ORDER_PLACED_${recipient.audience}`;
    if (!configuration.enabled || configuration.configurationError) {
      const error = !configuration.enabled
        ? "Twilio WhatsApp order notifications are disabled."
        : configuration.configurationError;
      await recordMessage(MessageLogModel, {
        orderId: order._id,
        recipient: to || String(recipient.phone || "unavailable"),
        template,
        status: "NOT_CONFIGURED",
        error
      }, logger, order, recipient.audience);
      results.push({ audience: recipient.audience, status: "NOT_CONFIGURED" });
      continue;
    }

    if (!recipient.contentSid) {
      const error = `${recipient.contentSidEnv} is required to send this WhatsApp template.`;
      await recordMessage(MessageLogModel, {
        orderId: order._id,
        recipient: to || String(recipient.phone || "unavailable"),
        template,
        status: "NOT_CONFIGURED",
        error
      }, logger, order, recipient.audience);
      results.push({ audience: recipient.audience, status: "NOT_CONFIGURED" });
      continue;
    }

    if (!CONTENT_SID_PATTERN.test(recipient.contentSid)) {
      const error = `${recipient.contentSidEnv} must be a Twilio Content SID beginning with HX.`;
      await recordMessage(MessageLogModel, {
        orderId: order._id,
        recipient: to || String(recipient.phone || "unavailable"),
        template,
        status: "FAILED",
        error
      }, logger, order, recipient.audience);
      logger.error("Twilio WhatsApp order notification has an invalid Content SID.", {
        orderId: String(order._id),
        audience: recipient.audience,
        error
      });
      results.push({ audience: recipient.audience, status: "FAILED" });
      continue;
    }

    if (!to) {
      const error = `The ${recipient.audience.toLowerCase()} WhatsApp number is missing or invalid.`;
      await recordMessage(MessageLogModel, {
        orderId: order._id,
        recipient: "unavailable",
        template,
        status: "FAILED",
        error
      }, logger, order, recipient.audience);
      logger.error("Twilio WhatsApp order notification has no valid recipient.", {
        orderId: String(order._id),
        audience: recipient.audience
      });
      results.push({ audience: recipient.audience, status: "FAILED" });
      continue;
    }

    try {
      const response = await twilioClient.messages.create({
        contentSid: recipient.contentSid,
        contentVariables: JSON.stringify(buildOrderWhatsappContentVariables(order, restaurant, recipient.audience)),
        from: configuration.sender,
        to
      });
      await recordMessage(MessageLogModel, {
        orderId: order._id,
        recipient: to,
        template,
        status: "SENT",
        providerMessageId: response.sid || "",
        error: ""
      }, logger, order, recipient.audience);
      results.push({ audience: recipient.audience, status: "SENT", providerMessageId: response.sid || "" });
    } catch (error) {
      const safeError = notificationError(error, configuration);
      await recordMessage(MessageLogModel, {
        orderId: order._id,
        recipient: to,
        template,
        status: "FAILED",
        error: safeError
      }, logger, order, recipient.audience);
      logger.error("Twilio WhatsApp order notification failed.", {
        orderId: String(order._id),
        audience: recipient.audience,
        error: safeError
      });
      results.push({ audience: recipient.audience, status: "FAILED" });
    }
  }
  return results;
}

module.exports = {
  twilioWhatsappConfiguration,
  buildOrderWhatsappContentVariables,
  sendOrderWhatsappMessage,
  sendOrderWhatsappMessages
};
