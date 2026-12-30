"use strict";

const express = require("express");
const { randomBytes, createHash } = require("node:crypto");
const { ApiError } = require("../http");
const { hasContact } = require("../privacy");
const Invite = require("../models/alumni-invite");
const Membership = require("../models/membership");

const codeHash = code => createHash("sha256").update(code).digest("hex");
const denied = () => new ApiError(403, "INVITATION_REQUIRED", "Check your invitation and Gmail account.");

function gmail(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return /^[a-z0-9]+(?:\.[a-z0-9]+)*@gmail\.com$/.test(email) && email.length <= 74 ? email : null;
}

function invitations() {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const page = req.query.page ?? "1";
    if (typeof page !== "string" || !/^[1-9]\d{0,4}$/.test(page)) {
      throw new ApiError(400, "INVALID_QUERY", "Choose a valid page.");
    }
    const rows = await Invite.find({ expiresAt: { $gt: new Date() } })
      .select("inviteId name course year expiresAt").sort({ verifiedAt: -1, _id: 1 })
      .skip((Number(page) - 1) * 25).limit(26).lean();
    res.json({ data: rows.slice(0, 25).map(({ _id, ...row }) => ({ ...row, email: _id })), more: rows.length > 25 });
  });

  router.post("/", async (req, res) => {
    const { name, email, course, year, checkedDegree, checkedIdentity } = req.body || {};
    const address = gmail(email);
    if (!address || checkedDegree !== true || checkedIdentity !== true ||
        typeof name !== "string" || !name.trim() || name.length > 100 || hasContact(name) || /[@<>\p{Cc}]/u.test(name) ||
        typeof course !== "string" || hasContact(course) || !/^[a-zA-Z0-9_-]{2,12}$/.test(course) ||
        !Number.isInteger(year) || year < 1900 || year > new Date().getUTCFullYear() ||
        Object.keys(req.body).some(key => !["name", "email", "course", "year", "checkedDegree", "checkedIdentity"].includes(key))) {
      throw new ApiError(400, "INVALID_INVITE", "Confirm identity and degree, then check the graduate's details.");
    }
    const conflict = () => new ApiError(409, "ALREADY_INVITED", "Check existing invitations and memberships for this address.");
    if (await Membership.exists({ email: address })) throw conflict();
    const code = randomBytes(24).toString("base64url");
    const verifiedAt = new Date();
    const expiresAt = new Date(verifiedAt.getTime() + 48 * 3600000);
    // Clear only an already-expired invite if MongoDB has not yet run its TTL sweep.
    await Invite.deleteOne({ _id: address, expiresAt: { $lte: verifiedAt } });
    try {
      await Invite.create({
        _id: address, name: name.trim(), course: course.toUpperCase(), year, verifiedAt,
        reviewer: req.identity.subject, expiresAt, codeHash: codeHash(code)
      });
    } catch (error) {
      if (error.code === 11000) throw conflict();
      throw error;
    }
    res.status(201).json({ code, expiresAt });
  });

  router.post("/:id/revoke", async (req, res) => {
    const result = await Invite.deleteOne({ inviteId: req.params.id });
    if (!result.deletedCount) throw new ApiError(409, "INVITE_CHANGED", "Refresh the invitation list.");
    res.sendStatus(204);
  });
  return router;
}

// Called after Google validates the separate alumni client. A Gmail account alone grants nothing.
async function alumniMember(claims, hash, reviewers) {
  const email = gmail(claims.email);
  const subject = claims.sub;
  if (!email || claims.email_verified !== true || claims.hd !== undefined ||
      typeof subject !== "string" || !/^\d{10,32}$/.test(subject) || reviewers.includes(subject)) throw denied();

  if (!hash) {
    const existing = await Membership.findOne({ _id: subject, kind: "alumni", email }).lean();
    if (!existing) throw denied();
    return existing;
  }

  // A wrong account cannot consume a genuine invite. A second callback cannot reuse it.
  const now = new Date();
  const invite = await Invite.findOneAndDelete({
    _id: email, codeHash: hash, expiresAt: { $gt: now }, reviewer: { $in: reviewers }
  }).lean();
  if (!invite) throw denied();
  try {
    return await Membership.create({
      _id: subject, kind: "alumni", name: invite.name, email,
      course: invite.course, year: invite.year, status: "approved",
      validUntil: new Date(now.getTime() + 120 * 86400000),
      decisions: [{ reviewer: invite.reviewer, action: "verify-degree", at: invite.verifiedAt }]
    });
  } catch (error) {
    if (error.code === 11000) throw denied(); // Never overwrite a previous decision, including suspension.
    throw error;
  }
}

module.exports = { invitations, alumniMember, codeHash };
