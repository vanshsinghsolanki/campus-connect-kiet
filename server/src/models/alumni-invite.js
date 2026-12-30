"use strict";

const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");

// Only the reviewer can record a verified award. Never store a degree scan or document number.
const schema = new mongoose.Schema({
  _id: String, // personal Gmail address, one outstanding invitation per address
  inviteId: { type: String, default: () => randomUUID(), unique: true },
  name: { type: String, required: true, maxlength: 100 },
  course: { type: String, required: true },
  year: { type: Number, required: true },
  reviewer: { type: String, required: true },
  verifiedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  codeHash: { type: String, required: true, select: false }
}, { strict: "throw", versionKey: false });

module.exports = mongoose.model("AlumniInvite", schema);
