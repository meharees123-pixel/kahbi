const SENSITIVE_FIELD = /(password|token|secret|authorization|cookie|api.?key|otp|recovery|credential|imageData|base64|attachment|uploadedFile|fileData)/i;
const AI_PATHS = new Map([
  ["/api/ai/food-assistant", "food_assistant"],
  ["/api/ai/search/suggestions", "search_assistant"],
  ["/api/public/marketplace-chat", "marketplace_assistant"],
  ["/api/public/marketplace-chat/search", "marketplace_faq_search"]
]);
const lastUnavailableWarnings = new Map();

function safeValue(value, depth = 0) {
  if (depth > 5) return "[truncated]";
  if (Buffer.isBuffer(value)) return "[binary omitted]";
  if (value instanceof Date) return value.toISOString();
  if (typeof value?.toHexString === "function") return value.toHexString();
  if (Array.isArray(value)) return value.slice(0, 30).map((entry) => safeValue(entry, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).slice(0, 80).map(([key, entry]) => [
      key,
      SENSITIVE_FIELD.test(key) ? "[REDACTED]" : safeValue(entry, depth + 1)
    ]));
  }
  if (typeof value === "string") return value.length > 2000 ? `${value.slice(0, 2000)}…` : value;
  return value;
}

function safeText(value, limit = 5000) {
  const text = typeof value === "string" ? value : JSON.stringify(safeValue(value));
  return String(text || "").slice(0, limit);
}

function boundedValue(value, limit = 10000) {
  const serialized = JSON.stringify(safeValue(value)) || "{}";
  if (serialized.length > limit) return serialized.slice(0, limit);
  return JSON.parse(serialized);
}

function requestModule(path) {
  const segments = String(path || "").split("/").filter(Boolean);
  if (segments[0] === "api") segments.shift();
  return (segments[0] || "api").slice(0, 80);
}

function requestHeaders(req) {
  const headers = {};
  for (const name of ["accept", "content-type", "x-request-id"]) {
    const value = req.get(name);
    if (value) headers[name] = String(value).slice(0, 300);
  }
  return headers;
}

function requestIp(req) {
  return String(req.ip || req.socket?.remoteAddress || "").slice(0, 100);
}

function deviceType(userAgent) {
  if (!userAgent) return "UNKNOWN";
  if (/bot|crawler|spider/i.test(userAgent)) return "BOT";
  if (/mobile|android|iphone|ipad/i.test(userAgent)) return "MOBILE";
  return "DESKTOP";
}

function logFailure(logger, name, error) {
  logger.error(`Could not persist ${name}.`, {
    errorName: error?.name || "Error",
    errorCode: error?.code || ""
  });
}

function modelAvailable(model, name, logger) {
  if (!model.db || model.db.readyState === 1) return true;
  const now = Date.now();
  if (now - (lastUnavailableWarnings.get(name) || 0) > 60_000) {
    lastUnavailableWarnings.set(name, now);
    logger.error("Observability record was skipped because MongoDB is unavailable.", { model: name });
  }
  return false;
}

function scheduleWrite(model, record, logger, name) {
  if (!modelAvailable(model, name, logger)) return;
  setImmediate(() => {
    model.create(record).catch((error) => logFailure(logger, name, error));
  });
}

function recordBackgroundError(ErrorLog, error, { module = "background", endpoint = "", logger = console } = {}) {
  if (!modelAvailable(ErrorLog, "background error log", logger)) return;
  const record = {
    timestamp: new Date(),
    errorMessage: safeText(error?.message || error?.name || "Background job failed.", 2000),
    errorStack: safeText(error?.stack || "", 12000),
    module: String(module).slice(0, 80),
    endpoint: String(endpoint).slice(0, 300),
    severity: "ERROR",
    statusCode: 500,
    fixed: false
  };
  setImmediate(() => {
    ErrorLog.create(record).catch((writeError) => logFailure(logger, "background error log", writeError));
  });
}

function aiQuestion(req) {
  if (typeof req.body?.query === "string") return req.body.query;
  if (typeof req.query?.q === "string") return req.query.q;
  const messages = req.body?.messages;
  if (Array.isArray(messages)) {
    const lastUserMessage = messages.slice().reverse().find((message) => message?.role === "user");
    return typeof lastUserMessage?.content === "string" ? lastUserMessage.content : "";
  }
  return "";
}

function aiResponseText(body) {
  if (typeof body === "string") return body;
  if (!body || typeof body !== "object") return "";
  for (const key of ["reply", "answer", "response", "message", "text"]) {
    if (typeof body[key] === "string") return body[key];
  }
  const results = Array.isArray(body.results) ? body.results : Array.isArray(body.suggestions) ? body.suggestions : [];
  if (results.length) {
    return results.slice(0, 10).map((result) =>
      result?.title || result?.item?.name || result?.name || result?.restaurant?.name || ""
    ).filter(Boolean).join("; ");
  }
  return "";
}

function aiResultCount(body) {
  if (!body || typeof body !== "object") return 0;
  for (const key of ["results", "suggestions", "restaurants", "items", "recommendations"]) {
    if (Array.isArray(body[key])) return body[key].length;
  }
  return 0;
}

function securityEventType(req, status) {
  if (/\/auth\/.*login/.test(req.path) && status === 401) return "FAILED_LOGIN_ATTEMPT";
  if (status === 429) return "SUSPICIOUS_ACTIVITY";
  if (/\/restaurant-recovery\/(login-id|password)\/request$/.test(req.path)) return "PASSWORD_RESET_REQUEST";
  if (/\/customer-phone\/verify$/.test(req.path)) return "OTP_VERIFICATION";
  if (req.get("authorization")) return "JWT_VALIDATION_FAILURE";
  return status === 403 ? "PERMISSION_DENIED" : "UNAUTHORIZED_ACCESS";
}

function createHistoryMiddleware({
  ErrorLog,
  SecurityLog,
  UserActivity,
  AIChatHistory,
  logger = console,
  now = () => new Date()
}) {
  return function historyMiddleware(req, res, next) {
    if (!req.path.startsWith("/api/")) return next();
    const startedAt = Date.now();
    const aiFeature = AI_PATHS.get(req.path);
    const originalJson = res.json;
    res.json = function captureResponse(body) {
      res.locals.historyResponse = body;
      return originalJson.call(this, body);
    };

    res.once("finish", () => {
      const completedAt = now();
      const user = req.user || null;
      const status = res.statusCode;
      const base = {
        timestamp: completedAt,
        userId: user?._id || null,
        restaurantId: user?.restaurantId || null,
        ipAddress: requestIp(req),
        userAgent: String(req.get("user-agent") || "").slice(0, 500)
      };
      const errorDetails = res.locals.historyError || {};
      if (status >= 400) {
        const message = errorDetails.message ||
          (typeof res.locals.historyResponse?.error === "string" ? res.locals.historyResponse.error : "") ||
          aiResponseText(res.locals.historyResponse) ||
          `HTTP ${status}`;
        scheduleWrite(ErrorLog, {
          ...base,
          errorMessage: safeText(message, 2000),
          errorStack: safeText(errorDetails.stack || "", 12000),
          module: requestModule(req.path),
          endpoint: `${req.method} ${req.originalUrl}`.slice(0, 300),
          requestBody: boundedValue(req.body || {}),
          queryParams: boundedValue(req.query || {}, 3000),
          headers: requestHeaders(req),
          severity: status >= 500 ? "ERROR" : "WARNING",
          statusCode: status,
          fixed: false
        }, logger, "error log");
      }

      const securityRequest = req.method === "POST" && (
        /\/restaurant-recovery\/(login-id|password)\/request$/.test(req.path) ||
        /\/customer-phone\/verify$/.test(req.path)
      );
      if (status === 401 || status === 403 || status === 429 || securityRequest) {
        scheduleWrite(SecurityLog, {
          ...base,
          userRole: user?.role || "GUEST",
          endpoint: `${req.method} ${req.originalUrl}`.slice(0, 300),
          statusCode: status,
          eventType: securityEventType(req, status),
          details: { module: requestModule(req.path), requestId: res.locals.requestId || "" }
        }, logger, "security log");
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        scheduleWrite(UserActivity, {
          ...base,
          userRole: user?.role || "GUEST",
          userName: user?.name || "",
          action: `${req.method} ${req.path}`.slice(0, 120),
          module: requestModule(req.path),
          details: {
            body: boundedValue(req.body || {}),
            statusCode: status,
            durationMs: Math.max(0, Date.now() - startedAt)
          },
          status: status >= 400 ? "FAILED" : "SUCCESS",
          requestMethod: req.method,
          requestUrl: req.originalUrl.slice(0, 300)
        }, logger, "user activity");
      }

      if (aiFeature) {
        const response = res.locals.historyResponse;
        const firstResult = response?.suggestions?.[0] || response?.recommendations?.[0] || response?.results?.[0] || {};
        scheduleWrite(AIChatHistory, {
          ...base,
          feature: aiFeature,
          userQuestion: safeText(aiQuestion(req), 2000),
          aiResponse: safeText(aiResponseText(response), 5000),
          intent: safeText(response?.intent?.type || response?.searchIntent?.type || response?.intent || req.body?.intent || "", 120),
          confidence: Number.isFinite(Number(response?.confidence ?? response?.searchIntent?.confidence))
            ? Math.max(0, Math.min(1, Number(response?.confidence ?? response?.searchIntent?.confidence)))
            : null,
          responseTime: Math.max(0, Date.now() - startedAt),
          matchingRestaurant: safeText(response?.restaurantName || firstResult?.restaurant?.name || firstResult?.restaurantName || "", 200),
          matchingMenuItem: safeText(response?.menuItemName || firstResult?.item?.name || firstResult?.name || "", 200),
          resultCount: aiResultCount(response),
          success: status < 400,
          feedback: "",
          tokensUsed: Math.max(0, Number(req.aiTokensUsed) || 0)
        }, logger, "AI chat history");
      }
    });
    next();
  };
}

module.exports = {
  createHistoryMiddleware,
  deviceType,
  boundedValue,
  modelAvailable,
  recordBackgroundError,
  requestModule,
  safeText,
  safeValue
};
