"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { parseListQuery, toPublicProfile } = require("../src/routes/profiles");
const { collegeIdentity, studentDetails } = require("../src/auth/identity");
const { student, staff } = require("../test-support/college");

test("profile queries reject repeated, malformed and out-of-bounds inputs", () => {
  const invalid = [
    { q: ["one", "two"] }, { role: "admin" }, { department: "x" }, { verification: "unknown" },
    { batch: "2101" }, { limit: "51" }, { page: "100001" }, { skill: "s".repeat(51) },
    { q: "x".repeat(121) }, { q: "\0" }, { unknown: "value" }, { page: "0" }
  ];
  for (const query of invalid) assert.throws(() => parseListQuery(query), { code: "INVALID_QUERY" });
});

test("profile search treats user text literally", () => {
  const regex = parseListQuery({ q: "[a].*" }).filter.$or[0].name;
  assert.equal(regex.test("abc"), false);
  assert.equal(regex.test("[A].*"), true);
});

test("batch, verification, department and skill filters combine", () => {
  const query = parseListQuery({ department: "cse", batch: "2027", skill: "Python", verification: "verified" });
  assert.deepEqual(query.filter, { department: "CSE", batch: 2027, skills: "Python", verification: "verified" });
});

test("directory projection omits private or unknown fields", () => {
  const safe = { id: "p001", name: "Example" };
  assert.deepEqual(toPublicProfile({ ...safe, _id: 1, email: "test", owner: {}, decisions: [], published: true }), safe);
});

test("only managed KIET email, valid batch and course or designated staff are accepted", () => {
  const settings = { domain: "kiet.edu", reviewers: [staff.sub] };
  const claims = { ...student, email_verified: true, hd: settings.domain };
  for (const change of [
    { hd: undefined }, { hd: "example.org" }, { email_verified: false }, { email_verified: "true" },
    { email: "2628mca0000@kiet.edu.example.org" }, { email: "2628mca0000@gmail.com" },
    { email: "2628mca0000+test@kiet.edu" }, { email: "college@kiet.edu" },
    { email: "2826mca0000@kiet.edu" }, { email: "2628mca123@kiet.edu" }, { sub: staff.sub }
  ]) assert.throws(() => collegeIdentity(settings, { ...claims, ...change }), { status: 403 });
  assert.equal(collegeIdentity(settings, { ...claims, ...staff }).reviewer, true);
  assert.equal(collegeIdentity(settings, { ...claims, role: "admin" }).reviewer, false);
  assert.deepEqual(studentDetails(student.email), { department: "MCA", batch: 2028 });
});
