"use strict";

const express = require("express");
const { ApiError } = require("../http");
const Membership = require("../models/membership");
const { CALLBACK, startLogin, finishLogin } = require("../auth/identity");

function accessRoutes(settings, client, sessions) {
  const router = express.Router();

  router.post("/auth/start", async (req, res) => {
    if (req.get("origin") !== settings.origin) throw new ApiError(403, "ORIGIN_NOT_ALLOWED", "Invalid origin.");
    const { url, ...flow } = await startLogin(client, settings);
    await sessions.remove(req, res, "login");
    await sessions.issue(res, "login", { kind: "login", ...flow }, 5);
    res.redirect(303, url.href);
  });

  router.get(CALLBACK, async (req, res) => {
    const flow = await sessions.remove(req, res, "login");
    if (!flow) return res.redirect(303, "/?error=signin");
    await sessions.remove(req, res, "session");
    const search = new URL(req.originalUrl, settings.origin).search;
    let person;
    try {
      person = await finishLogin(client, settings, flow, search);
    } catch (error) {
      if (error instanceof ApiError) return res.redirect(303, "/?error=signin");
      throw error;
    }
    const { subject, email, name, reviewer } = person;
    if (reviewer) {
      await sessions.issue(res, "session", { kind: "reviewer", subject }, 15);
    } else {
      // A college sign-in can only lodge a request. Repeat logins never undo staff decisions.
      const member = await Membership.findOneAndUpdate(
        { _id: subject },
        { $setOnInsert: { email, name, createdAt: new Date(), updatedAt: new Date() } },
        { upsert: true, returnDocument: "after", timestamps: false, runValidators: true }
      ).lean();
      if (member.email !== email) return res.redirect(303, "/?error=signin");
      await sessions.issue(res, "session", { kind: "student", subject, revision: member.revision }, 60);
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

function showSession(req, res) {
  const member = req.member;
  const remainingMs = Math.max(0, req.identity.expiresAt.getTime() - Date.now());
  if (!member) return res.json({ role: "reviewer", remainingMs });
  res.json({ role: "student", remainingMs, status: member.status, name: member.name, validUntil: member.validUntil });
}

module.exports = { accessRoutes, showSession };
