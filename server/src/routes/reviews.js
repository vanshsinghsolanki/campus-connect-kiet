"use strict";

const express = require("express");
const Membership = require("../models/membership");
const { ApiError } = require("../http");

const changes = {
  approve: { from: ["pending", "suspended", "rejected"], to: "approved" },
  renew: { from: ["approved"], to: "approved" },
  reject: { from: ["pending"], to: "rejected" },
  suspend: { from: ["approved"], to: "suspended" }
};

function reviewRoutes() {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const { status = "pending", page = "1" } = req.query;
    if (!["pending", "approved", "suspended", "rejected"].includes(status) ||
        typeof page !== "string" || !/^[1-9]\d{0,4}$/.test(page)) {
      throw new ApiError(400, "INVALID_QUERY", "Choose a valid review queue and page.");
    }
    const rows = await Membership.find({ status })
      .select("profileId name email kind course year status createdAt revision validUntil -_id")
      .sort({ updatedAt: -1, _id: 1 }).skip((Number(page) - 1) * 25).limit(26).lean();
    res.json({ data: rows.slice(0, 25), more: rows.length > 25 });
  });

  router.post("/:id", async (req, res) => {
    const { action, revision, checkedRoster, checkedDegree } = req.body || {};
    if (typeof action !== "string" || !Object.hasOwn(changes, action) ||
        !Number.isSafeInteger(revision) || revision < 0 || !/^[a-f0-9-]{36}$/.test(req.params.id) ||
        Object.keys(req.body).some(key => !["action", "revision", "checkedRoster", "checkedDegree"].includes(key)) ||
        (changes[action].to === "approved" && (checkedRoster === true) === (checkedDegree === true))) {
      throw new ApiError(400, "INVALID_DECISION", "Check the decision and confirm the correct record before approval.");
    }
    const { subject } = req.identity;
    const { from, to } = changes[action];
    const at = new Date();
    const validUntil = to === "approved" ? new Date(at.getTime() + 120 * 86400000) : null;
    // One atomic decision changes eligibility, revokes all previous sessions and records who acted.
    const result = await Membership.updateOne({
      ...(to === "approved" ? { kind: checkedDegree === true ? "alumni" : { $ne: "alumni" } } : {}),
      ...(action === "renew" ? { validUntil: { $lte: at } } : {}),
      profileId: req.params.id, revision, status: { $in: from }, _id: { $ne: subject }
    }, {
      $set: { status: to, validUntil },
      $inc: { revision: 1 },
      $push: { decisions: { reviewer: subject, action: checkedDegree === true && to === "approved" ? action + "-degree" : action, at } }
    }, { runValidators: true });
    if (!result.modifiedCount) throw new ApiError(409, "REVIEW_CHANGED", "Refresh the queue and check the current status.");
    res.sendStatus(204);
  });
  return router;
}

module.exports = { reviewRoutes };
