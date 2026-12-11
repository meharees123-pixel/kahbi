const crypto = require("node:crypto");
const nodemailer = require("nodemailer");
const { EmailNotification, EmailHistory, ErrorLog } = require("./models");
const { renderEmail } = require("./email-templates");
const { currentRequestContext } = require("./request-context");
const { modelAvailable, recordBackgroundError } = require("./history-logging");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_ADMIN_EMAIL = "kabhioffical92@gmail.com";
const NOTIFICATION_PREFERENCE_BY_CATEGORY = {
  restaurant: "NOTIFY_RESTAURANT_EVENTS",
  menu: "NOTIFY_MENU_EVENTS",
  policy: "NOTIFY_POLICY_EVENTS",
  support: "NOTIFY_SUPPORT_EVENTS",
  user: "NOTIFY_USER_EVENTS",
  security: "NOTIFY_SECURITY_EVENTS"
};
const ACTIONS_WITH_EXISTING_ADMIN_EMAIL = new Set([
  "PARTNER_REGISTRATION_SUBMITTED",
  "PARTNER_REGISTRATION_RESUBMITTED",
  "RESTAURANT_PROFILE_UPDATED",
  "RESTAURANT_AVAILABILITY_CHANGED",
  "RESTAURANT_IMAGE_UPDATED",
  "MENU_ITEM_UPDATED",
  "MENU_AVAILABILITY_CHANGED",
  "MENU_ITEM_REMOVED",
  "MENU_ITEM_CREATED",
  "MENU_BULK_IMPORT",
  "MENU_BULK_IMAGES_UPLOADED",
  "SUPPORT_TICKET_CREATED"
]);
const MAX_ATTEMPTS = 6;
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000];
const CLAIM_TIMEOUT_MS = 60_000;

function auditNotificationCategory(action, role) {
  if (!action || ACTIONS_WITH_EXISTING_ADMIN_EMAIL.has(action)) return null;
  if (action === "SUPPORT_TICKET_REPLIED" && String(role || "").startsWith("RESTAURANT_")) return null;
  if (action === "LOGIN") return ["ADMIN", "SUPER_ADMIN"].includes(role) ? "security" : null;
  if (action === "ADMIN_LOGIN_FAILED" || action.startsWith("RESTAURANT_RECOVERY_") ||
      action === "RESTAURANT_PASSWORD_RESET" || action === "CUSTOMER_BYPASS_OTP_LOGIN" ||
      action.startsWith("ADMIN_PERMISSION_")) return "security";
  if (action.startsWith("SUPPORT_TICKET_")) return "support";
  if (action.startsWith("POLICY_")) return "policy";
  if (action.startsWith("MENU_") || action.startsWith("ADMIN_MENU_")) return "menu";
  if (action.startsWith("RESTAURANT_") || action.startsWith("ADMIN_RESTAURANT_") ||
      action.startsWith("PARTNER_REGISTRATION_")) return "restaurant";
  if (action.startsWith("CUSTOMER_")) return "user";
  if (action.startsWith("ORDER_")) return "order";
  if (action === "BILLING_TRANSACTION_RECORDED") return "financial";
  if (action.startsWith("ADMIN_") || action.startsWith("BANNER_") ||
      action.startsWith("PROMOTION_") || action.startsWith("ADVERTISEMENT_") ||
      action.startsWith("WHATSAPP_") || action === "BRAND_LOGO_UPDATED" ||
      action === "CUSTOMER_TERMS_UPDATED") return "admin";
  return null;
}

function notificationPreferenceEnabled(category, env) {
  const preference = NOTIFICATION_PREFERENCE_BY_CATEGORY[category];
  if (!preference) return true;
  return !["false", "0", "off"].includes(String(env[preference] || "").trim().toLowerCase());
}

function emailEventCategory(eventType, data = {}) {
  if (eventType === "ADMIN_AUDIT_EVENT") return data.category;
  if (eventType.startsWith("PARTNER_REGISTRATION_") || eventType.startsWith("RESTAURANT_") ||
      eventType === "DELIVERY_RADIUS_UPDATED") return "restaurant";
  if (eventType.startsWith("MENU_")) return "menu";
  if (eventType.startsWith("POLICY_")) return "policy";
  if (eventType.startsWith("SUPPORT_TICKET_")) return "support";
  return null;
}

function safeAuditDetails(details) {
  const redact = (value) => {
    if (Array.isArray(value)) return value.map(redact);
    if (value instanceof Date) return value.toISOString();
    if (Buffer.isBuffer(value)) return "[binary omitted]";
    if (typeof value?.toHexString === "function") return value.toHexString();
    if (!value || typeof value !== "object") {
      return typeof value === "string" ? value.slice(0, 1000) : value;
    }
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
      key,
      /(password|token|secret|authorization|api.?key|otp|recovery)/i.test(key) ? "[REDACTED]" : redact(entry)
    ]));
  };
  const serialized = JSON.stringify(redact(details || {}));
  return serialized.length > 3000 ? `${serialized.slice(0, 3000)}…` : serialized;
}

function emailConfiguration(env) {
  const port = Number(env.SMTP_PORT || 587);
  const secure = String(env.SMTP_SECURE || (port === 465 ? "true" : "false")).toLowerCase() === "true";
  const configuredFrom = String(env.EMAIL_FROM || env.SMTP_USER || env.ADMIN_NOTIFICATION_EMAIL || "").trim();
  const formattedFrom = /^(.*?)<\s*([^<>]+)\s*>$/.exec(configuredFrom);
  const fromAddress = (formattedFrom ? formattedFrom[2] : configuredFrom).trim();
  const fromName = String(env.EMAIL_FROM_NAME || (formattedFrom && formattedFrom[1]) || "KABHI")
    .replace(/[\r\n\x00-\x1f\x7f]/g, " ").trim();
  let pass = String(env.SMTP_PASS || "").trim();
  if (/^[a-z0-9]{4}(\s+[a-z0-9]{4}){3}$/i.test(pass) || (env.SMTP_HOST && /gmail/i.test(env.SMTP_HOST))) {
    pass = pass.replace(/\s+/g, "");
  }
  if (!env.SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535 ||
      !env.SMTP_USER || !pass || !EMAIL_PATTERN.test(fromAddress) || !fromName) {
    const error = new Error("SMTP email delivery is not fully configured.");
    error.code = "SMTP_NOT_CONFIGURED";
    throw error;
  }
  return {
    host: env.SMTP_HOST,
    port,
    secure,
    auth: { user: env.SMTP_USER, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    from: { name: fromName, address: fromAddress }
  };
}

function createEmailNotificationService({
  model = EmailNotification,
  env = process.env,
  logger = console,
  now = () => new Date(),
  sendMail,
  historyModel = model === EmailNotification ? EmailHistory : null
} = {}) {
  let transport;
  let processing = false;

  function mailSender() {
    if (sendMail) return sendMail;
    const configuration = emailConfiguration(env);
    if (!transport) {
      transport = nodemailer.createTransport({
        host: configuration.host,
        port: configuration.port,
        secure: configuration.secure,
        auth: configuration.auth,
        connectionTimeout: configuration.connectionTimeout,
        greetingTimeout: configuration.greetingTimeout,
        socketTimeout: configuration.socketTimeout
      });
    }
    return (message) => transport.sendMail(message);
  }

  async function recordEmailHistory(notification, status, smtpResponse = "", errorMessage = "") {
    if (!historyModel) return;
    if (!modelAvailable(historyModel, "email history", logger)) return;
    try {
      const context = currentRequestContext();
      await historyModel.updateOne(
        { eventKey: notification.eventKey },
        {
          $set: { status, smtpResponse: String(smtpResponse || "").slice(0, 1000), errorMessage: String(errorMessage || "").slice(0, 1000) },
          $setOnInsert: {
            timestamp: notification.createdAt || now(),
            eventKey: notification.eventKey,
            recipient: notification.recipient,
            cc: [],
            bcc: [],
            subject: notification.subject,
            templateName: notification.eventType,
            emailBody: String(notification.text || "").slice(0, 200000),
            triggeredBy: context.userName || context.userEmail || "SYSTEM",
            module: String(notification.eventType || "email").split("_")[0].toLowerCase()
          }
        },
        { upsert: true, runValidators: true }
      );
    } catch (error) {
      logger.error("Could not record email history.", { errorName: error.name, errorCode: error.code || "" });
    }
  }

  async function enqueue({ eventKey, eventType, restaurantId = null, recipient, data }) {
    if (!notificationPreferenceEnabled(emailEventCategory(eventType, data), env)) return false;
    if (!EMAIL_PATTERN.test(String(recipient || "").trim())) {
      logger.warn("Email notification skipped: no valid stored recipient.", {
        eventType,
        restaurantId: restaurantId ? String(restaurantId) : null
      });
      return false;
    }
    const requestContext = currentRequestContext();
    const emailData = {
      ...data,
      userName: data?.userName || data?.ownerName || data?.actor || data?.name || requestContext.userName || "Not available",
      userEmail: data?.userEmail || data?.email || requestContext.userEmail || "Not available",
      userPhone: data?.userPhone || data?.phone || requestContext.userPhone || "Not available",
      restaurantName: data?.restaurantName || "Not provided",
      timestamp: data?.timestamp || data?.date || now(),
      environment: data?.environment || env.NODE_ENV || "development",
      ipAddress: data?.ipAddress || requestContext.ipAddress || "Not available",
      requestId: data?.requestId || requestContext.requestId || "Not available"
    };
    const { subject, text, html } = renderEmail(eventType, emailData);
    try {
      const result = await model.updateOne(
        { eventKey },
        {
          $setOnInsert: {
            eventKey,
            eventType,
            restaurantId,
            recipient: String(recipient).trim().toLowerCase(),
            subject,
            text,
            html,
            status: "QUEUED",
            attempts: 0,
            nextAttemptAt: now()
          }
        },
        { upsert: true, runValidators: true }
      );
      if (result.upsertedCount) {
        const historyNotification = { eventKey, eventType, recipient: String(recipient).trim().toLowerCase(), subject, text, createdAt: now() };
        setImmediate(async () => {
          await recordEmailHistory(historyNotification, "QUEUED");
          processPending().catch((error) => {
            logger.error("Email notification worker failed.", { errorName: error.name, errorCode: error.code });
          });
        });
      }
      return Boolean(result.upsertedCount);
    } catch (error) {
      logger.error("Could not enqueue email notification.", {
        eventType,
        restaurantId: restaurantId ? String(restaurantId) : null,
        errorName: error.name,
        errorCode: error.code
      });
      return false;
    }
  }

  async function enqueueAuditNotification({ audit, user = null, context = {} }) {
    const action = String(audit?.action || "");
    const category = auditNotificationCategory(action, user?.role || audit?.role);
    if (!category || !notificationPreferenceEnabled(category, env)) return false;

    const eventTime = audit.createdAt || now();
    let eventKey = `audit:${String(audit._id || `${action}:${eventTime.getTime()}`)}`;
    if (action === "ADMIN_LOGIN_FAILED" || action === "ADMIN_PERMISSION_DENIED") {
      const timeBucket = Math.floor(new Date(eventTime).getTime() / (15 * 60 * 1000));
      const source = String(context.ipAddress || "unknown");
      const sourceDigest = crypto.createHash("sha256").update(source).digest("hex").slice(0, 24);
      eventKey = `security:${action.toLowerCase()}:${sourceDigest}:${timeBucket}`;
    }
    const details = audit.details || {};
    return enqueue({
      eventKey,
      eventType: "ADMIN_AUDIT_EVENT",
      restaurantId: details.restaurantId || null,
      recipient: String(env.ADMIN_NOTIFICATION_EMAIL || DEFAULT_ADMIN_EMAIL).trim(),
      data: {
        category,
        auditAction: action,
        entity: audit.entity,
        entityId: audit.entityId,
        userName: user?.name || "Not available",
        userEmail: user?.email || "Not available",
        userPhone: user?.phone || "Not available",
        actorRole: user?.role || audit.role || "SYSTEM",
        restaurantName: details.restaurantName || "",
        timestamp: eventTime,
        actionDetails: safeAuditDetails(details),
        environment: env.NODE_ENV || "development",
        ipAddress: context.ipAddress || "Not available",
        requestId: context.requestId || "Not available"
      }
    });
  }

  async function processPending(limit = 10) {
    if (processing) return 0;
    processing = true;
    let processed = 0;
    try {
      if (!sendMail) {
        try {
          emailConfiguration(env);
        } catch (configError) {
          logger.warn("Email notification processing deferred: SMTP is not configured.", {
            errorCode: configError.code
          });
          return 0;
        }
      }
      for (let index = 0; index < limit; index += 1) {
        const currentTime = now();
        const notification = await model.findOneAndUpdate(
          {
            $or: [
              { status: "QUEUED", nextAttemptAt: { $lte: currentTime } },
              { status: "SENDING", lockUntil: { $lte: currentTime } }
            ]
          },
          {
            $set: { status: "SENDING", lockUntil: new Date(currentTime.getTime() + CLAIM_TIMEOUT_MS) },
            $inc: { attempts: 1 }
          },
          { new: true, sort: { createdAt: 1 } }
        );
        if (!notification) break;
        processed += 1;
        try {
          const configuration = emailConfiguration(env);
          const send = mailSender();
          const result = await send({
            from: configuration.from,
            to: notification.recipient,
            subject: notification.subject,
            text: notification.text,
            html: notification.html,
            messageId: `<${Buffer.from(notification.eventKey).toString("hex").slice(0, 32)}@kahbi.com>`
          });
          await recordEmailHistory(notification, "SENT", result?.response || result?.messageId || "");
          await model.updateOne(
            { _id: notification._id, status: "SENDING" },
            {
              $set: {
                status: "SENT",
                sentAt: now(),
                providerMessageId: String(result?.messageId || "").slice(0, 255),
                lastError: "",
                lockUntil: null
              }
            }
          );
        } catch (error) {
          const failedAt = now();
          const exhausted = notification.attempts >= MAX_ATTEMPTS;
          const delay = RETRY_DELAYS_MS[Math.min(notification.attempts - 1, RETRY_DELAYS_MS.length - 1)];
          await model.updateOne(
            { _id: notification._id, status: "SENDING" },
            {
              $set: {
                status: exhausted ? "FAILED" : "QUEUED",
                nextAttemptAt: new Date(failedAt.getTime() + delay),
                lastError: String(error.code || error.name || "EMAIL_DELIVERY_FAILED").slice(0, 120),
                lockUntil: null
              }
            }
          );
          await recordEmailHistory(notification, exhausted ? "FAILED" : "QUEUED", "", error.code || error.message || error.name || "EMAIL_DELIVERY_FAILED");
          recordBackgroundError(ErrorLog, error, {
            module: "smtp",
            endpoint: notification.eventType,
            logger
          });
          logger.error("Email notification delivery failed.", {
            notificationId: String(notification._id),
            eventType: notification.eventType,
            attempt: notification.attempts,
            willRetry: !exhausted,
            errorCode: error.code || error.name || "EMAIL_DELIVERY_FAILED"
          });
        }
      }
      return processed;
    } finally {
      processing = false;
    }
  }

  function startWorker(intervalMs = 15_000) {
    const timer = setInterval(() => {
      processPending().catch((error) => {
        logger.error("Email notification worker failed.", { errorName: error.name, errorCode: error.code });
      });
    }, intervalMs);
    timer.unref();
    return timer;
  }

  return { enqueue, enqueueAuditNotification, processPending, startWorker };
}

const emailNotifications = createEmailNotificationService();

module.exports = {
  auditNotificationCategory,
  createEmailNotificationService,
  emailEventCategory,
  emailConfiguration,
  emailNotifications,
  MAX_ATTEMPTS
};
