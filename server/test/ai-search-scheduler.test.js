const test = require("node:test");
const assert = require("node:assert/strict");
const { nextQatarMidnightMs } = require("../src/ai-search-scheduler");

test("schedules the next daily pipeline at Qatar midnight", () => {
  const now = new Date("2026-12-25T18:35:30.930Z");
  const next = new Date(nextQatarMidnightMs(now));
  assert.equal(next.toISOString(), "2026-12-25T21:00:00.000Z");
});
