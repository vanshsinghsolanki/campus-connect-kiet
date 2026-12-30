"use strict";

const mongoose = require("mongoose");
const { connectDatabase } = require("./database");
const { loadConfig } = require("./config");
const { prepareIndexes, checkIndexes } = require("./indexes");

async function setup() {
  if (!process.env.SETUP_MONGODB_URI) throw new Error("Missing setup URI.");
  const config = loadConfig({ ...process.env, MONGODB_URI: process.env.SETUP_MONGODB_URI });
  await connectDatabase(config);
  await prepareIndexes();
  await checkIndexes();
  console.log("Campus Connect indexes are ready.");
}

setup().catch(() => {
  console.error("Check SETUP_MONGODB_URI, portal configuration, index definitions and maintenance permissions.");
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
