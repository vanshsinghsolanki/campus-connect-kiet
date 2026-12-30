"use strict";

const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { Chat, Message } = require("../models/chat");
const Membership = require("../models/membership");
const Profile = require("../models/profile");
const { ApiError } = require("../http");
const { MAX_BYTES, checkFile } = require("../attachments");

const unavailable = () => new ApiError(404, "CHAT_UNAVAILABLE", "This conversation is unavailable.");
function active(req) {
  const filter = { status: "approved", validUntil: { $gt: new Date() } };
  if (!req.app.locals.alumniEnabled) filter.kind = { $ne: "alumni" };
  return filter;
}
const lifetime = 30 * 86400000;
const validId = id => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
const peerView = peer => ({ id: peer.profileId, name: peer.name, role: peer.kind ?? "student" });

function pair(req) {
  const me = req.member.profileId;
  const other = req.params.peer;
  if (!validId(other) || other === me) throw unavailable();
  const members = [me, other].sort();
  return { me, other, members, id: members.join(":") };
}

// Recheck membership and both block directions on every read, send and download.
// A mentor can reply to a student without gaining access to the student directory.
async function access(req) {
  const room = pair(req);
  const [thread, peer] = await Promise.all([
    Chat.findById(room.id).lean(),
    Membership.findOne({ profileId: room.other, ...active(req) }).select("profileId name kind").lean()
  ]);
  if (!peer || thread?.blockedBy.length) throw unavailable();
  if (!thread?.lastMessageAt || thread.lastMessageAt.getTime() <= Date.now() - lifetime) {
    if (req.identity.kind !== "student" || !await Profile.exists({ id: room.other, published: true })) {
      throw unavailable();
    }
  }
  return { ...room, peer: peerView(peer) };
}

async function send(req, res, content) {
  const { id, me, members } = await access(req);
  const sentAt = new Date();
  try {
    await Chat.updateOne({ _id: id, blockedBy: { $size: 0 } },
      { $setOnInsert: { members, blockedBy: [] }, $max: { lastMessageAt: sentAt, purgeAt: new Date(+sentAt + lifetime) } },
      { upsert: true, setDefaultsOnInsert: false });
  } catch (error) {
    if (error.code === 11000) throw unavailable();
    throw error;
  }
  await Message.create({ chat: id, sender: me, ...content, sentAt, expiresAt: new Date(+sentAt + lifetime) });
  res.status(201).json({ sent: true });
}

const raw = express.raw({ type: "application/octet-stream", limit: MAX_BYTES, inflate: false });
function readFile(req, res) {
  return new Promise((resolve, reject) => raw(req, res, error => error ? reject(error) : resolve()));
}

function chats(scan, refresh) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const me = req.member.profileId;
    const rows = await Chat.find({ members: me, $or: [
      { blockedBy: me }, { blockedBy: { $size: 0 }, lastMessageAt: { $gt: new Date(Date.now() - lifetime) } }
    ] }).sort({ lastMessageAt: -1 }).lean();
    const ids = rows.map(row => row.members.find(id => id !== me));
    const peers = await Membership.find({ profileId: { $in: ids }, ...active(req) }).select("profileId name kind").lean();
    const people = new Map(peers.map(person => [person.profileId, peerView(person)]));
    const data = rows.flatMap((row, i) => {
      const peer = people.get(ids[i]);
      return peer ? [{ ...peer, blocked: row.blockedBy.includes(me), lastMessageAt: row.lastMessageAt }] : [];
    });
    res.json({ data, attachments: !!scan });
  });

  router.post("/:peer/block", async (req, res) => {
    if (typeof req.body?.blocked !== "boolean") throw new ApiError(400, "INVALID_BLOCK", "Choose block or unblock.");
    const { id, me, members } = pair(req);
    if (req.body.blocked) {
      if (!await Chat.exists({ _id: id })) await access(req);
      await Chat.updateOne({ _id: id }, { $setOnInsert: { members }, $addToSet: { blockedBy: me }, $unset: { purgeAt: 1 } },
        { upsert: true, setDefaultsOnInsert: false });
    } else {
      const thread = await Chat.findOneAndUpdate({ _id: id, blockedBy: me },
        { $pull: { blockedBy: me } }, { returnDocument: "after" }).lean();
      if (thread && !thread.blockedBy.length) {
        const purgeAt = thread.lastMessageAt ? new Date(+thread.lastMessageAt + lifetime) : new Date();
        // Never expire someone else’s block or shorten the lifetime of a new message.
        await Chat.updateOne({ _id: id, blockedBy: { $size: 0 }, purgeAt: { $exists: false } },
          { $set: { purgeAt } });
      }
    }
    res.sendStatus(204);
  });

  router.get("/:peer", async (req, res) => {
    const { id, me, peer } = await access(req);
    const filter = { chat: id, expiresAt: { $gt: new Date() } };
    if (req.query.before !== undefined) {
      if (typeof req.query.before !== "string" || !/^[a-f0-9]{24}$/.test(req.query.before)) {
        throw new ApiError(400, "INVALID_CURSOR", "Invalid message cursor.");
      }
      filter._id = { $lt: req.query.before };
    }
    const rows = await Message.find(filter).select("sender sentAt text format size").sort({ _id: -1 }).limit(41).lean();
    const data = rows.slice(0, 40).reverse().map(row => ({
      id: row._id, mine: row.sender === me, text: row.text, sentAt: row.sentAt, format: row.format, size: row.size
    }));
    res.json({ peer, data, more: rows.length > 40, attachments: !!scan });
  });

  const sendLimit = rateLimit({
    windowMs: 60000, limit: 30, keyGenerator: req => req.member.profileId, legacyHeaders: false,
    handler() { throw new ApiError(429, "SEND_LIMIT", "Please wait before sending another message."); }
  });
  router.post("/:peer", sendLimit, async (req, res) => {
    const value = req.body?.text;
    if (typeof value !== "string" || !value.trim() || value.length > 2000 || Object.keys(req.body).length !== 1) {
      throw new ApiError(400, "INVALID_MESSAGE", "Enter a message up to 2,000 characters.");
    }
    await send(req, res, { text: value.trim() });
  });

  const uploadLimit = rateLimit({
    windowMs: 60000, limit: 5, keyGenerator: req => req.member.profileId, legacyHeaders: false,
    handler() { throw new ApiError(429, "UPLOAD_LIMIT", "Please wait before sending another file."); }
  });
  // Bound raw buffers and concurrent scans in this portal process.
  const uploads = new Set();
  router.post("/:peer/files", async (req, res, next) => {
    if (!scan) throw new ApiError(503, "FILES_DISABLED", "File sharing requires a configured scanner.");
    await access(req);
    next();
  }, uploadLimit, async (req, res) => {
    const me = req.member.profileId;
    if (uploads.has(me) || uploads.size >= 4) {
      throw new ApiError(429, "BUSY", "Another upload is in progress. Try again shortly.");
    }
    uploads.add(me);
    try {
      await readFile(req, res);
      const [used] = await Message.aggregate([
        { $match: { sender: me, expiresAt: { $gt: new Date() }, size: { $exists: true } } },
        { $group: { _id: null, bytes: { $sum: "$size" } } }
      ]);
      if ((used?.bytes ?? 0) + (req.body?.length ?? 0) > 3 * MAX_BYTES) {
        throw new ApiError(413, "STORAGE_LIMIT", "Your 24 MiB file allowance is full.");
      }
      const checked = await checkFile(req.body, scan);
      // A session may have ended or staff may have suspended the sender during a slow scan.
      await refresh(req);
      if (req.member?.status !== "approved" || req.member.profileId !== me) throw unavailable();
      await send(req, res, checked);
    } finally {
      uploads.delete(me);
    }
  });

  router.get("/:peer/files/:file", async (req, res) => {
    const { id } = await access(req);
    if (!/^[a-f0-9]{24}$/.test(req.params.file)) throw unavailable();
    const file = await Message.findOne({
      _id: req.params.file, chat: id, format: { $exists: true }, expiresAt: { $gt: new Date() }
    }).select("format +bytes");
    if (!file?.bytes) throw unavailable();
    res.set("Content-Security-Policy", "default-src 'none'; sandbox");
    res.attachment("campus-" + file.id + "." + file.format).type("application/octet-stream").send(file.bytes);
  });
  return router;
}

module.exports = { chats };
