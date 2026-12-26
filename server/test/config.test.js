"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loadConfig, ConfigError } = require("../src/config");

const base = { MONGODB_URI: "mongodb://127.0.0.1:27017/campus_connect_test" };

test("development defaults restrict cross-origin access", () => {
  const config = loadConfig(base);
  assert.equal(config.environment, "development");
  assert.equal(config.port, 4000);
  assert.equal(config.rateLimitPerMinute, 100);
  assert.deepEqual(config.allowedOrigins, []);
});

test("production accepts exact HTTPS origins and named SRV databases", () => {
  const config = loadConfig({
    NODE_ENV: "production", PORT: "8080", RATE_LIMIT_PER_MINUTE: "30",
    MONGODB_URI: "mongodb+srv://cluster.example/campus?retryWrites=true",
    ALLOWED_ORIGINS: "https://campus.example, https://other.example:8443"
  });
  assert.equal(config.port, 8080);
  assert.equal(config.rateLimitPerMinute, 30);
  assert.deepEqual(config.allowedOrigins, ["https://campus.example", "https://other.example:8443"]);
});

test("bad settings fail before any connection and never echo the URI", () => {
  for (const change of [
    { NODE_ENV: "prod" }, { PORT: "0" }, { PORT: "65536" }, { PORT: "4e3" },
    { RATE_LIMIT_PER_MINUTE: "0" }, { RATE_LIMIT_PER_MINUTE: "1.2" },
    { MONGODB_URI: "" }, { MONGODB_URI: "mongodb://private-value@localhost/" },
    { MONGODB_URI: "http://localhost/db" }, { ALLOWED_ORIGINS: "*" },
    { ALLOWED_ORIGINS: "https://campus.example/path" }, { ALLOWED_ORIGINS: "null" },
    { ALLOWED_ORIGINS: "https://*.example" },
    { ALLOWED_ORIGINS: "https://private-value@campus.example" },
    { NODE_ENV: "production", ALLOWED_ORIGINS: "http://campus.example" }
  ]) {
    assert.throws(() => loadConfig({ ...base, ...change }), error =>
      error instanceof ConfigError && !error.message.includes("private-value"));
  }
});
