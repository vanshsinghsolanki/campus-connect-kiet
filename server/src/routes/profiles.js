"use strict";

const { normalize } = require("../../../assets/js/profile-links");

const express = require("express");
const { Chat } = require("../models/chat");
const { ApiError } = require("../http");

const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 50;
const ALLOWED_QUERY_KEYS = new Set(["q", "department", "role", "verification", "batch", "skill", "page", "limit", "hub"]);
const PUBLIC_FIELDS = ["id", "name", "role", "department", "batch", "verification", "headline", "skills", "guidance"];

function oneString(query, key) {
  const value = query[key];
  if (value === undefined) return "";
  if (typeof value !== "string") throw new ApiError(400, "INVALID_QUERY", key + " must appear once.");
  if (value.includes("\0")) throw new ApiError(400, "INVALID_QUERY", key + " contains invalid characters.");
  return value.trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseListQuery(query) {
  Object.keys(query).forEach(function (key) {
    if (!ALLOWED_QUERY_KEYS.has(key)) throw new ApiError(400, "INVALID_QUERY", "Unknown query parameter.");
  });

  if (query.hub !== undefined && query.hub !== "1") throw new ApiError(400, "INVALID_QUERY", "Invalid directory view.");
  const q = oneString(query, "q");
  const department = oneString(query, "department").toUpperCase();
  const role = oneString(query, "role");
  const verification = oneString(query, "verification");
  const batchText = oneString(query, "batch");
  const skill = oneString(query, "skill");
  const pageText = oneString(query, "page");
  const limitText = oneString(query, "limit");

  if (q.length > 120) throw new ApiError(400, "INVALID_QUERY", "q must be 120 characters or fewer.");
  if (department && !/^[A-Z0-9_-]{2,12}$/.test(department)) throw new ApiError(400, "INVALID_QUERY", "department has an invalid format.");
  if (role && !["student", "senior", "alumni"].includes(role)) throw new ApiError(400, "INVALID_QUERY", "role is invalid.");
  if (verification && !["verified", "pending", "unverified"].includes(verification)) throw new ApiError(400, "INVALID_QUERY", "verification is invalid.");
  if (skill.length > 50) throw new ApiError(400, "INVALID_QUERY", "skill must be 50 characters or fewer.");

  let batch;
  if (batchText) {
    if (!/^\d{4}$/.test(batchText) || Number(batchText) < 1900 || Number(batchText) > 2100) {
      throw new ApiError(400, "INVALID_QUERY", "batch must be a year between 1900 and 2100.");
    }
    batch = Number(batchText);
  }

  function parsePositiveInt(value, fallback, maximum, name) {
    if (!value) return fallback;
    if (!/^\d+$/.test(value)) throw new ApiError(400, "INVALID_QUERY", name + " must be a positive integer.");
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
      throw new ApiError(400, "INVALID_QUERY", name + " is outside the allowed range.");
    }
    return number;
  }

  const page = parsePositiveInt(pageText, PAGE_DEFAULT, 100000, "page");
  const limit = parsePositiveInt(limitText, LIMIT_DEFAULT, LIMIT_MAX, "limit");
  const filter = {};
  if (department) filter.department = department;
  if (role) filter.role = role;
  if (verification) filter.verification = verification;
  if (batch !== undefined) filter.batch = batch;
  if (skill) filter.skills = skill;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { name: pattern },
      { headline: pattern },
      { department: pattern },
      { skills: pattern }
    ];
  }

  return { filter: filter, page: page, limit: limit };
}

function toPublicProfile(profile) {
  if (!profile) return null;
  const value = typeof profile.toObject === "function" ? profile.toObject() : profile;
  const output = {};
  PUBLIC_FIELDS.forEach(function (key) {
    if (value[key] !== undefined) output[key] = value[key];
  });
  const links = normalize(value.links, false);
  if (Object.keys(links).length) output.links = links;
  return output;
}

// The lookup also hides old listings immediately when eligibility is withdrawn or expires.
function visibleProfiles(filter, alumniEnabled, hub = false) {
  return [
    { $match: { ...filter, published: true } },
    ...(!alumniEnabled ? [{ $match: { role: "student" } }] : []),
    { $lookup: {
      from: "memberships", localField: "id", foreignField: "profileId", as: "owner",
      pipeline: [
        { $match: { status: "approved", validUntil: { $gt: new Date() } } },
        { $project: { _id: 0, ...(hub ? { interests: 1, ideas: 1 } : { links: 1 }), kind: 1, profileId: 1 } }
      ]
    } },
    { $match: { "owner.0": { $exists: true }, $expr: {
      $eq: ["$role", { $ifNull: [{ $first: "$owner.kind" }, "student"] }]
    } } },
    { $project: { _id: 0, ...(hub ? { interests: 1, ideas: 1 } : { links: 1 }), ...Object.fromEntries(PUBLIC_FIELDS.map(key => [key, 1])) } }
  ];
}

async function blockedIds(me) {
  const chats = await Chat.find({ members: me, "blockedBy.0": { $exists: true } }).select("members").lean();
  return chats.map(chat => chat.members.find(id => id !== me));
}

function createProfilesRouter(ProfileModel) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const { filter, page, limit } = parseListQuery(req.query);
    filter.id = { $nin: await blockedIds(req.member.profileId) };
    const [result] = await ProfileModel.aggregate([
      ...visibleProfiles(filter, req.app.locals.alumniEnabled, !!req.query.hub),
      { $facet: {
        rows: [{ $sort: { name: 1, id: 1 } }, { $skip: (page - 1) * limit }, { $limit: limit }],
        count: [{ $count: "total" }]
      } }
    ]);
    const total = result.count[0]?.total || 0;
    res.json({
      data: req.query.hub ? result.rows : result.rows.map(toPublicProfile),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  });

  router.get("/:id", async (req, res) => {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(req.params.id)) {
      throw new ApiError(400, "INVALID_ID", "Profile id has an invalid format.");
    }
    const blocked = await blockedIds(req.member.profileId);
    const [profile] = await ProfileModel.aggregate(visibleProfiles({ id: { $eq: req.params.id, $nin: blocked } }, req.app.locals.alumniEnabled));
    if (!profile) throw new ApiError(404, "PROFILE_NOT_FOUND", "Profile not found.");
    res.json({ data: toPublicProfile(profile) });
  });

  return router;
}

module.exports = { createProfilesRouter, parseListQuery, toPublicProfile };
