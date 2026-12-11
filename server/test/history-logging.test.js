const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createHistoryMiddleware, boundedValue } = require("../src/history-logging");
const { buildHistoryFilter, qatarDayStart } = require("../src/admin-history");
const { createAuditService } = require("../src/services");
const models = require("../src/models");

function request(path, method = "POST", body = {}) {
  return {
    path,
    method,
    originalUrl: path,
    body,
    query: {},
    ip: "192.0.2.10",
    socket: {},
    user: null,
    get: (name) => name === "user-agent" ? "Test browser" : undefined
  };
}

function response(statusCode = 200) {
  const res = new EventEmitter();
  res.statusCode = statusCode;
  res.locals = { requestId: "request-1" };
  res.json = function json(body) {
    this.body = body;
    return this;
  };
  return res;
}

test("history middleware records HTTP errors, security events, and redacted activity asynchronously", async () => {
  const writes = { errors: [], security: [], activity: [], ai: [] };
  const models = {
    ErrorLog: { create: async (record) => writes.errors.push(record) },
    SecurityLog: { create: async (record) => writes.security.push(record) },
    UserActivity: { create: async (record) => writes.activity.push(record) },
    AIChatHistory: { create: async (record) => writes.ai.push(record) }
  };
  const middleware = createHistoryMiddleware({ ...models, logger: { error() {} } });
  const req = request("/api/admin/restaurants", "POST", { password: "hidden", name: "Test" });
  req.user = { _id: "user-1", role: "ADMIN", name: "Admin" };
  const res = response(403);
  middleware(req, res, () => {});
  res.json({ error: "Forbidden" });
  res.emit("finish");
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(writes.errors.length, 1);
  assert.equal(writes.errors[0].statusCode, 403);
  assert.deepEqual(writes.errors[0].requestBody, { password: "[REDACTED]", name: "Test" });
  assert.equal(writes.security[0].eventType, "PERMISSION_DENIED");
  assert.equal(writes.activity[0].status, "FAILED");
});

test("history middleware captures AI questions, responses, result counts, and token totals", async () => {
  const writes = [];
  const noWrite = { create: async () => {} };
  const middleware = createHistoryMiddleware({
    ErrorLog: noWrite,
    SecurityLog: noWrite,
    UserActivity: noWrite,
    AIChatHistory: { create: async (record) => writes.push(record) },
    logger: { error() {} }
  });
  const req = request("/api/ai/food-assistant", "POST", { query: "Find shawarma" });
  req.aiTokensUsed = 37;
  const res = response();
  middleware(req, res, () => {});
  res.json({ reply: "Try the grill menu.", results: [{ name: "Shawarma" }] });
  res.emit("finish");
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(writes[0].userQuestion, "Find shawarma");
  assert.equal(writes[0].aiResponse, "Try the grill menu.");
  assert.equal(writes[0].resultCount, 1);
  assert.equal(writes[0].tokensUsed, 37);
  assert.equal(writes[0].success, true);

  const searchRequest = request("/api/ai/search/suggestions", "GET", {});
  searchRequest.query = { q: "chicken" };
  const searchResponse = response();
  middleware(searchRequest, searchResponse, () => {});
  searchResponse.json({ suggestions: [{ item: { name: "Chicken Machboos" }, restaurant: { name: "Pearl Grill" } }] });
  searchResponse.emit("finish");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(writes[1].userQuestion, "chicken");
  assert.equal(writes[1].aiResponse, "Chicken Machboos");
  assert.equal(writes[1].matchingRestaurant, "Pearl Grill");
  assert.equal(writes[1].matchingMenuItem, "Chicken Machboos");
});

test("history filters validate date ranges, include the full end date, and escape search terms", () => {
  const result = buildHistoryFilter({
    type: "emails",
    from: "2026-12-01",
    to: "2026-12-02",
    q: "a+b",
    recipient: "admin@example.test",
    status: "FAILED"
  }, { search: ["subject", "recipient"] });

  assert.equal(result.filter.timestamp.$gte.toISOString(), "2026-11-30T21:00:00.000Z");
  assert.equal(result.filter.timestamp.$lte.toISOString(), "2026-12-02T20:59:59.999Z");
  assert.equal(result.filter.$or[0].subject.$regex, "a\\+b");
  assert.equal(result.filter.recipient.$regex, "admin@example\\.test");
  assert.equal(result.filter.status, "FAILED");
  assert.match(buildHistoryFilter({ type: "emails", from: "bad" }, { search: [] }).error, /start date/i);
  assert.match(buildHistoryFilter({ type: "emails", from: "2026-02-31" }, { search: [] }).error, /start date/i);
  assert.equal(qatarDayStart(new Date("2026-12-11T20:04:46.688Z")).toISOString(), "2026-12-10T21:00:00.000Z");
});

test("bounded history values redact secrets and cap serialized payloads", () => {
  assert.deepEqual(boundedValue({ nested: { accessToken: "secret" } }), {
    nested: { accessToken: "[REDACTED]" }
  });
  const value = boundedValue({ data: "x".repeat(20000) }, 100);
  assert.equal(typeof value, "string");
  assert.equal(value.length, 100);
});

test("audit service exposes standard actions and preserves supplied old and new snapshots", async () => {
  const calls = [];
  const service = createAuditService(async (entry) => {
    calls.push(entry);
    return entry;
  });
  await service.logCreate({ entity: "Restaurant", entityId: "restaurant-1" });
  await service.logUpdate({
    entity: "Order",
    entityId: "order-1",
    oldData: { status: "PREPARING" },
    newData: { status: "READY" }
  });
  await service.logFailedAction({ entity: "Order", entityId: "order-1" });

  assert.equal(calls[0].action, "RESTAURANT_CREATED");
  assert.deepEqual(calls[1].oldData, { status: "PREPARING" });
  assert.deepEqual(calls[1].newData, { status: "READY" });
  assert.equal(calls[2].status, "FAILED");
});

test("history models preserve the existing audit collection and declare dedicated retained collections", () => {
  assert.equal(models.AuditLog.collection.name, "auditlogs");
  assert.equal(models.ErrorLog.collection.name, "ErrorLogs");
  assert.equal(models.EmailHistory.collection.name, "EmailHistory");
  assert.equal(models.AIChatHistory.collection.name, "AIChatHistory");
  assert.equal(models.SecurityLog.collection.name, "SecurityLogs");
  assert.equal(models.UserActivity.collection.name, "UserActivityHistory");
});
