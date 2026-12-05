const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeBannerPayload } = require("../src/banner-validation");

const validJpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0x00]).toString("base64")}`;

function banner(overrides = {}) {
  return {
    title: "Qatar's Local Table",
    subtitle: "Discover local favourites near you.",
    imageUrl: validJpeg,
    tabletImageUrl: "",
    mobileImageUrl: "",
    ctaText: "Explore restaurants",
    ctaLink: "#restaurant-grid",
    displayOrder: 0,
    isActive: true,
    startDate: "",
    endDate: "",
    ...overrides
  };
}

test("banner validation normalizes content and keeps Qatar date ranges inclusive", () => {
  const result = normalizeBannerPayload(banner({ startDate: "2026-12-05", endDate: "2026-12-05" }));
  assert.equal(result.values.title, "Qatar's Local Table");
  assert.equal(result.values.startDate.toISOString(), "2026-12-04T21:00:00.000Z");
  assert.equal(result.values.endDate.toISOString(), "2026-12-05T20:59:59.999Z");
});

test("banner validation rejects unsafe links, incomplete CTAs, and reversed dates", () => {
  assert.match(normalizeBannerPayload(banner({ ctaLink: "javascript:alert(1)" })).error, /safe HTTPS/);
  assert.match(normalizeBannerPayload(banner({ ctaText: "" })).error, /safe HTTPS/);
  assert.match(normalizeBannerPayload(banner({ startDate: "2026-12-06", endDate: "2026-12-05" })).error, /Expiry date/);
});

test("banner validation requires a real supported desktop image and bounds copy", () => {
  assert.match(normalizeBannerPayload(banner({ imageUrl: "https://example.com/image.jpg" })).error, /valid JPEG/);
  assert.match(normalizeBannerPayload(banner({ subtitle: "x".repeat(301) })).error, /subtitle/);
});
