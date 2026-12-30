"use strict";

const path = require("node:path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const Profile = require("./models/profile");
const { createProfilesRouter } = require("./routes/profiles");
const myProfile = require("./routes/my-profile");
const { reviewRoutes } = require("./routes/reviews");
const { accessRoutes, showSession } = require("./routes/access");
const { chats } = require("./routes/chats");
const { invitations } = require("./routes/alumni");
const { sessions, requireMember, requireReviewer, requireStudent } = require("./auth/sessions");
const { ApiError, handleError, requestLog } = require("./http");

function createApp({
  isDatabaseReady = () => false,
  identity = null,
  client = null,
  alumniClient = null,
  scan = null,
  allowedOrigins = [],
  rateLimitPerMinute = 100,
  log = console.log
} = {}) {
  const app = express();
  app.locals.alumniEnabled = !!alumniClient;
  app.disable("x-powered-by");
  app.use(requestLog(log));
  app.use(helmet({
    referrerPolicy: { policy: "same-origin" },
    contentSecurityPolicy: { directives: {
      "default-src": ["'self'"], "script-src": ["'self'"], "style-src": ["'self'"],
      "frame-ancestors": ["'none'"], "base-uri": ["'none'"],
      "form-action": ["'self'", "https://accounts.google.com"],
      "upgrade-insecure-requests": identity?.origin.startsWith("https://") ? [] : null
    } }
  }));
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      callback(new ApiError(403, "ORIGIN_NOT_ALLOWED", "Origin not allowed."));
    },
    methods: ["GET", "HEAD", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    exposedHeaders: ["X-Request-ID", "Retry-After"]
  }));

  function requireDatabase(_req, _res, next) {
    if (!isDatabaseReady()) return next(new ApiError(503, "NOT_READY", "Database is unavailable."));
    next();
  }

  app.get("/api/v1/health/live", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/v1/health/ready", requireDatabase, (_req, res) => res.json({ status: "ready" }));
  app.use(["/api", "/auth"], rateLimit({
    windowMs: 60000, limit: rateLimitPerMinute,
    standardHeaders: true, legacyHeaders: false,
    handler(_req, _res, next) {
      next(new ApiError(429, "RATE_LIMITED", "Too many requests. Try again later."));
    }
  }));
  app.use(express.json({ limit: "16kb", strict: true }));

  // Serve only the portal shell. Never mount the repository, demo scripts, .env or test fixtures.
  app.use(express.static(path.resolve(__dirname, "../public"), { cacheControl: false, redirect: false }));
  app.get(["/login.html", "/register.html", "/verify.html", "/campus-hub.html", "/my-profile.html",
    "/messages.html", "/profile.html", "/opportunities.html", "/events.html", "/resources.html"],
  (_req, res) => res.redirect(303, "/"));
  app.get("/api/v1/provider", (_req, res) => res.json({ provider: identity ? "google" : null, alumni: !!alumniClient }));

  app.use(["/auth", "/api/v1"], requireDatabase);
  app.use("/api/v1", (req, _res, next) => {
    const upload = /^\/chats\/[a-f0-9-]{36}\/files$/.test(req.path) && req.is("application/octet-stream");
    if (!["GET", "HEAD"].includes(req.method) &&
        (!identity || req.get("origin") !== identity.origin || (!upload && !req.is("application/json")) ||
         req.get("X-Campus-Request") !== "1")) {
      throw new ApiError(403, "INVALID_REQUEST", "Use the college portal to submit changes.");
    }
    next();
  });
  if (identity && client) {
    const auth = sessions(identity);
    app.use(accessRoutes(identity, client, auth, alumniClient));
    app.use("/api/v1", auth.authenticate);
    app.get("/api/v1/session", showSession);
    app.use("/api/v1/reviews", requireReviewer, reviewRoutes());
    if (alumniClient) app.use("/api/v1/alumni-invites", requireReviewer, invitations());
    app.use("/api/v1/chats", requireMember, chats(scan, auth.refresh));
    app.use("/api/v1/me/profile", requireMember, myProfile);
    app.use("/api/v1/profiles", requireStudent, createProfilesRouter(Profile));
  } else {
    app.use(["/auth", "/api/v1/profiles", "/api/v1/session", "/api/v1/reviews", "/api/v1/me", "/api/v1/chats", "/api/v1/alumni-invites"],
      () => { throw new ApiError(503, "SIGN_IN_DISABLED", "College sign-in has not been configured."); });
  }
  app.use((_req, _res, next) => next(new ApiError(404, "NOT_FOUND", "Route not found.")));
  app.use(handleError);
  return app;
}

module.exports = { createApp };
