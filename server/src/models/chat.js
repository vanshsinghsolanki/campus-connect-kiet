"use strict";

const mongoose = require("mongoose");

// A sorted pair of random profile IDs identifies exactly one direct conversation.
const chat = new mongoose.Schema({
  _id: String,
  members: { type: [String], required: true },
  blockedBy: { type: [String], default: [] },
  lastMessageAt: Date,
  purgeAt: { type: Date, expires: 0 } // Unset while either member blocks the other.
}, { strict: "throw", versionKey: false });
chat.index({ members: 1, lastMessageAt: -1 });

const message = new mongoose.Schema({
  chat: { type: String, required: true },
  sender: { type: String, required: true },
  text: { type: String, maxlength: 2000 },
  format: { type: String, enum: ["jpg", "png", "mp4", "pdf", "txt"] },
  size: Number,
  bytes: { type: Buffer, select: false },
  sentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, expires: 0 }
}, { strict: "throw", versionKey: false });
message.index({ chat: 1, _id: -1 });
message.index({ sender: 1, expiresAt: 1 });

module.exports = {
  Chat: mongoose.model("Chat", chat),
  Message: mongoose.model("Message", message)
};
