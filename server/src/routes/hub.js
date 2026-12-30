"use strict";

const express = require("express");
const { randomUUID } = require("node:crypto");
const { ApiError } = require("../http");
const { hasContact } = require("../privacy");
const Profile = require("../models/profile");

// Store opt-in Hub content on its owner's listing so that hiding the listing,
// blocking and expiry also remove that content from discovery.
const router = express.Router();
const types = ["Learning partner", "Project partner", "Startup partner", "Interest community"];
const text = (value, max) => typeof value === "string" && value.length <= max;
const tags = list => Array.isArray(list) && list.length <= 20 && list.every(v => text(v, 60) && v.trim());
function check(value, fields) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(k => !fields.includes(k))) throw invalid();
  if (hasContact(Object.values(value).flat().join(" "))) {
    throw new ApiError(400, "CONTACT_DETAILS", "Keep email and phone numbers out of Campus Hub.");
  }
}
function invalid() {
  return new ApiError(400, "INVALID_HUB_ENTRY", "Check your entries. Use up to 20 tags of 60 characters each.");
}

async function update(req, change, filter = {}) {
  const result = await Profile.updateOne({ id: req.member.profileId, published: true, ...filter }, change,
    { runValidators: true });
  if (!result.matchedCount) {
    throw new ApiError(409, "LISTING_REQUIRED", "Publish your profile first. Each member can share up to five ideas at a time.");
  }
}

router.post("/interests", async (req, res) => {
  const data = req.body?.interests;
  if (Object.keys(req.body || {}).length !== 1) throw invalid();
  if (data === null) {
    await update(req, { $unset: { interests: 1 } });
  } else {
    check(data, ["intro", "goals", "interests", "skills", "learning", "level", "collaboration"]);
    if (!text(data.intro, 240) || ![data.goals, data.interests, data.skills, data.learning].every(tags) ||
        !["Beginner", "Intermediate", "Advanced"].includes(data.level) ||
        !Array.isArray(data.collaboration) || data.collaboration.length !== 1 ||
        !types.includes(data.collaboration[0])) throw invalid();
    await update(req, { $set: { interests: data } });
  }
  res.sendStatus(204);
});

router.post("/ideas", async (req, res) => {
  check(req.body, ["title", "description", "type", "skills"]);
  const { title, description, type, skills } = req.body;
  if (!text(title, 90) || !title.trim() || !text(description, 500) || !description.trim() ||
      !tags(skills) || !types.includes(type)) throw invalid();
  const data = { id: randomUUID(), title, description, type, skills };
  await update(req, { $push: { ideas: data } }, { "ideas.4": { $exists: false } });
  res.status(201).json({ data });
});

router.post("/ideas/:id/remove", async (req, res) => {
  if (!/^[a-f0-9-]{36}$/.test(req.params.id)) throw invalid();
  await update(req, { $pull: { ideas: { id: req.params.id } } });
  res.sendStatus(204);
});

module.exports = router;
