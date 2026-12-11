const test = require("node:test");
const assert = require("node:assert/strict");
const { assertJwtSecretConfiguration } = require("../src/jwt-config");

test("JWT configuration requires a secret of at least 32 bytes", () => {
  assert.throws(() => assertJwtSecretConfiguration({}), /JWT_SECRET must be set/);
  assert.throws(() => assertJwtSecretConfiguration({ JWT_SECRET: "short" }), /at least 32 bytes/);
  assert.equal(assertJwtSecretConfiguration({ JWT_SECRET: "x".repeat(32) }), "x".repeat(32));
});
