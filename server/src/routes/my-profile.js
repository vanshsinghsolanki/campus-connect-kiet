"use strict";

const { normalize } = require("../../../assets/js/profile-links");

const express = require("express");
const { ApiError } = require("../http");
const { studentDetails } = require("../auth/identity");
const { hasContact } = require("../privacy");
const Profile = require("../models/profile");

const router = express.Router();
router.get("/", async (req, res) => {
  const profile = await Profile.findOne({ id: req.member.profileId })
    .select("department batch headline skills guidance links published -_id").lean();
  if (profile) profile.links = normalize(profile.links, false);
  res.json({ data: profile });
});

router.post("/", async (req, res) => {
  const values = req.body || {};
  const { headline, skills, published, guidance } = values;
  const alumni = req.identity.kind === "alumni";
  const id = req.member.profileId;
  if (published === false && Object.keys(values).length === 1) {
    await Profile.updateOne({ id }, { $set: { published: false } });
    return res.sendStatus(204);
  }
  const fields = ["headline", "skills", "published", "links"];
  if (alumni) fields.push("guidance");
  if (Object.keys(values).some(key => !fields.includes(key)) ||
      typeof headline !== "string" || !headline.trim() || headline.length > 120 ||
      (alumni && (typeof guidance !== "string" || !guidance.trim() || guidance.length > 800)) ||
      !Array.isArray(skills) || skills.length > 10 ||
      skills.some(s => typeof s !== "string" || !s.trim() || s.length > 40) || published !== true) {
    throw new ApiError(400, "INVALID_PROFILE", "Check your headline, mentoring note and up to ten skills.");
  }
  if (hasContact([req.member.name, headline, ...skills, guidance].join(" "))) {
    throw new ApiError(400, "CONTACT_DETAILS", "Keep email and phone numbers out of your listing.");
  }
  const details = alumni ? { department: req.member.course, batch: req.member.year, guidance }
    : studentDetails(req.member.email);
  // Omitted links preserve existing data. An explicit empty object clears all links.
  if (values.links !== undefined) {
    try { details.links = normalize(values.links); }
    catch (error) { throw new ApiError(400, "INVALID_LINKS", error.message); }
  }
  await Profile.updateOne({ id }, { $set: {
    name: req.member.name, role: req.identity.kind, verification: "verified", ...details, headline, skills, published
  } }, { upsert: true, runValidators: true });
  res.sendStatus(204);
});

module.exports = router;
