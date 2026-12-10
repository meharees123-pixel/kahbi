const test = require("node:test");
const assert = require("node:assert/strict");
const {
  nextPolicyVersion,
  noteSearchTerms,
  pagination,
  policyAudience,
  policyAudienceFilter,
  validateAttachment,
  validateAttachments
} = require("../src/admin-operations");

test("policy versions increment their minor component and reject malformed values", () => {
  assert.equal(nextPolicyVersion("1.9"), "1.10");
  assert.equal(nextPolicyVersion("12.0"), "12.1");
  assert.throws(() => nextPolicyVersion("latest"), /major\.minor/);
});

test("policy audience defaults to global and validates selected and future targets", async () => {
  const restaurantId = "507f1f77bcf86cd799439011";
  const Restaurant = { countDocuments: async ({ _id }) => _id.$in.length };

  assert.deepEqual(await policyAudience({ body: {} }, Restaurant), {
    targetScope: "GLOBAL",
    targetRestaurantIds: [],
    applyToFutureRestaurants: false
  });
  assert.deepEqual(await policyAudience({
    body: { targetScope: "SELECTED", targetRestaurantIds: [restaurantId], applyToFutureRestaurants: true }
  }, Restaurant), {
    targetScope: "SELECTED",
    targetRestaurantIds: [restaurantId],
    applyToFutureRestaurants: true
  });
  await assert.rejects(policyAudience({
    body: { targetScope: "SELECTED", targetRestaurantIds: [] }
  }, Restaurant), /at least one restaurant/);
  const createdAt = new Date("2026-01-01T00:00:00Z");
  assert.deepEqual(policyAudienceFilter(restaurantId, createdAt), {
    $or: [
      { targetScope: { $exists: false } },
      { targetScope: "GLOBAL" },
      { targetScope: "SELECTED", targetRestaurantIds: restaurantId },
      { applyToFutureRestaurants: true, publishedAt: { $lt: createdAt } }
    ]
  });
});

test("support pagination uses bounded page sizes and returns a skip offset", () => {
  assert.deepEqual(pagination({ page: "3", limit: "50" }), { page: 3, limit: 50, skip: 100 });
  assert.deepEqual(pagination({ page: "-1", limit: "500" }), { page: 1, limit: 100, skip: 0 });
});

test("admin note search expands natural-language category terms locally", () => {
  const paymentTerms = noteSearchTerms("show payment related notes");
  assert.ok(paymentTerms.includes("payment"));
  assert.ok(paymentTerms.includes("payout"));
  assert.ok(paymentTerms.includes("settlement"));
  assert.ok(!paymentTerms.includes("show"));

  const complaintTerms = noteSearchTerms("show restaurant complaints");
  assert.ok(complaintTerms.includes("complaint"));
  assert.ok(complaintTerms.includes("feedback"));
});

test("support attachments must have an allowed MIME type and matching file signature", () => {
  assert.doesNotThrow(() => validateAttachment({
    mimetype: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\n")
  }));
  assert.throws(() => validateAttachment({
    mimetype: "application/pdf",
    buffer: Buffer.from("<html>not a PDF</html>")
  }), /valid PDF/);
  assert.throws(() => validateAttachment({
    mimetype: "text/plain",
    buffer: Buffer.from([0, 1, 2])
  }), /valid PDF/);
});

test("support attachments have a combined per-message size limit", () => {
  assert.throws(() => validateAttachments([
    { size: 6 * 1024 * 1024 },
    { size: 5 * 1024 * 1024 }
  ]), /total 10 MB/);
});
