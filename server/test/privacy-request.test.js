const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const models = require("../src/models");
const { emailNotifications } = require("../src/email-notifications");
const { validatePrivacyRequest } = require("../src/privacy-request");

function startServer(t) {
  const server = app.listen(0, "127.0.0.1");
  return new Promise((resolve) => {
    server.once("listening", () => {
      t.after(() => new Promise((done, reject) => {
        server.close((error) => error ? reject(error) : done());
      }));
      resolve(`http://127.0.0.1:${server.address().port}`);
    });
  });
}

test("privacy request validation accepts a deletion request and rejects incomplete verification", () => {
  const valid = validatePrivacyRequest({
    requestType: "DELETE",
    name: "Customer",
    email: "customer@example.test",
    phone: "",
    accountPhone: "+97455550000",
    details: "Delete my account information.",
    verificationAcknowledged: true
  });
  assert.equal(valid.data.requestType, "DELETE");
  assert.equal(valid.data.accountPhone, "+97455550000");

  assert.match(validatePrivacyRequest({
    requestType: "DELETE",
    name: "Customer",
    email: "customer@example.test",
    details: "Delete my account.",
    verificationAcknowledged: true
  }).error, /phone number/i);
  assert.match(validatePrivacyRequest({
    requestType: "ACCESS",
    name: "Customer",
    email: "customer@example.test",
    details: "Show my information.",
    verificationAcknowledged: false
  }).error, /required fields/i);
});

test("privacy request endpoint persists a request and returns a reference", async (t) => {
  const originalPrivacyCreate = models.PrivacyRequest.create;
  const originalAuditCreate = models.AuditLog.create;
  const originalEnqueue = emailNotifications.enqueue;
  let stored;
  let queuedEvent;

  models.PrivacyRequest.create = async (payload) => {
    stored = payload;
    return {
      _id: "privacy-request-1",
      createdAt: new Date("2026-12-26T08:00:00Z"),
      requestType: payload.requestType,
      toObject: () => payload
    };
  };
  models.AuditLog.create = async (payload) => ({ _id: "audit-1", ...payload });
  emailNotifications.enqueue = async (payload) => {
    queuedEvent = payload.eventType;
    return true;
  };
  t.after(() => {
    models.PrivacyRequest.create = originalPrivacyCreate;
    models.AuditLog.create = originalAuditCreate;
    emailNotifications.enqueue = originalEnqueue;
  });

  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/public/privacy-requests`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      requestType: "DELETE",
      name: "Customer",
      email: "customer@example.test",
      phone: "",
      accountPhone: "+97455550000",
      details: "Delete my account information.",
      verificationAcknowledged: true
    })
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.match(body.requestId, /^KPR-[A-F0-9]{12}$/);
  assert.equal(stored.requestId, body.requestId);
  assert.equal(stored.requestType, "DELETE");
  assert.equal(queuedEvent, "PRIVACY_REQUEST_SUBMITTED");
});
