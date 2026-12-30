"use strict";

const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { resolve } = require("node:path");
const { test } = require("node:test");
const { promisify } = require("node:util");
const mongoose = require("mongoose");
const { prepareIndexes, checkIndexes } = require("../src/indexes");
const { createApp } = require("../src/app");
const { connectDatabase } = require("../src/database");
const { loadConfig } = require("../src/config");
const Profile = require("../src/models/profile");

const { college, student, staff } = require("../test-support/college");
const Session = require("../src/models/session");
const Membership = require("../src/models/membership");

const target = process.env.TEST_MONGODB_URI;

test("isolated MongoDB, Google token validation and college approval", {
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

  await Promise.all([Membership.init(), Session.init()]);
  assert.ok((await Session.collection.indexes()).some(i => i.key.expiresAt && i.expireAfterSeconds === 0));
  assert.ok((await Membership.collection.indexes()).some(i => i.key.profileId && i.unique));
  await t.test("required indexes can be provisioned twice without removing existing data", async () => {
    await prepareIndexes();
    await prepareIndexes();
    await checkIndexes();
    assert.equal(await Profile.countDocuments(), total);
  });
  const origin = "https://campus.example";
  const idp = college(origin);
  const external = college(origin, true);
  const logs = [];
  let scan = async bytes => bytes.toString() !== "scanner down";
  const setScanner = fn => { scan = fn; };
  const server = createApp({ ...idp, alumniClient: external.client,
    scan: bytes => scan(bytes), isDatabaseReady: () => true, rateLimitPerMinute: 500, // All test identities share one loopback IP.
    log: entry => logs.push(entry) }).listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const request = (path, headers = {}, body) => fetch(base + path, {
    headers, redirect: "manual", method: body === undefined ? "GET" : "POST", body
  });
  const get = (path, cookie = "") => request("/api/v1/" + path, { cookie });
  const post = (path, cookie, body, overrides = {}) => request("/api/v1/" + path, {
    origin, cookie, "content-type": "application/json", "X-Campus-Request": "1", ...overrides
  }, JSON.stringify(body));

  async function read(path, cookie) {
    const res = await get(path, cookie);
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get("cache-control"), "no-store");
    return res.json();
  }
  function cookieValue(response, name) {
    const value = response.headers.getSetCookie().find(s => s.startsWith("__Host-cc-" + name + "=") && s.includes("Max-Age="));
    assert.ok(value?.includes("HttpOnly") && value.includes("Secure") && value.includes("SameSite=Lax"));
    return value.split(";")[0];
  }
  async function login(person, failure) {
    const start = await request("/auth/start", { origin }, "");
    assert.equal(start.status, 303);
    const cookie = cookieValue(start, "login");
    const authorize = new URL(start.headers.get("location"));
    assert.equal(authorize.origin, "https://accounts.google.com");
    assert.equal(authorize.searchParams.get("hd"), "kiet.edu");
    assert.equal(authorize.searchParams.get("code_challenge_method"), "S256");
    const url = new URL(idp.callback(authorize, person, failure === "signature"));
    if (failure === "state") url.searchParams.set("state", "wrong");
    const response = await request(url.pathname + url.search, { cookie });
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), failure ? "/?error=signin" : "/");
    const replay = await request(url.pathname + url.search, { cookie });
    assert.equal(replay.headers.get("location"), "/?error=signin");
    if (!failure) return cookieValue(response, "session");
  }

  let reviewer, pending, id, member;
  const enrollment = { action: "approve", revision: 0, checkedRoster: true };
  const listing = { headline: "Looking for Java teammates", skills: ["Java"], published: true };

  await t.test("anonymous, demo and anonymous write requests cannot access member functions", async () => {
    for (const path of ["profiles", "profiles/p001", "reviews", "session", "me/profile"]) {
      assert.equal((await get(path, "cc:session=true")).status, 401);
    }
    assert.equal((await post("me/profile", "", listing)).status, 401);
    assert.equal((await request("/auth/start", {}, "")).status, 403);
    assert.equal((await get("health/live")).status, 200);
  });

  await t.test("wrong domain, signature, audience, nonce, state, issuer and expiry create no request", async () => {
    for (const values of [{ hd: "other.example" }, { aud: "other" }, { nonce: "wrong" },
      { iss: "https://example.org" }, { exp: 1 }, { email_verified: false }]) {
      await login({ ...student, ...values }, "denied");
    }
    await login(student, "signature");
    await login(student, "state");
    assert.equal(await Membership.countDocuments(), 0);
  });

  await t.test("signed personal Gmail, lookalike suffix and missing Workspace domain cannot enroll", async () => {
    for (const change of [
      { email: "2628mca0000@gmail.com", hd: undefined },
      { email: "2628mca0000@kiet.edu.example.org" },
      { email: "2628mca0000@sub.kiet.edu" },
      { hd: undefined },
      { hd: "kiet.edu.example.org" },
      { email: "example.reviewer@kiet.edu", role: "reviewer" }
    ]) await login({ ...student, ...change }, "denied");
    assert.equal(await Membership.countDocuments(), 0);
    assert.equal(await Session.countDocuments(), 0);
  });

  await t.test("sign-in requests review once and grants no student or staff powers", async () => {
    pending = await login(student);
    await login(student);
    assert.equal(await Membership.countDocuments(), 1);
    assert.equal((await read("session", pending)).status, "pending");
    for (const path of ["profiles", "profiles/p001", "reviews", "me/profile"]) {
      assert.equal((await get(path, pending)).status, 403);
    }
    reviewer = await login(staff);
    assert.equal((await read("session", reviewer)).role, "reviewer");
    assert.equal((await get("profiles", reviewer)).status, 403);
    const { data } = await read("reviews", reviewer);
    assert.equal(data.length, 1);
    assert.equal(data[0].email, student.email);
    assert.equal(data[0]._id, undefined);
    id = data[0].profileId;
    assert.equal((await post("reviews/" + id, pending, enrollment)).status, 403);
  });

  await t.test("only one explicit roster-checked same-origin decision wins and revokes pending sessions", async () => {
    const path = "reviews/" + id;
    for (const headers of [{ origin: "https://untrusted.example" }, { "X-Campus-Request": "" }, { origin: "" }]) {
      assert.equal((await post(path, reviewer, enrollment, headers)).status, 403);
    }
    assert.equal((await post(path, reviewer, { ...enrollment, checkedRoster: false })).status, 400);
    assert.equal((await post(path, reviewer, { ...enrollment, role: "admin" })).status, 400);
    const race = await Promise.all([post(path, reviewer, enrollment), post(path, reviewer, enrollment)]);
    assert.deepEqual(race.map(r => r.status).sort(), [204, 409]);
    assert.equal((await get("profiles", pending)).status, 401);
    member = await login(student);
    assert.equal((await read("session", member)).status, "approved");
    assert.equal((await get("reviews", member)).status, 403);
    assert.equal((await read("profiles", member)).pagination.total, 0);
    assert.equal((await get("profiles/p001", member)).status, 404);
  });

  await t.test("own opt-in profile, private fields, directory filters, pagination, hiding and validation", async () => {
    for (const change of [{ id: "p001" }, { role: "admin" }, { batch: 2029 }, { skills: [{}] },
      { published: "true" }, { headline: "" }]) {
      assert.equal((await post("me/profile", member, { ...listing, ...change })).status, 400);
    }
    assert.equal((await post("me/profile", member, listing)).status, 204);
    const detail = await read("profiles/" + id, member);
    assert.deepEqual(detail.data, { id, name: student.name, batch: 2028, department: "MCA",
      role: "student", verification: "verified", skills: listing.skills, headline: listing.headline });
    const filtered = await read("profiles?role=student&department=mca&batch=2028&skill=Java&verification=verified&q=Java", member);
    assert.deepEqual(filtered.data, [detail.data]);
    const links = { leetcode: "https://leetcode.com/u/demo/", unstop: "https://unstop.com/u/demo" };
    assert.equal((await post("me/profile", member, { ...listing, links: { ...links, github: "" } })).status, 204);
    assert.deepEqual((await read("me/profile", member)).data.links, links);
    assert.deepEqual((await read("profiles/" + id, member)).data.links, links);
    assert.equal((await post("me/profile", member, { ...listing, links: { github: "javascript:alert(1)" } })).status, 400);
    assert.equal((await post("me/profile", member, listing)).status, 204);
    assert.deepEqual((await read("profiles", member)).data[0].links, links);
    assert.equal((await post("me/profile", member, { ...listing, links: {} })).status, 204);
    assert.deepEqual((await read("profiles/" + id, member)).data, detail.data);

    assert.equal((await read("profiles?q=%5B", member)).pagination.total, 0);
    assert.equal((await read("profiles?limit=1&page=2", member)).data.length, 0);
    for (const path of ["profiles?page=0", "profiles?q=a&q=b", "profiles/invalid.id"]) {
      assert.equal((await get(path, member)).status, 400);
    }
    assert.equal((await post("me/profile", member, { published: false })).status, 204);
    assert.equal((await get("profiles/" + id, member)).status, 404);
    assert.equal((await post("me/profile", member, listing)).status, 204);
  });

  await t.test("Hub shares only opted-in interests and ideas on a visible student profile", async () => {
    const interests = { intro: "Curious about data", interests: ["Data"], goals: [], skills: ["Python"],
      learning: ["Finance"], level: "Beginner", collaboration: ["Project partner"] };
    const idea = { title: "Study group", type: "Learning partner", skills: [], description: "Compare datasets" };
    assert.equal((await post("me/hub/interests", reviewer, { interests })).status, 403);
    assert.equal((await post("me/hub/interests", member, { interests })).status, 204);
    assert.equal((await post("me/hub/ideas", member, { ...idea, author: "other" })).status, 400);
    assert.equal((await post("me/hub/ideas", member, { ...idea, title: "name@example.com" })).status, 400);
    const response = await post("me/hub/ideas", member, idea);
    assert.equal(response.status, 201);
    const { data } = await response.json();
    const row = (await read("profiles?hub=1", member)).data[0];
    assert.deepEqual(row.interests, interests);
    assert.deepEqual(row.ideas, [data]);
    assert.equal(row.email, undefined);
    assert.equal(row.owner, undefined);
    assert.equal((await read("profiles/" + id, member)).data.ideas, undefined);
    assert.equal((await post("me/profile", member, { published: false })).status, 204);
    assert.deepEqual((await read("profiles?hub=1", member)).data, []);
    assert.equal((await post("me/hub/ideas", member, idea)).status, 409);
    assert.equal((await post("me/profile", member, listing)).status, 204);
    assert.equal((await post("me/hub/interests", member, { interests: null })).status, 204);
    assert.equal((await post("me/hub/ideas/" + data.id + "/remove", member, {})).status, 204);
    const cleared = (await read("profiles?hub=1", member)).data[0];
    assert.equal(cleared.interests, undefined);
    assert.deepEqual(cleared.ideas, []);
  });

  await t.test("suspension removes an existing listing for other students and ends every old session", async () => {
    const other = { ...student, sub: "300000000000000000003", email: "2628mca0001@kiet.edu" };
    await login(other);
    const otherId = (await read("reviews", reviewer)).data[0].profileId;
    assert.equal((await post("reviews/" + otherId, reviewer, enrollment)).status, 204);
    const peer = await login(other);
    assert.equal((await post("me/profile", peer, listing)).status, 204);
    const first = await read("profiles?limit=1", peer);
    assert.equal(first.pagination.totalPages, 2);
    assert.notEqual(first.data[0].id, (await read("profiles?limit=1&page=2", peer)).data[0].id);
    const secondSession = await login(student);
    assert.equal((await post("reviews/" + id, reviewer, { action: "suspend", revision: 1 })).status, 204);
    for (const session of [member, secondSession]) assert.equal((await get("profiles", session)).status, 401);
    assert.equal((await get("profiles/" + id, peer)).status, 404);
    assert.equal((await get("profiles", await login(student))).status, 403);
    assert.equal((await post("reviews/" + id, reviewer, { ...enrollment, revision: 2 })).status, 204);
    assert.equal((await get("profiles", secondSession)).status, 401);
    const decisions = (await Membership.findById(student.sub)).decisions;
    assert.deepEqual(decisions.map(d => d.action), ["approve", "suspend", "approve"]);
    assert.ok(decisions.every(d => d.reviewer === staff.sub));
  });

  await t.test("rejection survives repeat sign-in and renewal requires expiry", async () => {
    const rejected = { ...student, sub: "400000000000000000004", email: "2628mca0002@kiet.edu" };
    await login(rejected);
    const row = (await read("reviews", reviewer)).data[0];
    assert.equal((await post("reviews/" + row.profileId, reviewer, { action: "reject", revision: 0 })).status, 204);
    const denied = await login(rejected);
    assert.equal((await read("session", denied)).status, "rejected");
    assert.equal((await get("profiles", denied)).status, 403);
    const renewal = { ...enrollment, revision: 3, action: "renew" };
    assert.equal((await post("reviews/" + id, reviewer, renewal)).status, 409);
    const before = await login(student);
    await Membership.updateOne({ _id: student.sub }, { validUntil: new Date(0) });
    assert.equal((await get("profiles", before)).status, 403);
    assert.equal((await post("reviews/" + id, reviewer, renewal)).status, 204);
    assert.equal((await get("profiles", before)).status, 401);
  });

  await require("../test-support/messaging")({
    t, read, get, post, origin, request, cookieValue, login, external, reviewer, id, listing, setScanner
  });

  await t.test("logout, expiry, no raw session tokens or private data in request logs", async () => {
    const cookie = await login(student);
    assert.equal((await post("logout", cookie, {})).status, 204);
    assert.equal((await get("session", cookie)).status, 401);
    const rows = JSON.stringify(await Session.find().lean());
    assert.equal(rows.includes(reviewer.split("=")[1]), false);
    await Session.updateMany({}, { expiresAt: new Date(0) });
    assert.equal((await get("reviews", reviewer)).status, 401);
    assert.doesNotMatch(logs.join(""), /@kiet\.edu|gmail|Hello mentor|cc-session|code=|Example Student|nonce=|state=/i);
  });
});
