const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeWhatsappPhone,
  customerPhoneQuery,
  hashOtp,
  matchesOtp,
  encryptWhatsappConfiguration,
  decryptWhatsappConfiguration,
  otpSigningSecret,
  whatsappOtpSigningSecret,
  resolveOtpSigningSecret,
  developmentOtpMode,
  whatsappOtpConfiguration,
  buildOtpTextPayload,
  sendWhatsappOtp
} = require("../src/whatsapp");

test("WhatsApp phone numbers normalize to international E.164 format", () => {
  assert.equal(normalizeWhatsappPhone("+974 3086 7021"), "+97430867021");
  assert.equal(normalizeWhatsappPhone("0097430867021"), "+97430867021");
  assert.equal(normalizeWhatsappPhone("974-3086-7021"), "+97430867021");
  assert.equal(normalizeWhatsappPhone("phone"), null);
  assert.equal(normalizeWhatsappPhone("+01234567"), null);
  assert.equal(normalizeWhatsappPhone("+1234567"), null);
});

test("customer phone query matches stored international numbers with formatting", () => {
  const phonePattern = customerPhoneQuery("+97430867021");
  assert.equal(phonePattern.test("+974 3086 7021"), true);
  assert.equal(phonePattern.test("974-3086-7021"), true);
  assert.equal(phonePattern.test("+97430867022"), false);
});

test("OTP hashes are challenge-bound and compared without exposing the code", () => {
  const hash = hashOtp("challenge-a", "042915", "test-secret");
  assert.equal(matchesOtp("challenge-a", "042915", "test-secret", hash.toString("hex")), true);
  assert.equal(matchesOtp("challenge-b", "042915", "test-secret", hash.toString("hex")), false);
  assert.equal(matchesOtp("challenge-a", "042916", "test-secret", hash.toString("hex")), false);
});

test("admin WhatsApp credentials encrypt at rest and reject the wrong encryption key", () => {
  const secret = "test-encryption-secret-with-more-than-32-characters";
  const configuration = {
    WHATSAPP_ACCESS_TOKEN: "private-token",
    WHATSAPP_PHONE_NUMBER_ID: "123456789012345"
  };
  const encrypted = encryptWhatsappConfiguration(configuration, secret);
  assert.notEqual(encrypted.ciphertext, Buffer.from(JSON.stringify(configuration)).toString("hex"));
  assert.deepEqual(decryptWhatsappConfiguration(encrypted, secret), configuration);
  assert.throws(
    () => decryptWhatsappConfiguration(encrypted, `${secret}-wrong`),
    (error) => error.status === 503 && error.expose === true
  );
});

test("WhatsApp credential encryption rejects missing or weak encryption keys", () => {
  assert.throws(
    () => encryptWhatsappConfiguration({ WHATSAPP_ACCESS_TOKEN: "secret" }, "short"),
    (error) => error.status === 503 && error.expose === true && /WHATSAPP_CONFIG_ENCRYPTION_KEY/.test(error.message)
  );
});

test("OTP delivery can be disabled only in development and exposes the expected delivery mode", () => {
  assert.equal(developmentOtpMode(true, "production"), "WHATSAPP");
  assert.equal(developmentOtpMode(false, "development"), "DEVELOPMENT");
  assert.throws(
    () => developmentOtpMode(false, undefined),
    (error) => error.status === 403 && error.expose === true
  );
  assert.throws(
    () => developmentOtpMode(false, "production"),
    (error) => error.status === 403 && error.expose === true
  );
});

test("OTP signing secret is required and must be at least 32 characters", () => {
  assert.throws(
    () => otpSigningSecret({}),
    (error) => error.status === 503 && error.expose === true
  );
  assert.equal(otpSigningSecret({ OTP_SIGNING_SECRET: "a".repeat(32) }), "a".repeat(32));
});

test("WhatsApp OTP uses a dedicated HMAC secret", () => {
  assert.throws(
    () => whatsappOtpSigningSecret({}),
    (error) => error.status === 503 && /WHATSAPP_OTP_HMAC_SECRET/.test(error.message)
  );
  assert.equal(whatsappOtpSigningSecret({ WHATSAPP_OTP_HMAC_SECRET: "w".repeat(32) }), "w".repeat(32));
});

test("local development can use an ephemeral OTP signing key when none is configured", () => {
  const first = resolveOtpSigningSecret({}, "development");
  const second = resolveOtpSigningSecret({}, "development");
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
  assert.equal(resolveOtpSigningSecret({ OTP_SIGNING_SECRET: "a".repeat(32) }, "development"), "a".repeat(32));
  assert.equal(resolveOtpSigningSecret({}, "production"), "");
});

test("WhatsApp Cloud OTP configuration rejects missing credentials and weak signing secrets", () => {
  assert.throws(
    () => whatsappOtpConfiguration({}),
    (error) => error.status === 503 && error.expose === true && /WHATSAPP_ACCESS_TOKEN/.test(error.message)
  );
  assert.throws(
    () => whatsappOtpConfiguration({
      WHATSAPP_ACCESS_TOKEN: "token",
      WHATSAPP_PHONE_NUMBER_ID: "phone-id",
      WHATSAPP_OTP_TEMPLATE: "kahbi_customer_otp",
      WHATSAPP_OTP_HMAC_SECRET: "short"
    }),
    (error) => error.status === 503 && error.expose === true && /WHATSAPP_OTP_HMAC_SECRET/.test(error.message)
  );
});

test("WhatsApp OTP sends a plain text code and preserves provider message ID handling", async (t) => {
  let request;
  const logs = [];
  const logger = {
    info: (_message, details) => logs.push(details),
    error: (_message, details) => logs.push(details)
  };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      json: async () => ({ messages: [{ id: "wamid-otp" }] })
    };
  });

  const payload = buildOtpTextPayload("97430867021", "042915");
  const result = await sendWhatsappOtp("+97430867021", "042915", {
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123456789",
    WHATSAPP_OTP_HMAC_SECRET: "w".repeat(32),
    WHATSAPP_GRAPH_API_VERSION: "v23.0"
  }, logger);

  assert.deepEqual(payload, {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: "97430867021",
    type: "text",
    text: {
      preview_url: false,
      body: "Your KABHI verification code is 042915. Valid for 5 minutes. Do not share this code."
    }
  });
  assert.equal("template" in payload, false);
  assert.equal("components" in payload, false);
  assert.equal(request.url, "https://graph.facebook.com/v23.0/123456789/messages");
  assert.deepEqual(JSON.parse(request.options.body), payload);
  assert.equal(result.providerMessageId, "wamid-otp");
  assert.deepEqual(logs.map(({ event }) => event), [
    "whatsapp_otp_meta_request_attempted",
    "whatsapp_otp_meta_request_accepted"
  ]);
  assert.equal(logs[1].providerMessageId, "wamid-otp");
  const serializedLogs = JSON.stringify(logs);
  for (const secret of ["+97430867021", "97430867021", "042915", "test-token"]) {
    assert.equal(serializedLogs.includes(secret), false);
  }
});

test("WhatsApp OTP provider rejection logs only sanitized Meta diagnostics", async (t) => {
  const logs = [];
  const logger = {
    info: (_message, details) => logs.push(details),
    error: (_message, details) => logs.push(details)
  };
  t.mock.method(globalThis, "fetch", async () => ({
    ok: false,
    status: 400,
    json: async () => ({
      error: {
        code: 132000,
        error_subcode: 33,
        message: "Rejected recipient +97430867021 code 042915 token test-token",
        fbtrace_id: "trace-abc123"
      }
    })
  }));

  await assert.rejects(
    sendWhatsappOtp("+97430867021", "042915", {
      WHATSAPP_ACCESS_TOKEN: "test-token",
      WHATSAPP_PHONE_NUMBER_ID: "123456789",
      WHATSAPP_OTP_HMAC_SECRET: "w".repeat(32),
      WHATSAPP_GRAPH_API_VERSION: "v23.0"
    }, logger),
    (error) => error.status === 502 && error.expose === true &&
      error.message === "WhatsApp provider rejected the OTP message (HTTP 400)."
  );

  assert.deepEqual(logs[1], {
    event: "whatsapp_otp_meta_request_rejected",
    httpStatus: 400,
    metaErrorCode: 132000,
    metaErrorSubcode: 33,
    metaErrorMessage: "Rejected recipient [redacted] code [redacted] token [redacted]",
    metaTraceId: "trace-abc123"
  });
  const serializedLogs = JSON.stringify(logs);
  for (const secret of ["+97430867021", "97430867021", "042915", "test-token"]) {
    assert.equal(serializedLogs.includes(secret), false);
  }
});
