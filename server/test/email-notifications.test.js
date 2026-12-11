const test = require("node:test");
const assert = require("node:assert/strict");
const { renderEmail } = require("../src/email-templates");
const { auditNotificationCategory, createEmailNotificationService, emailConfiguration } = require("../src/email-notifications");
const { createAuditWriter } = require("../src/services");
const { changedEmailFields, emailEventKey, adminNotificationEmail, maskLoginIdentifier, RESTAURANT_FIELD_LABELS, MENU_FIELD_LABELS } = require("../src/app");

function fakeModel(currentTime) {
  const records = [];
  return {
    records,
    async updateOne(filter, update) {
      if (filter._id) {
        const record = records.find((entry) => String(entry._id) === String(filter._id) && entry.status === filter.status);
        if (!record) return { matchedCount: 0 };
        Object.assign(record, update.$set);
        return { matchedCount: 1 };
      }
      if (records.some((entry) => entry.eventKey === filter.eventKey)) return { upsertedCount: 0 };
      records.push({
        _id: `notification-${records.length + 1}`,
        createdAt: currentTime(),
        ...update.$setOnInsert
      });
      return { upsertedCount: 1 };
    },
    async findOneAndUpdate(_filter, update) {
      const current = currentTime();
      const record = records.find((entry) =>
        (entry.status === "QUEUED" && entry.nextAttemptAt <= current) ||
        (entry.status === "SENDING" && entry.lockUntil <= current)
      );
      if (!record) return null;
      Object.assign(record, update.$set);
      record.attempts += update.$inc.attempts;
      return { ...record };
    }
  };
}

const smtpEnv = {
  SMTP_HOST: "smtp.example.test",
  SMTP_PORT: "587",
  SMTP_SECURE: "false",
  SMTP_USER: "smtp-user",
  SMTP_PASS: "smtp-password",
  EMAIL_FROM: "notifications@example.test",
  EMAIL_FROM_NAME: "KABHI"
};

test("email templates escape user content and keep header values on one line", () => {
  const message = renderEmail("PARTNER_REGISTRATION_SUBMITTED", {
    restaurantName: "<img src=x>\r\nBcc: attacker@example.test",
    ownerName: "<script>alert(1)</script>",
    email: "owner@example.test",
    dashboardUrl: "https://example.test/admin?name=<script>"
  });
  assert.equal(message.subject.includes("\r"), false);
  assert.equal(message.subject.includes("\n"), false);
  assert.match(message.html, /&lt;img src=x&gt;/);
  assert.match(message.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.equal(message.html.includes("<script>"), false);
  assert.match(message.text, /requires review/);
});

test("administrative audit email includes standard event context and escapes action details", async () => {
  const time = new Date("2026-10-29T10:00:00.000Z");
  const model = fakeModel(() => time);
  const sent = [];
  const service = createEmailNotificationService({
    model,
    env: { ...smtpEnv, ADMIN_NOTIFICATION_EMAIL: "admin@example.test", NODE_ENV: "production" },
    now: () => time,
    sendMail: async (message) => {
      sent.push(message);
      return { messageId: "audit-message" };
    },
    logger: { warn() {}, error() {} }
  });

  assert.equal(await service.enqueueAuditNotification({
    audit: {
      _id: "audit-123",
      action: "POLICY_CREATED",
      entity: "Policy",
      entityId: "policy-456",
      details: { title: "<script>alert(1)</script>", version: "1.0" },
      createdAt: time
    },
    user: { name: "Admin One", email: "admin-user@example.test", phone: "+974 5555 1234", role: "ADMIN" },
    context: { ipAddress: "192.0.2.10", requestId: "request-123" }
  }), true);
  await new Promise(setImmediate);
  await service.processPending();

  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "admin@example.test");
  assert.match(sent[0].subject, /POLICY_CREATED/);
  assert.match(sent[0].text, /User Name: Admin One/);
  assert.match(sent[0].text, /IP Address: 192\.0\.2\.10/);
  assert.match(sent[0].text, /Environment: production/);
  assert.match(sent[0].html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.equal(sent[0].html.includes("<script>"), false);
});

test("audit email preferences suppress disabled categories and existing direct-email events", async () => {
  const time = new Date("2026-10-29T10:00:00.000Z");
  const model = fakeModel(() => time);
  const service = createEmailNotificationService({
    model,
    env: { ...smtpEnv, ADMIN_NOTIFICATION_EMAIL: "admin@example.test", NOTIFY_POLICY_EVENTS: "false" },
    now: () => time,
    sendMail: async () => ({ messageId: "unused" }),
    logger: { warn() {}, error() {} }
  });
  const audit = { _id: "audit-1", action: "POLICY_CREATED", details: {}, createdAt: time };
  assert.equal(await service.enqueueAuditNotification({ audit }), false);
  assert.equal(await service.enqueueAuditNotification({
    audit: { ...audit, _id: "audit-2", action: "PARTNER_REGISTRATION_SUBMITTED" }
  }), false);
  assert.equal(await service.enqueueAuditNotification({
    audit: { ...audit, _id: "audit-3", action: "SUPPORT_TICKET_REPLIED" },
    user: { role: "RESTAURANT_OWNER" }
  }), false);
  assert.equal(await service.enqueue({
    eventKey: "policy-published:policy-4",
    eventType: "POLICY_PUBLISHED",
    recipient: "restaurant@example.test",
    data: { restaurantName: "Pearl Garden", policyTitle: "Food Safety" }
  }), false);
  assert.equal(model.records.length, 0);
});

test("audit notification categories cover order, finance, and security actions", () => {
  assert.equal(auditNotificationCategory("ORDER_CREATED", "CUSTOMER"), "order");
  assert.equal(auditNotificationCategory("BILLING_TRANSACTION_RECORDED", "SYSTEM"), "financial");
  assert.equal(auditNotificationCategory("LOGIN", "ADMIN"), "security");
  assert.equal(auditNotificationCategory("LOGIN", "RESTAURANT_OWNER"), null);
  assert.equal(auditNotificationCategory("ADMIN_PERMISSION_DENIED", "RESTAURANT_OWNER"), "security");
  assert.equal(auditNotificationCategory("POLICY_ACCEPTED", "RESTAURANT_OWNER"), "policy");
  assert.equal(auditNotificationCategory("SUPPORT_TICKET_ASSIGNED", "ADMIN"), "support");
  assert.equal(auditNotificationCategory("RESTAURANT_REVIEWED", "ADMIN"), "restaurant");
  assert.equal(auditNotificationCategory("CUSTOMER_ADDRESS_UPDATED", "CUSTOMER"), "user");
  assert.equal(auditNotificationCategory("MENU_BULK_IMPORT", "RESTAURANT_OWNER"), null);
});

test("audit writes enqueue one email event with request context after persistence", async () => {
  const calls = [];
  const user = { _id: "user-1", role: "ADMIN" };
  const context = { ipAddress: "192.0.2.10", requestId: "request-1" };
  const writeAudit = createAuditWriter({
    AuditLogModel: {
      async create(record) {
        return { ...record, _id: "audit-1", createdAt: new Date("2026-10-29T10:00:00Z") };
      }
    },
    emailNotificationService: {
      async enqueueAuditNotification(event) {
        calls.push(event);
      }
    },
    getRequestContext: () => context
  });

  const audit = await writeAudit({ user, action: "POLICY_CREATED", entity: "Policy", entityId: "policy-1" });

  assert.equal(audit._id, "audit-1");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].audit.action, "POLICY_CREATED");
  assert.equal(calls[0].user, user);
  assert.equal(calls[0].context, context);
});

test("failed admin login alerts deduplicate by source and 15-minute window", async () => {
  const time = new Date("2026-10-29T10:00:00.000Z");
  const model = fakeModel(() => time);
  const service = createEmailNotificationService({
    model,
    env: { ...smtpEnv, ADMIN_NOTIFICATION_EMAIL: "admin@example.test" },
    now: () => time,
    sendMail: async () => ({ messageId: "login-failed" }),
    logger: { warn() {}, error() {} }
  });
  const audit = { action: "ADMIN_LOGIN_FAILED", details: { identifier: "a***@example.test" }, createdAt: time };

  assert.equal(await service.enqueueAuditNotification({
    audit: { ...audit, _id: "failed-1" },
    context: { ipAddress: "192.0.2.10" }
  }), true);
  assert.equal(await service.enqueueAuditNotification({
    audit: { ...audit, _id: "failed-2" },
    context: { ipAddress: "192.0.2.10" }
  }), false);
  assert.equal(await service.enqueueAuditNotification({
    audit: { ...audit, _id: "denied-1", action: "ADMIN_PERMISSION_DENIED" },
    context: { ipAddress: "192.0.2.10" }
  }), true);
  assert.equal(model.records.length, 2);
});

test("admin login identifiers are masked before they enter the audit event", () => {
  assert.equal(maskLoginIdentifier("admin@example.test"), "a***@example.test");
  assert.equal(maskLoginIdentifier("+974 5555 1234"), "***34");
  assert.equal(maskLoginIdentifier(""), "Not provided");
});

test("approval and rejection use saved statuses, include reasons, and omit activation tokens", () => {
  const approval = renderEmail("PARTNER_REGISTRATION_APPROVED", {
    restaurantName: "Pearl Garden",
    status: "APPROVED",
    restaurantStatus: "PENDING_REVIEW"
  });
  assert.match(approval.text, /Application status: APPROVED/);
  assert.match(approval.text, /Restaurant setup status: PENDING_REVIEW/);
  assert.equal(approval.text.includes("token"), false);

  const rejection = renderEmail("PARTNER_REGISTRATION_REJECTED", {
    restaurantName: "Pearl Garden",
    status: "REJECTED",
    reason: "Please correct the business address."
  });
  assert.match(rejection.text, /Please correct the business address/);
});

test("the outbox deduplicates event keys and delivers with configured sender", async () => {
  let time = new Date("2026-10-29T10:00:00.000Z");
  const model = fakeModel(() => time);
  const sent = [];
  const historyRecords = [];
  const service = createEmailNotificationService({
    model,
    historyModel: {
      async updateOne(filter, update) {
        let record = historyRecords.find((entry) => entry.eventKey === filter.eventKey);
        if (!record) {
          record = { ...update.$setOnInsert };
          historyRecords.push(record);
        }
        Object.assign(record, update.$set);
      }
    },
    env: smtpEnv,
    now: () => time,
    sendMail: async (message) => {
      sent.push(message);
      return { messageId: "provider-message-id" };
    },
    logger: { warn() {}, error() {} }
  });
  const notification = {
    eventKey: "registration:123",
    eventType: "PARTNER_REGISTRATION_SUBMITTED",
    recipient: "admin@example.test",
    data: { restaurantName: "Pearl Garden", status: "PENDING_VERIFICATION" }
  };
  assert.equal(await service.enqueue(notification), true);
  assert.equal(await service.enqueue(notification), false);
  await new Promise(setImmediate);
  await service.processPending();

  assert.equal(model.records.length, 1);
  assert.equal(model.records[0].status, "SENT");
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "admin@example.test");
  assert.equal(sent[0].from.address, "notifications@example.test");
  assert.match(sent[0].messageId, /@kahbi/);
  assert.match(sent[0].text, /Environment: development/);
  assert.match(sent[0].text, /IP Address: Not available/);
  assert.equal(historyRecords.length, 1);
  assert.equal(historyRecords[0].status, "SENT");
  assert.equal(historyRecords[0].recipient, "admin@example.test");
  assert.match(historyRecords[0].emailBody, /Pearl Garden/);
});

test("SMTP failures remain queued for retry and never escape the business caller", async () => {
  let time = new Date("2026-10-29T10:00:00.000Z");
  const model = fakeModel(() => time);
  let attempts = 0;
  const logs = [];
  const service = createEmailNotificationService({
    model,
    env: smtpEnv,
    now: () => time,
    sendMail: async () => {
      attempts += 1;
      if (attempts === 1) {
        const error = new Error("SMTP unavailable");
        error.code = "ECONNECTION";
        throw error;
      }
      return { messageId: "sent-after-retry" };
    },
    logger: { warn() {}, error: (...args) => logs.push(args) }
  });

  assert.equal(await service.enqueue({
    eventKey: "menu:456",
    eventType: "MENU_UPDATED",
    recipient: "admin@example.test",
    data: { restaurantName: "Pearl Garden", action: "Added", itemName: "Machboos" }
  }), true);
  await new Promise(setImmediate);
  assert.equal(model.records[0].status, "QUEUED");
  assert.equal(model.records[0].attempts, 1);
  assert.equal(logs.filter(([message]) => message === "Email notification delivery failed.").length, 1);

  time = new Date(time.getTime() + 60_000);
  await service.processPending();
  assert.equal(model.records[0].status, "SENT");
  assert.equal(model.records[0].attempts, 2);
});

test("missing recipient is logged without enqueueing an outbox record", async () => {
  const model = fakeModel(() => new Date());
  const warnings = [];
  const service = createEmailNotificationService({
    model,
    logger: { warn: (...args) => warnings.push(args), error() {} }
  });
  assert.equal(await service.enqueue({
    eventKey: "approval:789",
    eventType: "PARTNER_REGISTRATION_APPROVED",
    recipient: "",
    data: { restaurantName: "Pearl Garden" }
  }), false);
  assert.equal(model.records.length, 0);
  assert.equal(warnings.length, 1);
});

test("restaurant registration sends an admin notification to kabhioffical92@gmail.com with details and dashboard link", () => {
  const email = renderEmail("PARTNER_REGISTRATION_SUBMITTED", {
    restaurantName: "Doha Bistro",
    ownerName: "Tariq Ali",
    email: "tariq@example.test",
    date: new Date("2026-10-29T12:00:00Z"),
    status: "PENDING_VERIFICATION",
    registrationId: "KBR-2026-1234",
    dashboardUrl: "http://localhost:4200"
  });
  assert.equal(adminNotificationEmail(), "kabhioffical92@gmail.com");
  assert.match(email.subject, /\[KABHI\] Restaurant application: Doha Bistro/);
  assert.match(email.text, /A new restaurant application requires review/);
  assert.match(email.text, /Restaurant: Doha Bistro/);
  assert.match(email.text, /Owner: Tariq Ali/);
  assert.match(email.text, /Registered email: tariq@example.test/);
  assert.match(email.text, /Approval status: PENDING_VERIFICATION/);
  assert.match(email.text, /Registration ID: KBR-2026-1234/);
  assert.match(email.text, /Admin dashboard: http:\/\/localhost:4200/);
});

test("admin approval of restaurant status clearly states approval, status, date, and next steps", () => {
  const approval = renderEmail("RESTAURANT_STATUS_CHANGED", {
    restaurantName: "Doha Bistro",
    status: "APPROVED",
    previousStatus: "PENDING_REVIEW",
    date: new Date("2026-10-29T12:00:00Z")
  });
  assert.match(approval.subject, /\[KABHI\] Doha Bistro approved/);
  assert.match(approval.text, /The restaurant Doha Bistro has been approved/);
  assert.match(approval.text, /Approval status: APPROVED/);
  assert.match(approval.text, /Next steps:/);
});

test("admin rejection clearly states rejection, status, date, and instructions", () => {
  const rejection = renderEmail("RESTAURANT_STATUS_CHANGED", {
    restaurantName: "Doha Bistro",
    status: "REJECTED",
    previousStatus: "PENDING_REVIEW",
    reason: "Incomplete municipal license documents",
    date: new Date("2026-10-29T12:00:00Z")
  });
  assert.match(rejection.subject, /\[KABHI\] Doha Bistro rejected/);
  assert.match(rejection.text, /The application for Doha Bistro has been rejected/);
  assert.match(rejection.text, /Current status: REJECTED/);
  assert.match(rejection.text, /Reason: Incomplete municipal license documents/);
  assert.match(rejection.text, /Contact KABHI support/);
});

test("menu item addition, update, and deletion notify the admin with proper action and item name", () => {
  const added = renderEmail("MENU_UPDATED", {
    restaurantName: "Doha Bistro",
    actor: "Chef Omar",
    date: new Date(),
    action: "Added",
    itemName: "Biryani"
  });
  assert.match(added.subject, /\[KABHI\] Doha Bistro menu update/);
  assert.match(added.text, /Action: Added/);
  assert.match(added.text, /Menu item: Biryani/);

  const updated = renderEmail("MENU_UPDATED", {
    restaurantName: "Doha Bistro",
    actor: "Chef Omar",
    date: new Date(),
    action: "Updated",
    itemName: "Biryani",
    changes: [{ label: "Price (QAR)", previous: 45, next: 50 }]
  });
  assert.match(updated.text, /Action: Updated/);
  assert.match(updated.text, /Price \(QAR\): 45 → 50/);

  const removed = renderEmail("MENU_UPDATED", {
    restaurantName: "Doha Bistro",
    actor: "Chef Omar",
    date: new Date(),
    action: "Removed",
    itemName: "Biryani"
  });
  assert.match(removed.text, /Action: Removed/);
  assert.match(removed.text, /Menu item: Biryani/);
  assert.match(removed.text, /Event Type: MENU_UPDATED/);
  assert.match(removed.text, /IP Address: Not provided/);
});

test("delivery-radius changes produce dedicated subject and template heading", () => {
  const email = renderEmail("RESTAURANT_UPDATED", {
    restaurantName: "Al Mourjan",
    actor: "Restaurant Owner",
    date: new Date(),
    changes: [{ label: "Delivery radius (km)", previous: 10, next: 20 }]
  });
  assert.match(email.subject, /\[KABHI\] Al Mourjan delivery radius updated/);
  assert.match(email.text, /Delivery radius \(km\): 10 → 20/);

  const dedicated = renderEmail("DELIVERY_RADIUS_UPDATED", {
    restaurantName: "Al Mourjan",
    actor: "Restaurant Owner",
    date: new Date(),
    previousRadius: 10,
    radius: 20
  });
  assert.match(dedicated.subject, /\[KABHI\] Al Mourjan delivery radius updated/);
  assert.match(dedicated.text, /10 km → 20 km/);
});

test("changedEmailFields produces human-readable diffs with friendly labels and ignores unchanged values", () => {
  const before = { serviceRadiusKm: 10, minOrder: 25, cuisine: ["Qatari"] };
  const after = { serviceRadiusKm: 15, minOrder: 25, cuisine: ["Qatari", "Arabic"] };
  const changes = changedEmailFields(before, after, ["serviceRadiusKm", "minOrder", "cuisine"], RESTAURANT_FIELD_LABELS);
  assert.equal(changes.length, 2);
  assert.equal(changes[0].label, "Delivery radius (km)");
  assert.equal(changes[0].previous, 10);
  assert.equal(changes[0].next, 15);
  assert.equal(changes[1].label, "Cuisine");

  const unchanged = changedEmailFields(before, { ...before }, ["serviceRadiusKm", "minOrder", "cuisine"], RESTAURANT_FIELD_LABELS);
  assert.equal(unchanged.length, 0);
});

test("Gmail app password whitespace is stripped automatically", () => {
  const config = emailConfiguration({
    SMTP_HOST: "smtp.gmail.com",
    SMTP_PORT: "587",
    SMTP_USER: "kabhioffical92@gmail.com",
    SMTP_PASS: "qadl jvfi qapm kcxz",
    EMAIL_FROM: "kabhioffical92@gmail.com"
  });
  assert.equal(config.auth.pass, "qadljvfiqapmkcxz");
});

test("SMTP sender accepts a display name and address in EMAIL_FROM", () => {
  const config = emailConfiguration({
    SMTP_HOST: "smtp.example.com",
    SMTP_PORT: "587",
    SMTP_USER: "smtp-user",
    SMTP_PASS: "secret123",
    EMAIL_FROM: "KABHI <notifications@example.test>"
  });
  assert.deepEqual(config.from, { name: "KABHI", address: "notifications@example.test" });
});

test("emailConfiguration falls back to SMTP_USER or ADMIN_NOTIFICATION_EMAIL if EMAIL_FROM is omitted", () => {
  const config = emailConfiguration({
    SMTP_HOST: "smtp.example.com",
    SMTP_PORT: "587",
    SMTP_USER: "kabhioffical92@gmail.com",
    SMTP_PASS: "secret123"
  });
  assert.equal(config.from.address, "kabhioffical92@gmail.com");
});

test("unconfigured SMTP defers processing without burning attempts", async () => {
  const time = new Date("2026-10-29T10:00:00.000Z");
  const model = fakeModel(() => time);
  const service = createEmailNotificationService({
    model,
    env: {},
    now: () => time,
    logger: { warn() {}, error() {} }
  });
  await service.enqueue({
    eventKey: "pending:123",
    eventType: "PARTNER_REGISTRATION_SUBMITTED",
    recipient: "admin@example.test",
    data: { restaurantName: "Doha Bistro" }
  });
  assert.equal(model.records.length, 1);
  assert.equal(model.records[0].status, "QUEUED");
  assert.equal(model.records[0].attempts, 0);

  const processed = await service.processPending();
  assert.equal(processed, 0);
  assert.equal(model.records[0].status, "QUEUED");
  assert.equal(model.records[0].attempts, 0);
});

test("arbitrary or invalid recipients are rejected and not enqueued", async () => {
  const model = fakeModel(() => new Date());
  const service = createEmailNotificationService({ model, logger: { warn() {}, error() {} } });
  assert.equal(await service.enqueue({ eventKey: "bad:1", eventType: "MENU_UPDATED", recipient: "invalid-email", data: {} }), false);
  assert.equal(await service.enqueue({ eventKey: "bad:2", eventType: "MENU_UPDATED", recipient: "", data: {} }), false);
  assert.equal(await service.enqueue({ eventKey: "bad:3", eventType: "MENU_UPDATED", recipient: null, data: {} }), false);
  assert.equal(model.records.length, 0);
});

test("duplicate events with identical key and payload are idempotent", () => {
  const timestamp = new Date("2026-10-29T12:00:00Z");
  const key1 = emailEventKey("MENU_UPDATED", "item-123", timestamp, { action: "Added", name: "Biryani" });
  const key2 = emailEventKey("MENU_UPDATED", "item-123", timestamp, { action: "Added", name: "Biryani" });
  assert.equal(key1, key2);

  const keyDifferent = emailEventKey("MENU_UPDATED", "item-123", timestamp, { action: "Removed", name: "Biryani" });
  assert.notEqual(key1, keyDifferent);
});
