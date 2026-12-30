"use strict";

const express = require("express");
const { ApiError } = require("../http");
const Membership = require("../models/membership");
const { CALLBACK, startLogin, finishLogin, collegeIdentity } = require("../auth/identity");
const { alumniMember, codeHash } = require("./alumni");

function accessRoutes(settings, client, sessions, alumniClient) {
  const router = express.Router();

  const start = alumniLogin => async (req, res) => {
    if (req.get("origin") !== settings.origin) throw new ApiError(403, "ORIGIN_NOT_ALLOWED", "Invalid origin.");
    const code = alumniLogin ? req.body?.code : undefined;
    if (code !== undefined && (typeof code !== "string" || (code && !/^[\w-]{32}$/.test(code)))) {
      return res.redirect(303, "/?error=alumni");
    }
    const { url, ...flow } = await startLogin(alumniLogin ? alumniClient : client, settings, alumniLogin);
    await sessions.remove(req, res, "login");
    await sessions.issue(res, "login", {
      kind: "login", ...flow, alumniLogin, inviteHash: code ? codeHash(code) : undefined
    }, 5);
    res.redirect(303, url.href);
  };
  router.post("/auth/start", start(false));
  if (alumniClient) {
    router.post("/auth/alumni/start", express.urlencoded({ extended: false, limit: "1kb", parameterLimit: 1 }), start(true));
  }

  router.get(CALLBACK, async (req, res) => {
    const flow = await sessions.remove(req, res, "login");
    if (!flow) return res.redirect(303, "/?error=signin");
    await sessions.remove(req, res, "session");
    const search = new URL(req.originalUrl, settings.origin).search;
    try {
      // The single-use flow selects the OAuth audience. Never trust a role on the callback.
      const claims = await finishLogin(flow.alumniLogin ? alumniClient : client, settings, flow, search);
      if (flow.alumniLogin) {
        const member = await alumniMember(claims, flow.inviteHash, settings.reviewers);
        await sessions.issue(res, "session", { kind: "alumni", subject: claims.sub, revision: member.revision }, 60);
      } else {
        const { subject, email, name, reviewer } = collegeIdentity(settings, claims);
        if (reviewer) {
          await sessions.issue(res, "session", { kind: "reviewer", subject }, 15);
        } else {
          const member = await Membership.findOneAndUpdate(
            { _id: subject },
            { $setOnInsert: { kind: "student", email, name, createdAt: new Date(), updatedAt: new Date() } },
            { upsert: true, returnDocument: "after", timestamps: false, runValidators: true }
          ).lean();
          if (member.email !== email || member.kind === "alumni") return res.redirect(303, "/?error=signin");
          await sessions.issue(res, "session", { kind: "student", subject, revision: member.revision }, 60);
        }
      }
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      return res.redirect(303, flow.alumniLogin ? "/?error=alumni" : "/?error=signin");
    }
    res.redirect(303, "/");
  });

  router.post("/api/v1/logout", async (req, res) => {
    await sessions.remove(req, res, "session");
    await sessions.remove(req, res, "login");
    res.sendStatus(204);
  });
  return router;
}

function sessionInfo(req) {
  const member = req.member;
  const remainingMs = Math.max(0, req.identity.expiresAt.getTime() - Date.now());
  if (!member) return { role: "reviewer", remainingMs };
  return { role: req.identity.kind, remainingMs, status: member.status, name: member.name,
    profileId: member.profileId, validUntil: member.validUntil };
}

function showSession(req, res) {
  res.json(sessionInfo(req));
}

module.exports = { accessRoutes, showSession, sessionInfo };
