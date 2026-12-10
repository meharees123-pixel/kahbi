const test = require("node:test");
const assert = require("node:assert/strict");
const {
  nextPolicyVersion,
  noteSearchTerms,
  validateAttachment,
  validateAttachments
} = require("../src/admin-operations");

test("policy versions increment their minor component and reject malformed values", () => {
  assert.equal(nextPolicyVersion("1.9"), "1.10");
  assert.equal(nextPolicyVersion("12.0"), "12.1");
  assert.throws(() => nextPolicyVersion("latest"), /major\.minor/);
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
