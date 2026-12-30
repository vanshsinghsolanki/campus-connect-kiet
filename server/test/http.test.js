"use strict";

const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");
const { createApp } = require("../src/app");

async function serve(t, options) {
  const server = createApp({ log: () => {}, ...options }).listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  return (path, init) => fetch(base + "/api/v1" + path, init);
}

async function checkError(response, status, code) {
  assert.equal(response.status, status);
  const body = await response.json();
  assert.equal(body.error.code, code);
  assert.ok(body.error.requestId);
  assert.equal(body.error.requestId, response.headers.get("x-request-id"));
  assert.doesNotMatch(JSON.stringify(body), /private-value/);
}

test("readiness follows database state and unavailable reads do not reach the model", async t => {
  let ready = false;
  const get = await serve(t, { isDatabaseReady: () => ready });
  assert.equal((await get("/health/live")).status, 200);
  await checkError(await get("/health/ready"), 503, "NOT_READY");
  await checkError(await get("/profiles/p001"), 503, "NOT_READY");
  ready = true;
  assert.deepEqual(await (await get("/health/ready")).json(), { status: "ready" });
  await checkError(await get("/unknown"), 404, "NOT_FOUND");
});

test("profile limits return retry guidance without interrupting probes", async t => {
  const get = await serve(t, { rateLimitPerMinute: 1, isDatabaseReady: () => true });
  await checkError(await get("/profiles?limit=0"), 503, "SIGN_IN_DISABLED");
  const response = await get("/profiles");
  await checkError(response, 429, "RATE_LIMITED");
  assert.ok(Number(response.headers.get("retry-after")) > 0);
  for (const probe of ["live", "ready"]) assert.equal((await get("/health/" + probe)).status, 200);
});

test("preflight permits the exact configured origin and security headers are present", async t => {
  const origin = "https://campus.example";
  const get = await serve(t, { allowedOrigins: [origin] });
  const response = await get("/profiles", {
    method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "GET" }
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.match(response.headers.get("access-control-expose-headers"), /X-Request-ID/i);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  const denied = await get("/profiles", { headers: { Origin: origin + ".other.example" } });
  assert.equal(denied.headers.get("access-control-allow-origin"), null);
  await checkError(denied, 403, "ORIGIN_NOT_ALLOWED");
});

test("bad JSON and oversized requests have stable errors without payload details", async t => {
  const call = await serve(t, { isDatabaseReady: () => true });
  const post = body => call("/profiles", { method: "POST", headers: { "Content-Type": "application/json" }, body });
  await checkError(await post('{"private-value":oops}'), 400, "BAD_REQUEST");
  await checkError(await post(JSON.stringify({ value: "x".repeat(16384) })), 413, "BODY_TOO_LARGE");
  await checkError(await post("{}"), 403, "INVALID_REQUEST");
});

test("unexpected failures log a matching request ID without query, profile ID or credentials", async t => {
  const records = [];
  const get = await serve(t, {
    isDatabaseReady: () => { throw new Error("private-value"); },
    log: line => records.push(JSON.parse(line))
  });
  const response = await get("/profiles/private-value?q=private-value", {
    headers: { Authorization: "Bearer private-value", "X-Request-ID": "private-value" }
  });
  await checkError(response, 500, "INTERNAL_ERROR");
  assert.equal(records.length, 1);
  const [entry] = records;
  assert.equal(entry.requestId, response.headers.get("x-request-id"));
  assert.equal(entry.status, 500);
  assert.equal(entry.code, "INTERNAL_ERROR");
  assert.equal(entry.method, "GET");
  assert.ok(entry.durationMs >= 0);
  assert.doesNotMatch(JSON.stringify(records), /private-value/);
});

test("portal never serves the environment, server files or the demo sign-in paths", async t => {
  const call = await serve(t, { isDatabaseReady: () => true });
  for (const path of ["/.env", "/src/index.js", "/test-support/college.js", "/test-support/local.js",
    "/test-support/preview.js", "/sample.txt", "/assets/js/data.js", "/assets/js/pages/login.js", "/assets/js/pages/messages.js", "/.git/config"]) {
    assert.equal((await call("/../.." + path)).status, 404);
  }
  const shell = await call("/../../register.html");
  assert.match(await shell.text(), /College sign-in/);
  assert.equal(shell.headers.get("cache-control"), "no-store");
  assert.match(shell.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  await checkError(await call("/profiles"), 503, "SIGN_IN_DISABLED");
});

test("KIET homepage is public and protected screens require a server session", async t => {
  const call = await serve(t, {});
  const home = await (await call("/../../")).text();
  assert.match(home, /KIET Deemed to be University/);
  assert.match(home, /college\.js/);
  assert.doesNotMatch(home, /Choose a test account|<script>/);
  const guest = { redirect: "manual", headers: { cookie: "cc-session=preview" } };
  for (const page of ["messages", "my-profile", "admin", "profile", "campus-hub", "events", "resources", "opportunities"]) {
    const res = await call("/../../" + page + ".html", guest);
    assert.equal(res.status, 303);
    assert.equal(res.headers.get("location"), "/login.html");
  }
});
