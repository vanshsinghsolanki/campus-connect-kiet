"use strict";

const mongoose = require("mongoose");

function connectDatabase(config) {
  mongoose.set("maxTimeMS", 5000);
  return mongoose.connect(config.mongodbUri, {
    autoIndex: config.environment !== "production",
    ...(config.environment === "production" ? {
      tls: true, tlsAllowInvalidCertificates: false, tlsAllowInvalidHostnames: false
    } : {}),
    autoCreate: false,
    bufferCommands: false,
    serverSelectionTimeoutMS: 5000
  });
}

module.exports = { connectDatabase };
