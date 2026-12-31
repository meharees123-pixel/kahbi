const test = require("node:test");
const assert = require("node:assert/strict");
const { hashOtp } = require("../src/whatsapp");
const { createWhatsAppOtpService } = require("../src/whatsapp-otp");

const env = {
  WHATSAPP_OTP_ENABLED: "true",
  WHATSAPP_ACCESS_TOKEN: "test-token",
  WHATSAPP_PHONE_NUMBER_ID: "123456789",
  WHATSAPP_OTP_TEMPLATE: "kahbi_customer_login_otp",
  WHATSAPP_OTP_HMAC_SECRET: "w".repeat(32),
  WHATSAPP_GRAPH_API_VERSION: "v23.0"
};

test("requests a WhatsApp OTP challenge and sends through the provider", async () => {
  const sent = [];
  const logs = [];
  const challengeId = "507f1f77bcf86cd799439011";
  const service = createWhatsAppOtpService({
    env,
    logger: {
      info: (_message, details) => logs.push(details),
      error: assert.fail
    },
    sendOtp: async (phone, code) => {
      sent.push({ phone, code });
      return { providerMessageId: "wamid-otp" };
    },
    PhoneAuthChallengeModel: {
      findOne: () => ({ sort() { return this; }, lean: async () => null }),
      countDocuments: async () => 0,
      create: async (record) => ({ ...record, _id: challengeId }),
      updateOne: async () => ({ matchedCount: 1 })
    },
    UserModel: {
      findOne: () => ({ select() { return this; }, lean: async () => null })
    },
    issueToken: () => "test-token",
    writeAudit: async () => {}
  });
  const result = await service.request({ phone: "+97455551212", purpose: "LOGIN" });
  assert.equal(result.challengeId, challengeId);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].phone, "+97455551212");
  assert.match(sent[0].code, /^\d{6}$/);
  assert.deepEqual(logs, []);
});

test("resend cooldown skips delivery and emits a phone-free diagnostic", async () => {
  const logs = [];
  let sends = 0;
  const challengeId = "507f1f77bcf86cd799439011";
  const latest = {
    _id: challengeId,
    expiresAt: new Date(Date.now() + 4 * 60 * 1000),
    resendAt: new Date(Date.now() + 30 * 1000)
  };
  const service = createWhatsAppOtpService({
    env,
    logger: {
      info: (_message, details) => logs.push(details),
      error: assert.fail
    },
    sendOtp: async () => {
      sends += 1;
      return { providerMessageId: "unused" };
    },
    PhoneAuthChallengeModel: {
      findOne: () => ({ sort() { return this; }, lean: async () => latest }),
      countDocuments: async () => 1
    },
    UserModel: {},
    issueToken: () => "test-token",
    writeAudit: async () => {}
  });

  const result = await service.request({ phone: "+97455551212", purpose: "LOGIN" });

  assert.equal(result.challengeId, challengeId);
  assert.equal(sends, 0);
  assert.deepEqual(logs, [{
    event: "whatsapp_otp_delivery_skipped",
    reason: "resend_cooldown"
  }]);
  assert.equal(JSON.stringify(logs).includes("+97455551212"), false);
});

test("inactive customer status suppresses delivery without exposing the status in diagnostics", async () => {
  const logs = [];
  let sends = 0;
  const challengeId = "507f1f77bcf86cd799439011";
  const service = createWhatsAppOtpService({
    env,
    logger: {
      info: (_message, details) => logs.push(details),
      error: assert.fail
    },
    sendOtp: async () => {
      sends += 1;
      return { providerMessageId: "unused" };
    },
    PhoneAuthChallengeModel: {
      findOne: () => ({ sort() { return this; }, lean: async () => null }),
      countDocuments: async () => 0,
      create: async (record) => ({ ...record, _id: challengeId })
    },
    UserModel: {
      findOne: () => ({ select() { return this; }, lean: async () => ({ status: "SUSPENDED" }) })
    },
    issueToken: () => "test-token",
    writeAudit: async () => {}
  });

  const result = await service.request({ phone: "+97455551212", purpose: "LOGIN" });

  assert.equal(result.challengeId, challengeId);
  assert.equal(sends, 0);
  assert.deepEqual(logs, [{
    event: "whatsapp_otp_delivery_suppressed",
    reason: "customer_status"
  }]);
  assert.equal(JSON.stringify(logs).includes("+97455551212"), false);
});

test("verifies a WhatsApp OTP once and issues a whatsapp_phone session", async () => {
  const challengeId = "507f1f77bcf86cd799439011";
  const code = "042915";
  const challenge = {
    _id: challengeId,
    phone: "+97455551212",
    purpose: "CUSTOMER_WHATSAPP_LOGIN",
    attempts: 0,
    maxAttempts: 5,
    expiresAt: new Date(Date.now() + 10000),
    otpHash: hashOtp(challengeId, code, env.WHATSAPP_OTP_HMAC_SECRET).toString("hex")
  };
  let updateCall = 0;
  const user = {
    _id: "customer-1",
    role: "CUSTOMER",
    phone: "+97455551212",
    status: "ACTIVE",
    save: async () => {}
  };
  const service = createWhatsAppOtpService({
    env,
    logger: { error: assert.fail },
    PhoneAuthChallengeModel: {
      findOne: () => ({ select() { return this; }, lean: async () => challenge }),
      findOneAndUpdate: () => ({
        select() { return this; },
        lean: async () => {
          updateCall += 1;
          return updateCall === 1 ? challenge : { ...challenge, verifiedAt: new Date(), consumedAt: new Date() };
        }
      })
    },
    UserModel: {
      findOne: async () => user
    },
    issueToken: (_user, method) => {
      assert.equal(method, "whatsapp_phone");
      return "session-token";
    },
    writeAudit: async () => {}
  });
  const result = await service.verify({ challengeId, code, purpose: "LOGIN" });
  assert.equal(result.token, "session-token");
  assert.equal(result.user.phone, "+97455551212");
});
