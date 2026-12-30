"use strict";

const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");

// Private enrollment record. Its random profileId is the only link to the directory.
const schema = new mongoose.Schema({
  _id: String, // stable Google subject
  kind: { type: String, enum: ["student", "alumni"], default: "student", immutable: true },
  course: String,
  year: Number,
  profileId: { type: String, default: () => randomUUID(), unique: true, immutable: true },
  email: { type: String, required: true },
  name: { type: String, required: true },
  status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], default: "pending" },
  validUntil: Date,
  revision: { type: Number, default: 0 },
  decisions: [{
    _id: false, reviewer: String, action: String, at: Date
  }]
}, { timestamps: true, strict: "throw", versionKey: false });

schema.index({ status: 1, updatedAt: -1 });
module.exports = mongoose.model("Membership", schema);
