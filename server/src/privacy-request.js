const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUEST_TYPES = new Set(["ACCESS", "CORRECT", "DELETE", "OTHER"]);

function cleanText(value, limit) {
  return typeof value === "string"
    ? value.trim().replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, limit)
    : "";
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validatePrivacyRequest(payload) {
  if (!isRecord(payload)) return { error: "Please check your form and try again." };
  const requestType = cleanText(payload.requestType, 20).toUpperCase();
  const name = cleanText(payload.name, 100);
  const email = cleanText(payload.email, 254).toLowerCase();
  const phone = cleanText(payload.phone, 30);
  const accountPhone = cleanText(payload.accountPhone, 30);
  const details = cleanText(payload.details, 2000);

  if (!REQUEST_TYPES.has(requestType) || !name || !email || !details || payload.verificationAcknowledged !== true) {
    return { error: "Complete the required fields and acknowledge the verification statement." };
  }
  if (!EMAIL_PATTERN.test(email)) return { error: "Please enter a valid email address." };
  if (requestType === "DELETE" && !accountPhone) {
    return { error: "Enter the phone number associated with the account for a deletion request." };
  }
  if (JSON.stringify(payload).length > 8000) return { error: "Your request is too long. Please shorten it and try again." };
  return {
    data: {
      requestType,
      name,
      email,
      phone,
      accountPhone,
      details,
      verificationAcknowledged: true
    }
  };
}

module.exports = {
  validatePrivacyRequest
};
