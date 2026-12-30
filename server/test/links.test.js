"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { platforms, normalize } = require("../../assets/js/profile-links");
const { toPublicProfile } = require("../src/routes/profiles");

test("each supported professional profile accepts its example and survives a round trip", () => {
  const links = Object.fromEntries(platforms.map(({ key, example }) => [key, example]));
  const normalized = normalize(links);
  assert.equal(Object.keys(normalized).length, platforms.length);
  assert.deepEqual(normalize(normalized), normalized);
  assert.deepEqual(normalize({ github: "  ", leetcode: " https://www.leetcode.com/u/example/?x=y#posts " }),
    { leetcode: "https://leetcode.com/u/example/" });
  assert.deepEqual(normalize({ scholar: "https://scholar.google.com/citations?hl=en&user=Sample_01" }),
    { scholar: "https://scholar.google.com/citations?user=Sample_01" });
});

test("reject invalid platforms, impersonating domains and unsuitable links", () => {
  for (const links of [null, [], "x", { github: 1 }, { phone: "" }, { linkedin: "https://linkedin.com/company/org" },
    JSON.parse('{"__proto__":"https://github.com/demo"}'), ...[
      "#", "javascript:alert(1)", "http://github.com/example", "https://github.com.evil.invalid/example",
      "https://github.com@example.invalid/user", "https://user@github.com/name", "https://github.com:8181/name",
      "https://github.com/user/repo", "https://github.com/1234567890", "https://github.com/%2Fexample"
    ].map(github => ({ github }))]) assert.throws(() => normalize(links));
  assert.deepEqual(toPublicProfile({ links: { linkedin: "#", github: "", email: "private" } }), {});
});
