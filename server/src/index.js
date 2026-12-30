"use strict";

const path = require("node:path");
const { once } = require("node:events");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });

const mongoose = require("mongoose");
const { ConfigError, loadConfig } = require("./config");
const { connectDatabase } = require("./database");
const { scanWithClamAV } = require("./attachments");
const { checkIndexes } = require("./indexes");
const { discover } = require("./auth/identity");
const { createApp } = require("./app");

async function start() {
  const config = loadConfig();
  const client = config.identity ? await discover(config.identity) : null;
  const alumniClient = config.identity?.alumni ? await discover(config.identity.alumni) : null;
  await connectDatabase(config);
  if (config.environment === "production") await checkIndexes();

  let draining = false;
  const app = createApp({
    identity: config.identity, client, alumniClient,
    scan: config.scanFiles ? scanWithClamAV : null,
    allowedOrigins: config.allowedOrigins,
    rateLimitPerMinute: config.rateLimitPerMinute,
    isDatabaseReady: () => !draining && mongoose.connection.readyState === 1
  });
  const host = config.environment === "production" ? "0.0.0.0" : "127.0.0.1";
  const server = app.listen(config.port, host);
  await once(server, "listening");
  console.log("Campus Connect API listening on port " + config.port);

  function shutdown() {
    if (draining) return;
    draining = true;
    const deadline = setTimeout(() => {
      console.error("Shutdown timed out.");
      process.exit(1);
    }, 10000);
    deadline.unref();
    server.close(async error => {
      try {
        await mongoose.disconnect();
        if (error) throw error;
        clearTimeout(deadline);
      } catch {
        console.error("Could not close the API cleanly.");
        process.exitCode = 1;
      }
    });
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch(async error => {
  const reason = error instanceof ConfigError ? error.message :
    error.code === "EADDRINUSE" ? "PORT is already in use." : "Check college sign-in, MongoDB connectivity and database indexes.";
  console.error("Campus Connect API could not start:", reason);
  process.exitCode = 1;
  await mongoose.disconnect().catch(() => {});
});
