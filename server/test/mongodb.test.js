"use strict";

const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { resolve } = require("node:path");
const { test } = require("node:test");
const { promisify } = require("node:util");
const mongoose = require("mongoose");
const { createApp } = require("../src/app");
const { connectDatabase } = require("../src/database");
const { loadConfig } = require("../src/config");
const Profile = require("../src/models/profile");

const target = process.env.TEST_MONGODB_URI;

test("real MongoDB seed, indexes, directory filters and detail privacy", {
  skip: target ? false : "Set TEST_MONGODB_URI to run against an isolated local MongoDB instance.",
  timeout: 45000
}, async t => {
  // Never use the application's URI. Each run owns only its fresh random database.
  assert.match(target, /^mongodb:\/\/127\.0\.0\.1:\d{1,5}\/campus_connect_test$/);
  const dbName = "campus_connect_test_" + randomUUID();
  const uri = target.replace(/campus_connect_test$/, dbName);
  // Override every setting that the seed subprocess could otherwise inherit from server/.env.
  const env = {
    NODE_ENV: "test", MONGODB_URI: uri, ALLOWED_ORIGINS: "",
    PORT: "4000", RATE_LIMIT_PER_MINUTE: "100"
  };
  const seed = mode => promisify(execFile)(process.execPath, [resolve(__dirname, "../src/seed.js")], {
    env: { ...env, NODE_ENV: mode }, timeout: 12000
  });

  await connectDatabase(loadConfig(env));
  t.after(async () => {
    try {
      assert.equal(mongoose.connection.name, dbName);
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });

  await assert.rejects(seed("production"), error => error.stderr.includes("disabled in production"));
  await seed("test");
  const total = await Profile.countDocuments();
  assert.ok(total > 0);
  await seed("test");
  assert.equal(await Profile.countDocuments(), total);
  const indexes = await Profile.collection.indexes();
  assert.ok(indexes.some(index => index.key.id === 1 && index.unique));

  const app = createApp({ isDatabaseReady: () => mongoose.connection.readyState === 1, log: () => {} });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/api/v1/profiles";
  async function read(suffix) {
    const response = await fetch(base + suffix);
    assert.equal(response.status, 200);
    return response.json();
  }

  const first = await read("?page=1&limit=1");
  const second = await read("?page=2&limit=1");
  assert.equal(first.pagination.total, total);
  assert.equal(first.pagination.totalPages, total);
  assert.notEqual(first.data[0].id, second.data[0].id);
  const filtered = await read("?role=alumni&department=cse&batch=2021&skill=Java&verification=verified&q=Azure");
  assert.equal(filtered.pagination.total, 1);
  assert.equal(filtered.data[0].id, "p001");
  const detail = await read("/p001");
  assert.deepEqual(detail.data, filtered.data[0]);
  for (const field of ["email", "_id", "createdAt", "updatedAt", "__v"]) {
    assert.equal(Object.hasOwn(detail.data, field), false);
  }
  assert.equal((await read("?q=%5B")).pagination.total, 0);
});
