"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
require("dotenv").config({ path: path.resolve(__dirname, "../.env"), quiet: true });

const mongoose = require("mongoose");
const { ConfigError, loadConfig } = require("./config");
const { connectDatabase } = require("./database");
const Profile = require("./models/profile");

async function seed() {
  if (process.env.NODE_ENV === "production") throw new ConfigError("Sample seeding is disabled in production.");
  const config = loadConfig();
  if (!/^mongodb:\/\/127\.0\.0\.1:\d{1,5}\/campus_connect_(?:demo|test(?:_[a-f0-9-]{36})?)$/.test(config.mongodbUri)) {
    throw new ConfigError("Use a separate local campus_connect_demo database for samples.");
  }
  const dataPath = path.resolve(__dirname, "../../assets/js/data.js");
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(dataPath, "utf8"), sandbox, {
    filename: dataPath,
    timeout: 1000
  });
  const profiles = sandbox.window.CC_DATA && sandbox.window.CC_DATA.profiles;
  if (!Array.isArray(profiles)) throw new Error("Sample profile data could not be loaded.");

  // Validate the full fixture before touching the database. Bulk updates skip document validation.
  for (const profile of profiles) await new Profile(profile).validate();
  await connectDatabase(config);
  await Profile.init();
  const operations = profiles.map(function (profile) {
    return {
      updateOne: {
        filter: { id: profile.id },
        update: { $set: profile },
        upsert: true
      }
    };
  });
  const result = await Profile.bulkWrite(operations, { ordered: true });
  console.log("Sample profiles synced:", result.upsertedCount + result.modifiedCount);
  await mongoose.disconnect();
}

seed().catch(async function (error) {
  console.error("Profile seed failed:", error instanceof ConfigError ? error.message : "Check sample data and MongoDB connectivity.");
  await mongoose.disconnect().catch(function () {});
  process.exitCode = 1;
});
