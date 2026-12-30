"use strict";

const { identitySettings } = require("./auth/settings");

class ConfigError extends Error {}

function integer(value, name, fallback, max) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) {
    throw new ConfigError(name + " must be an integer between 1 and " + max + ".");
  }
  return Number(value);
}

function loadConfig(env = process.env) {
  const environment = env.NODE_ENV ?? "development";
  if (!["development", "test", "production"].includes(environment)) {
    throw new ConfigError("NODE_ENV must be development, test or production.");
  }

  const mongodbUri = (env.MONGODB_URI || "").trim();
  // Require a named database. The driver validates hosts, credentials and URI options.
  if (!/^mongodb(?:\+srv)?:\/\/[^/?#\s]+\/[^/?#\s]+(?:\?[^#\s]*)?$/.test(mongodbUri)) {
    throw new ConfigError("Set MONGODB_URI to a MongoDB URI with a database name.");
  }

  const allowedOrigins = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  for (const origin of allowedOrigins) {
    if (origin.includes("*") || !URL.canParse(origin) || !/^https?:\/\//.test(origin) || new URL(origin).origin !== origin) {
      throw new ConfigError("ALLOWED_ORIGINS requires exact HTTP(S) origins without paths or credentials.");
    }
    if (environment === "production" && !origin.startsWith("https://")) {
      throw new ConfigError("Production ALLOWED_ORIGINS must use HTTPS.");
    }
  }

  if (env.FILE_SCANNER && env.FILE_SCANNER !== "clamav") throw new ConfigError("Set FILE_SCANNER to clamav or leave it blank.");
  const identity = identitySettings(env, environment === "production", ConfigError);
  if (identity && !allowedOrigins.includes(identity.origin)) allowedOrigins.push(identity.origin);
  return Object.freeze({
    identity,
    scanFiles: env.FILE_SCANNER === "clamav",
    environment,
    port: integer(env.PORT, "PORT", 4000, 65535),
    rateLimitPerMinute: integer(env.RATE_LIMIT_PER_MINUTE, "RATE_LIMIT_PER_MINUTE", 100, 100000),
    mongodbUri,
    allowedOrigins: Object.freeze(allowedOrigins)
  });
}

module.exports = { ConfigError, loadConfig };
