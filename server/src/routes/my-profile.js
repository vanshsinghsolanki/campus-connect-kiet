"use strict";

const express = require("express");
const { ApiError } = require("../http");
const { studentDetails } = require("../auth/identity");
const Profile = require("../models/profile");

const router = express.Router();
router.get("/", async (req, res) => {
  const profile = await Profile.findOne({ id: req.member.profileId })
    .select("department batch headline skills published -_id").lean();
  res.json({ data: profile });
});

router.post("/", async (req, res) => {
  const values = req.body || {};
  const { headline, skills, published } = values;
  const { department, batch } = studentDetails(req.member.email);
  const id = req.member.profileId;
  if (published === false && Object.keys(values).length === 1) {
    await Profile.updateOne({ id }, { $set: { published: false } });
    return res.sendStatus(204);
  }
  if (Object.keys(values).some(key => !["headline", "skills", "published"].includes(key)) ||
      typeof headline !== "string" || !headline.trim() || headline.length > 120 ||
      !Array.isArray(skills) || skills.length > 10 ||
      skills.some(s => typeof s !== "string" || !s.trim() || s.length > 40) || published !== true) {
    throw new ApiError(400, "INVALID_PROFILE", "Check your headline and up to ten skills.");
  }
  await Profile.updateOne({ id }, { $set: {
    name: req.member.name, role: "student", verification: "verified", department, batch, headline, skills, published
  } }, { upsert: true, runValidators: true });
  res.sendStatus(204);
});

module.exports = router;
