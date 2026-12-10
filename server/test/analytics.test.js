const test = require("node:test");
const assert = require("node:assert/strict");
const {
  EVENT_TYPES,
  normalizeAnalyticsConfig,
  normalizeAnalyticsEvent,
  hashAnalyticsUserId,
  classifyDevice
} = require("../src/analytics");

test("normalizes Google Analytics and Tag Manager IDs and supports a GTM ID in the legacy env setting", () => {
  assert.deepEqual(normalizeAnalyticsConfig({
    gaMeasurementId: " G-5PC2KWT8GJ ",
    gtmContainerId: "GTM-P97QK9JL"
  }), {
    gtmContainerId: "GTM-P97QK9JL",
    gaMeasurementId: "G-5PC2KWT8GJ"
  });
  assert.deepEqual(normalizeAnalyticsConfig({ gaMeasurementId: "GTM-P97QK9JL" }), {
    gtmContainerId: "GTM-P97QK9JL",
    gaMeasurementId: ""
  });
  assert.deepEqual(normalizeAnalyticsConfig({
    gaMeasurementId: "not-an-analytics-id",
    gtmContainerId: "also-invalid"
  }), { gtmContainerId: "", gaMeasurementId: "" });
});

test("normalizes only supported analytics events and keeps the safe metadata allowlist", () => {
  const event = normalizeAnalyticsEvent({
    eventType: "page_view",
    sessionId: "7b7ef41b-7ca1-42b0-93de-c514d54647fb",
    page: "/restaurant/abc?email=private@example.com",
    metadata: {
      restaurantId: "restaurant_123",
      resultsCount: 9,
      prompt: "private message",
      email: "private@example.com",
      responseTimeMs: -1
    }
  });

  assert.deepEqual(event, {
    eventType: "page_view",
    sessionId: "7b7ef41b-7ca1-42b0-93de-c514d54647fb",
    page: "/restaurant/abc",
    metadata: { restaurantId: "restaurant_123", resultsCount: 9 }
  });
  assert.equal(normalizeAnalyticsEvent({ eventType: "unknown_event", sessionId: event.sessionId }), null);
  assert.equal(normalizeAnalyticsEvent({ eventType: "page_view", sessionId: "not-a-session" }), null);
  assert.ok(EVENT_TYPES.has("order_completed"));
  assert.deepEqual(normalizeAnalyticsEvent({
    eventType: "policy_response",
    sessionId: event.sessionId,
    metadata: { policyId: "abc123", action: "ACCEPT", language: "ar", privateNote: "not stored" }
  })?.metadata, { policyId: "abc123", action: "ACCEPT", language: "ar" });
});

test("pseudonymizes account identifiers and classifies device headers without storing the raw value", () => {
  const digest = hashAnalyticsUserId("account-123", "test-secret");
  assert.match(digest, /^[a-f\d]{64}$/);
  assert.equal(hashAnalyticsUserId("account-123", "test-secret"), digest);
  assert.notEqual(hashAnalyticsUserId("account-123", "other-secret"), digest);
  assert.deepEqual(classifyDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"), {
    deviceType: "mobile",
    browser: "Safari",
    os: "iOS"
  });
});
