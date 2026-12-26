const { normalizeWhatsappPhone } = require("./whatsapp");

const TEMPLATE_NAMES = {
  ORDER_PLACED_CUSTOMER: "WHATSAPP_ORDER_PLACED_CUSTOMER_TEMPLATE",
  ORDER_PLACED_RESTAURANT: "WHATSAPP_ORDER_PLACED_RESTAURANT_TEMPLATE",
  ORDER_ACCEPTED: "WHATSAPP_ORDER_ACCEPTED_TEMPLATE",
  ORDER_REJECTED: "WHATSAPP_ORDER_REJECTED_TEMPLATE",
  ORDER_PREPARING: "WHATSAPP_ORDER_PREPARING_TEMPLATE",
  ORDER_READY: "WHATSAPP_ORDER_READY_TEMPLATE",
  ORDER_OUT_FOR_DELIVERY: "WHATSAPP_ORDER_OUT_FOR_DELIVERY_TEMPLATE",
  ORDER_DELIVERED: "WHATSAPP_ORDER_DELIVERED_TEMPLATE",
  ORDER_CANCELLED: "WHATSAPP_ORDER_CANCELLED_TEMPLATE",
  CUSTOMER_LOGIN_OTP: "WHATSAPP_OTP_TEMPLATE"
};

const DEFAULT_TEMPLATE_NAMES = {
  ORDER_PLACED_CUSTOMER: "kabhi_order_placed",
  ORDER_PLACED_RESTAURANT: "kabhi_restaurant_new_order",
  ORDER_ACCEPTED: "kabhi_order_accepted",
  ORDER_REJECTED: "kabhi_order_rejected",
  ORDER_PREPARING: "kabhi_order_preparing",
  ORDER_READY: "kabhi_order_ready",
  ORDER_OUT_FOR_DELIVERY: "kabhi_order_out_for_delivery",
  ORDER_DELIVERED: "kabhi_order_delivered",
  ORDER_CANCELLED: "kabhi_order_cancelled",
  CUSTOMER_LOGIN_OTP: "kabhi_customer_login_otp"
};

function templateNameForEvent(eventType, recipientType, env = process.env) {
  const key = eventType === "ORDER_PLACED"
    ? recipientType === "RESTAURANT" ? "ORDER_PLACED_RESTAURANT" : "ORDER_PLACED_CUSTOMER"
    : eventType;
  const envKey = TEMPLATE_NAMES[key];
  return envKey ? String(env[envKey] || DEFAULT_TEMPLATE_NAMES[key] || "").trim() : "";
}

function templateLanguage(env = process.env) {
  return String(env.WHATSAPP_TEMPLATE_LANGUAGE || "en_US").trim();
}

function orderTrackUrl(orderReference, clientOrigin = process.env.CLIENT_ORIGIN || "") {
  const base = String(clientOrigin || "").replace(/\/+$/, "");
  return base ? `${base}/app/orders/${encodeURIComponent(orderReference)}` : "";
}

function orderTemplateParameters(eventType, recipientType, order, restaurant, env = process.env) {
  const reference = String(order.reference || "").slice(0, 80);
  const restaurantName = String(restaurant?.name || order.restaurantName || "").slice(0, 120);
  const total = `${order.currency || "QAR"} ${Number(order.total || 0).toFixed(2)}`;
  const trackUrl = orderTrackUrl(order.reference, env.CLIENT_ORIGIN);
  if (eventType === "ORDER_PLACED" && recipientType === "RESTAURANT") {
    return [reference, String(order.items?.length || 0), total, env.CLIENT_ORIGIN ? `${env.CLIENT_ORIGIN.replace(/\/+$/, "")}/partner` : ""];
  }
  if (eventType === "ORDER_PLACED") {
    return [reference, restaurantName, total, trackUrl];
  }
  return [reference, restaurantName, eventType.replace(/^ORDER_/, "").replaceAll("_", " ").toLowerCase(), trackUrl];
}

function buildTemplatePayload({ recipient, templateName, language = "en_US", parameters = [] }) {
  const phone = normalizeWhatsappPhone(recipient);
  if (!phone) {
    const error = new Error("A valid WhatsApp recipient is required.");
    error.status = 400;
    error.expose = true;
    throw error;
  }
  if (!templateName || templateName.length > 128) {
    const error = new Error("A valid WhatsApp template name is required.");
    error.status = 400;
    error.expose = true;
    throw error;
  }
  const bodyParameters = parameters.slice(0, 10).map((text) => ({
    type: "text",
    text: String(text ?? "").slice(0, 1024)
  }));
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: phone.slice(1),
    type: "template",
    template: {
      name: templateName,
      language: { code: language },
      components: bodyParameters.length
        ? [{ type: "body", parameters: bodyParameters }]
        : []
    }
  };
}

module.exports = {
  DEFAULT_TEMPLATE_NAMES,
  templateNameForEvent,
  templateLanguage,
  orderTemplateParameters,
  buildTemplatePayload
};
