"use strict";

const { createHash, randomBytes } = require("node:crypto");
const Session = require("../models/session");
const Membership = require("../models/membership");
const { ApiError } = require("../http");

const digest = token => createHash("sha256").update(token).digest("hex");
const unauthorized = () => new ApiError(401, "LOGIN_REQUIRED", "Sign in again.");

function sessions(settings) {
  const secure = settings.origin.startsWith("https://");
  const options = { httpOnly: true, secure, sameSite: "lax", path: "/" };
  const name = kind => (secure ? "__Host-" : "") + "cc-" + kind;

  function key(req, kind) {
    const prefix = name(kind) + "=";
    const parts = (req.headers.cookie || "").split(/;\s*/).filter(part => part.startsWith(prefix));
    const token = parts.length === 1 ? parts[0].slice(prefix.length) : "";
    return /^[a-zA-Z0-9_-]{43}$/.test(token) ? digest(token) : null;
  }

  async function issue(res, kind, data, minutes) {
    const token = randomBytes(32).toString("base64url");
    const maxAge = minutes * 60000;
    await Session.create({
      _id: digest(token), ...data, expiresAt: new Date(Date.now() + maxAge)
    });
    res.cookie(name(kind), token, { ...options, maxAge });
  }

  async function remove(req, res, kind) {
    res.clearCookie(name(kind), options);
    const id = key(req, kind);
    if (!id) return null;
    // Single-use flow, including failed callbacks. Do not rely on the timing of TTL cleanup.
    return Session.findOneAndDelete({
      _id: id, expiresAt: { $gt: new Date() },
      kind: kind === "login" ? "login" : { $in: ["student", "reviewer", "alumni"] }
    }).lean();
  }

  async function refresh(req) {
    const id = key(req, "session");
    if (!id) throw unauthorized();
    const session = await Session.findOne({
      _id: id, kind: { $in: ["student", "reviewer", "alumni"] }, expiresAt: { $gt: new Date() }
    }).lean();
    if (!session || settings.reviewers.includes(session.subject) !== (session.kind === "reviewer")) throw unauthorized();
    req.identity = session;
    if (session.kind === "alumni" && !settings.alumni) throw unauthorized();
    if (session.kind !== "reviewer") {
      const member = await Membership.findOne({
        _id: session.subject, revision: session.revision
      }).select("-decisions").lean();
      if (!member || (member.kind ?? "student") !== session.kind) throw unauthorized();
      if (member.status === "approved" && !(member.validUntil > new Date())) member.status = "expired";
      req.member = member;
    }
  }

  async function authenticate(req, _res, next) {
    await refresh(req);
    next();
  }

  return { issue, remove, authenticate, refresh };
}

function requireMember(req, _res, next) {
  if (req.member?.status !== "approved") {
    throw new ApiError(403, "APPROVAL_REQUIRED", "Current college approval required.");
  }
  next();
}

function requireStudent(req, res, next) {
  if (req.identity?.kind !== "student") throw new ApiError(403, "STUDENT_ONLY", "Student access required.");
  requireMember(req, res, next);
}

function requireReviewer(req, _res, next) {
  if (req.identity?.kind !== "reviewer") throw new ApiError(403, "REVIEWER_ONLY", "Reviewer access required.");
  next();
}

module.exports = { sessions, requireMember, requireStudent, requireReviewer };
