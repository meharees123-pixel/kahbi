const { validateImageDataUrl } = require("./images");

const IMAGE_FIELDS = ["imageUrl", "tabletImageUrl", "mobileImageUrl"];

function scheduledDate(value, field, isEndDate) {
  if (value === undefined || value === null || value === "") return { value: null };
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? { error: `${field} must be a valid date.` } : { value };
  }
  if (typeof value !== "string") return { error: `${field} must be a valid date.` };

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    const calendarDate = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (calendarDate.getUTCFullYear() !== Number(year) ||
        calendarDate.getUTCMonth() !== Number(month) - 1 ||
        calendarDate.getUTCDate() !== Number(day)) {
      return { error: `${field} must be a valid date.` };
    }
    const time = isEndDate ? "23:59:59.999" : "00:00:00.000";
    return { value: new Date(`${value}T${time}+03:00`) };
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? { error: `${field} must be a valid date.` } : { value: parsed };
}

function safeCtaLink(value) {
  if (/^#[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value)) return true;
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function normalizeBannerPayload(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Banner details are required." };
  }

  const title = typeof input.title === "string" ? input.title.trim() : "";
  const subtitle = typeof input.subtitle === "string" ? input.subtitle.trim() : "";
  const ctaText = typeof input.ctaText === "string" ? input.ctaText.trim() : "";
  const ctaLink = typeof input.ctaLink === "string" ? input.ctaLink.trim() : "";
  const displayOrder = Number(input.displayOrder);

  if (!title || title.length > 120 || subtitle.length > 300) {
    return { error: "Enter a banner title (up to 120 characters) and subtitle (up to 300 characters)." };
  }
  if (ctaText.length > 60 || ctaLink.length > 2048 || Boolean(ctaText) !== Boolean(ctaLink) ||
      (ctaLink && !safeCtaLink(ctaLink))) {
    return { error: "Add both a CTA label and a safe HTTPS or same-site link." };
  }
  if (!Number.isInteger(displayOrder) || displayOrder < 0 || displayOrder > 10000) {
    return { error: "Display order must be a whole number between 0 and 10,000." };
  }
  if (typeof input.isActive !== "boolean") {
    return { error: "Choose whether the banner is active." };
  }

  const images = {};
  for (const field of IMAGE_FIELDS) {
    const imageValue = input[field] ?? "";
    if (typeof imageValue !== "string") return { error: "Banner images must be valid JPEG, PNG, or WebP files." };
    if (field === "imageUrl" && !imageValue) return { error: "Choose a desktop banner image." };
    if (!imageValue) {
      images[field] = "";
      continue;
    }
    const validated = validateImageDataUrl(imageValue);
    if (validated?.error) return { error: validated.error };
    images[field] = validated.imageData;
  }

  const start = scheduledDate(input.startDate, "Start date", false);
  const end = scheduledDate(input.endDate, "Expiry date", true);
  if (start.error) return start;
  if (end.error) return end;
  if (start.value && end.value && start.value > end.value) {
    return { error: "Expiry date must be on or after the start date." };
  }

  return {
    values: {
      title,
      subtitle,
      ...images,
      ctaText,
      ctaLink,
      displayOrder,
      isActive: input.isActive,
      startDate: start.value,
      endDate: end.value
    }
  };
}

module.exports = { normalizeBannerPayload };
