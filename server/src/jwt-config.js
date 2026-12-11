function assertJwtSecretConfiguration(env = process.env) {
  const secret = env.JWT_SECRET;
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 bytes.");
  }
  return secret;
}

module.exports = { assertJwtSecretConfiguration };
