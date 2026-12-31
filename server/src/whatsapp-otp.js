const crypto = require("crypto");
const mongoose = require("mongoose");
const {
  normalizeWhatsappPhone,
  customerPhoneQuery,
  hashOtp,
  matchesOtp,
  whatsappOtpSigningSecret,
  whatsappOtpConfiguration,
  sendWhatsappOtp
} = require("./whatsapp");
const { whatsappOtpEnabled } = require("./whatsapp-cloud");

const CUSTOMER_PURPOSES = {
  LOGIN: "CUSTOMER_WHATSAPP_LOGIN",
  REGISTER: "CUSTOMER_WHATSAPP_REGISTRATION"
};

function otpCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, "0");
}

function genericOtpError() {
  const error = new Error("That verification code is invalid or expired. Request a new code.");
  error.status = 400;
  error.expose = true;
  error.code = "WHATSAPP_OTP_INVALID";
  return error;
}

function createWhatsAppOtpService({
  PhoneAuthChallengeModel,
  UserModel,
  issueToken,
  writeAudit,
  env = process.env,
  logger = console,
  sendOtp = sendWhatsappOtp
}) {
  async function request({ phone: phoneInput, purpose: purposeInput, requestIpHash = "" }) {
    const purpose = String(purposeInput || "LOGIN").toUpperCase();
    if (!CUSTOMER_PURPOSES[purpose]) {
      const error = new Error("Choose a valid WhatsApp verification purpose.");
      error.status = 400;
      error.expose = true;
      throw error;
    }
    if (!whatsappOtpEnabled(env)) {
      const error = new Error("WhatsApp verification is not enabled.");
      error.status = 503;
      error.expose = true;
      throw error;
    }
    const phone = normalizeWhatsappPhone(phoneInput);
    if (!phone) {
      const error = new Error("Enter a valid phone number in international format.");
      error.status = 400;
      error.expose = true;
      throw error;
    }
    const challengePurpose = CUSTOMER_PURPOSES[purpose];
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const [latest, requestCount] = await Promise.all([
      PhoneAuthChallengeModel.findOne({
        phone,
        purpose: challengePurpose,
        createdAt: { $gte: oneHourAgo }
      }).sort({ createdAt: -1 }).lean(),
      PhoneAuthChallengeModel.countDocuments({
        phone,
        purpose: challengePurpose,
        createdAt: { $gte: oneHourAgo }
      })
    ]);
    if (latest?.resendAt && latest.resendAt > now) {
      logger.info("WhatsApp OTP delivery skipped during resend cooldown.", {
        event: "whatsapp_otp_delivery_skipped",
        reason: "resend_cooldown"
      });
      return {
        challengeId: String(latest._id),
        expiresAt: latest.expiresAt,
        resendAt: latest.resendAt,
        retryAfterSeconds: Math.ceil((latest.resendAt.getTime() - now.getTime()) / 1000)
      };
    }
    if (requestCount >= 5) {
      const error = new Error("Too many verification requests. Try again later.");
      error.status = 429;
      error.expose = true;
      throw error;
    }
    const existing = await UserModel.findOne({
      role: "CUSTOMER",
      phone: customerPhoneQuery(phone)
    }).select("status").lean();
    const challengeId = new mongoose.Types.ObjectId();
    const code = otpCode();
    const secret = whatsappOtpSigningSecret(env);
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);
    const resendAt = new Date(now.getTime() + 60 * 1000);
    const challenge = await PhoneAuthChallengeModel.create({
      _id: challengeId,
      phone,
      purpose: challengePurpose,
      attempts: 0,
      maxAttempts: 5,
      expiresAt,
      deleteAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      consumedAt: null,
      verifiedAt: null,
      otpHash: hashOtp(String(challengeId), code, secret).toString("hex"),
      lastSentAt: now,
      resendAt,
      deliveryMode: existing?.status === "ACTIVE" || !existing ? "WHATSAPP" : "SUPPRESSED",
      requestIpHash: String(requestIpHash || "").slice(0, 64)
    });
    if (challenge.deliveryMode === "SUPPRESSED") {
      logger.info("WhatsApp OTP delivery suppressed.", {
        event: "whatsapp_otp_delivery_suppressed",
        reason: "customer_status"
      });
      return {
        challengeId: String(challenge._id),
        expiresAt,
        resendAt,
        retryAfterSeconds: 60
      };
    }
    try {
      const result = await sendOtp(phone, code, env, logger);
      await PhoneAuthChallengeModel.updateOne(
        { _id: challenge._id },
        { $set: { providerMessageId: result.providerMessageId } }
      );
    } catch {
      await PhoneAuthChallengeModel.updateOne(
        { _id: challenge._id },
        { $set: { consumedAt: new Date(), deliveryMode: "SUPPRESSED" } }
      );
      logger.error("WhatsApp OTP delivery failed.", {
        event: "whatsapp_otp_delivery_failed"
      });
      const unavailable = new Error("WhatsApp verification is currently unavailable. Continue with SMS.");
      unavailable.status = 503;
      unavailable.expose = true;
      unavailable.code = "WHATSAPP_OTP_UNAVAILABLE";
      throw unavailable;
    }
    await writeAudit({
      action: "CUSTOMER_WHATSAPP_OTP_REQUESTED",
      entity: "PhoneAuthChallenge",
      entityId: challenge._id,
      details: { purpose, deliveryMode: challenge.deliveryMode }
    });
    return {
      challengeId: String(challenge._id),
      expiresAt,
      resendAt,
      retryAfterSeconds: 60
    };
  }

  async function verify({ challengeId, code, purpose: purposeInput }) {
    const purpose = String(purposeInput || "LOGIN").toUpperCase();
    if (!CUSTOMER_PURPOSES[purpose] || typeof challengeId !== "string" ||
      !mongoose.isValidObjectId(challengeId) || !/^\d{6}$/.test(String(code || ""))) {
      throw genericOtpError();
    }
    const challengePurpose = CUSTOMER_PURPOSES[purpose];
    const challenge = await PhoneAuthChallengeModel.findOne({
      _id: challengeId,
      purpose: challengePurpose,
      consumedAt: null,
      verifiedAt: null,
      expiresAt: { $gt: new Date() }
    }).select("+otpHash").lean();
    if (!challenge || challenge.attempts >= challenge.maxAttempts) throw genericOtpError();
    const attempted = await PhoneAuthChallengeModel.findOneAndUpdate(
      {
        _id: challenge._id,
        purpose: challengePurpose,
        consumedAt: null,
        verifiedAt: null,
        expiresAt: { $gt: new Date() },
        attempts: { $lt: challenge.maxAttempts }
      },
      { $inc: { attempts: 1 } },
      { new: true }
    ).select("+otpHash").lean();
    if (!attempted) throw genericOtpError();
    const secret = whatsappOtpSigningSecret(env);
    if (!matchesOtp(String(challenge._id), String(code), secret, attempted.otpHash)) {
      throw genericOtpError();
    }
    const verified = await PhoneAuthChallengeModel.findOneAndUpdate(
      {
        _id: challenge._id,
        purpose: challengePurpose,
        consumedAt: null,
        verifiedAt: null,
        expiresAt: { $gt: new Date() }
      },
      { $set: { verifiedAt: new Date(), consumedAt: new Date() } },
      { new: true }
    ).lean();
    if (!verified) throw genericOtpError();
    let user = await UserModel.findOne({
      role: "CUSTOMER",
      phone: customerPhoneQuery(challenge.phone)
    });
    if (user && user.status !== "ACTIVE") throw genericOtpError();
    if (!user) {
      const phoneDigits = challenge.phone.slice(1);
      user = new UserModel({
        name: challenge.phone,
        email: `phone.${phoneDigits}@customer.kahbi.invalid`,
        phone: challenge.phone,
        role: "CUSTOMER"
      });
      await user.setPassword(crypto.randomBytes(32).toString("hex"));
      try {
        await user.save();
      } catch (error) {
        if (error.code !== 11000) throw error;
        user = await UserModel.findOne({
          role: "CUSTOMER",
          phone: customerPhoneQuery(challenge.phone)
        });
        if (!user) throw error;
      }
      await writeAudit({
        user,
        action: "CUSTOMER_REGISTERED_WITH_WHATSAPP",
        entity: "User",
        entityId: user._id
      });
    }
    user.phone = challenge.phone;
    user.whatsappVerifiedAt = new Date();
    user.phoneVerifiedAt = new Date();
    await user.save();
    await writeAudit({
      user,
      action: "CUSTOMER_WHATSAPP_LOGIN",
      entity: "User",
      entityId: user._id,
      details: { purpose }
    });
    return {
      token: issueToken(user, "whatsapp_phone"),
      user,
      purpose
    };
  }

  return { request, verify };
}

module.exports = {
  CUSTOMER_PURPOSES,
  createWhatsAppOtpService,
  otpCode
};
