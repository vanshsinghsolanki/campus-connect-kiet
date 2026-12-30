"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { checkFile, MAX_BYTES } = require("../src/attachments");
const { loadConfig } = require("../src/config");

test("file sharing is optional and incomplete alumni credentials fail startup", () => {
  const env = { MONGODB_URI: "mongodb://127.0.0.1:27017/campus_connect_test" };
  assert.equal(loadConfig(env).scanFiles, false);
  assert.equal(loadConfig({ ...env, FILE_SCANNER: "clamav" }).scanFiles, true);
  assert.throws(() => loadConfig({ ...env, FILE_SCANNER: "skip" }));
  assert.throws(() => loadConfig({ ...env, ALUMNI_CLIENT_ID: "incomplete" }));
});

test("no attachment is accepted without a positive scan", async () => {
  const data = Buffer.from("Example project notes");
  for (const scan of [null, async () => false, async () => undefined]) {
    await assert.rejects(checkFile(data, scan), { status: 503 });
  }
  assert.deepEqual(await checkFile(data, async () => true), { bytes: data, size: data.length, format: "txt" });
});

test("reject unsupported or oversized content before scanning", async () => {
  for (const file of [Buffer.alloc(0), Buffer.alloc(MAX_BYTES + 1), Buffer.alloc(12), Buffer.from("<svg></svg>"),
    Buffer.from("A".repeat(262145)), Buffer.from("%PDF-1.7\n1 0 obj << /OpenAction 1 0 R >>\n%%EOF")]) {
    await assert.rejects(checkFile(file, () => assert.fail("scanner should not run")), error => [400, 415].includes(error.status));
  }
});
