"use strict";

// Standalone practice environment only. npm start never loads this module or the test provider.
const { randomBytes, randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const mongoose = require("mongoose");
const { createApp } = require("../src/app");
const { ApiError } = require("../src/http");
const { prepareIndexes } = require("../src/indexes");
const { scanWithClamAV } = require("../src/attachments");
const Membership = require("../src/models/membership");
const Profile = require("../src/models/profile");
const { college, student, staff } = require("./college");

const args = process.argv.slice(2);
const manual = args.includes("--review");
const clamav = args.includes("--clamav");
const local = "http://127.0.0.1:4000";
const origin = args.find(arg => arg.startsWith("--origin="))?.slice(9) ?? local;
const paired = origin !== local;
const accounts = {
  a: { ...student, name: "Asha Demo" },
  b: { sub: "300000000000000000003", name: "Karan Demo", email: "2628mca0001@kiet.edu" }
};
if (manual) accounts.staff = staff;
const pins = new Map();
const sample = Buffer.from("Campus Connect practice file\nProject topic: Campus library\n");

async function sampleOnly(bytes) {
  if (!bytes.equals(sample)) {
    throw new ApiError(422, "SAMPLE_ONLY", "Practice mode accepts only the sample.txt linked at the top of this page.");
  }
  return true;
}

async function prepareStudents() {
  for (const [key, person] of Object.entries(accounts)) {
    if (key === "staff") continue;
    const data = { _id: person.sub, name: person.name, email: person.email };
    if (!manual) {
      data.status = "approved";
      data.validUntil = new Date(Date.now() + 86400000);
    }
    const member = await Membership.create(data);
    const skills = key === "a" ? ["Python", "SQL"] : ["Java", "JavaScript"];
    await Profile.create({
      id: member.profileId, name: member.name, department: "MCA", batch: 2028, role: "student",
      verification: "verified", published: !manual, skills, headline: "Learning " + skills.join(" and ")
    });
  }
}

function practicePage() {
  const buttons = Object.entries(accounts).map(([key, person]) =>
    '<button name="account" value="' + key + '">' + person.name + '</button>').join("");
  const login = `<section id="login" class="welcome" hidden>
    <div>
      <p class="eyebrow">Campus Connect · Local practice</p>
      <h1>Choose a test account</h1>
      <p class="lead">Use a regular window for Asha and a private window for Karan.</p>
      <form action="/auth/start" method="post" autocomplete="off">
        ${paired ? '<label>Account code from your terminal<input type="password" name="pin" required maxlength="20" autocomplete="off"></label>' : ""}
        <div class="actions">${buttons}</div>
      </form>
      <button id="signin" hidden></button><span id="alumni-login" hidden></span>
    </div>
    <aside class="panel">
      <h2>${manual ? "Try the college review" : "Try a direct message"}</h2>
      <p>${manual ? "Sign in as Test Reviewer, approve both test accounts and sign out. Each student needs to sign in after approval and publish their own listing." :
        "Both fictional profiles are already approved and published in this practice database."}</p>
      <ol><li>Search for the other student.</li><li>Choose Message and send a note.</li>
      <li>Open Messages in the other window to reply.</li></ol>
      <p>Sign-in is simulated. No Google account, real student details or password needed.</p>
    </aside></section>`;
  const notice = `<div class="wrap"><strong>Local practice · Fictional accounts only</strong>
    <p>Data resets on restart. ${clamav ? "ClamAV checks uploads." :
    'Only the <a href="/sample.txt" download>sample.txt</a> file is allowed. Download it here, then attach it in Messages.'}</p></div>`;
  const template = readFileSync(resolve(__dirname, "../public/index.html"), "utf8");
  const shell = clamav ? template : template.replace(/accept="image\/jpeg,[^"]+"/,
    'accept="text/plain" data-hint="Practice mode accepts only the supplied sample.txt."');
  return shell
    .replace(/<section id="login"[\s\S]*?<\/section>/, login)
    .replace("</header>", "</header>" + notice)
    .replace("<title>", "<title>Local practice · ");
}

function practiceApp() {
  const provider = college(origin);
  const html = practicePage();
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.headers.host !== new URL(origin).host) return res.sendStatus(403);
    if (paired && req.headers["x-forwarded-proto"] !== "https") return res.sendStatus(403);
    if (!paired && (req.headers.forwarded || req.headers["x-forwarded-for"])) return res.sendStatus(403);
    // Keep the loopback IP limit. Never derive an identity from forwarded headers.
    delete req.headers["x-forwarded-for"];
    delete req.headers.forwarded;
    next();
  });
  const headers = helmet({ referrerPolicy: { policy: "same-origin" }, contentSecurityPolicy: { directives: {
    "upgrade-insecure-requests": null, "frame-ancestors": ["'none'"], "form-action": ["'self'"]
  } } });
  app.get(["/", "/index.html"], headers, (_req, res) => res.send(html));
  app.get("/sample.txt", headers, (_req, res) => res.attachment("sample.txt").send(sample));

  app.post("/auth/start", rateLimit({ windowMs: 60000, limit: 15, legacyHeaders: false }),
    express.urlencoded({ extended: false, limit: "1kb", parameterLimit: 2 }), (req, res, next) => {
      const key = req.body?.account;
      if (req.get("origin") !== origin || typeof key !== "string" || !Object.hasOwn(accounts, key) ||
          (paired && req.body.pin !== pins.get(key))) {
        return res.status(403).type("text").send("Invalid practice login. Go back and check the account and code.");
      }
      // Let the normal login route create state and PKCE. Only the test provider handles the redirect.
      const redirect = res.redirect.bind(res);
      res.redirect = (status, url) => {
        if (status !== 303 || new URL(url).origin !== "https://accounts.google.com") return res.sendStatus(403);
        return redirect(303, provider.callback(url, accounts[key]));
      };
      next();
    });
  app.use(createApp({
    // All three practice sessions share one loopback IP. Per-account send limits still apply.
    ...provider, rateLimitPerMinute: 300, isDatabaseReady: () => mongoose.connection.readyState === 1,
    scan: clamav ? scanWithClamAV : sampleOnly, log: () => {}
  }));
  return app;
}

let database, server;
async function stop() {
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
  if (database) await database.stop();
}

async function run() {
  if (process.env.NODE_ENV === "production" ||
      (paired && !/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(origin)) ||
      args.some(arg => !["--review", "--clamav", "--origin=" + origin].includes(arg))) {
    throw new Error("Use npm run local in development. Optional flags are --review, --clamav and --origin=https://machine.network.ts.net");
  }
  if (clamav) await scanWithClamAV(sample);
  console.log("Starting private temporary MongoDB. The first run downloads a MongoDB binary.");
  const auth = { enable: true, customRootName: "localOnly", customRootPwd: randomUUID() };
  const mongoArgs = ["--wiredTigerCacheSizeGB", "0.25"];
  if (process.platform !== "win32") mongoArgs.push("--nounixsocket");
  database = await MongoMemoryServer.create({
    binary: { version: "7.0.24" }, auth,
    instance: { ip: "127.0.0.1", args: mongoArgs }
  });
  await mongoose.connect(database.getUri("campus_practice"), {
    authSource: "admin", user: auth.customRootName, pass: auth.customRootPwd, autoIndex: false
  });
  await prepareIndexes();
  await prepareStudents();
  if (paired) {
    for (const [key, person] of Object.entries(accounts)) {
      pins.set(key, randomBytes(8).toString("hex"));
      console.log(person.name + " practice code (keep private)  " + pins.get(key));
    }
  }
  server = practiceApp().listen(4000, "127.0.0.1");
  await once(server, "listening");
  console.log("Open " + origin + " in two separate browser profiles. Ctrl+C stops the lab.");
  console.log(clamav ? "ClamAV is connected." : "Only the supplied sample.txt is accepted. No malware scanner is running.");
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

run().catch(async error => {
  console.error(error.code === "EADDRINUSE" ? "Port 4000 is in use. Stop the other local server first." : error.message);
  await stop();
  process.exitCode = 1;
});
