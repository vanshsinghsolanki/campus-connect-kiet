"use strict";

const mongoose = require("mongoose");

// Both sign-in attempts and sessions are short lived. Only a digest of the cookie is stored.
const schema = new mongoose.Schema({
  _id: String,
  kind: { type: String, enum: ["login", "student", "reviewer"], required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  state: String, nonce: String, verifier: String,
  subject: String, revision: Number
}, { strict: "throw", versionKey: false });

module.exports = mongoose.model("Session", schema);
