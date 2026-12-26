"use strict";

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const Profile = require("./models/profile");
const { createProfilesRouter } = require("./routes/profiles");
const { ApiError, handleError, requestLog } = require("./http");

function createApp({
  ProfileModel = Profile,
  isDatabaseReady = () => false,
  allowedOrigins = [],
  rateLimitPerMinute = 100,
  log = console.log
} = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(requestLog(log));
  app.use(helmet());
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

  // A client exhausting its search budget must not make a healthy instance fail a probe.
  app.get("/api/v1/health/live", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/v1/health/ready", requireDatabase, (_req, res) => res.json({ status: "ready" }));

  app.use("/api", rateLimit({
    windowMs: 60000,
    limit: rateLimitPerMinute,
    standardHeaders: true,
    legacyHeaders: false,
    handler(_req, _res, next) {
      next(new ApiError(429, "RATE_LIMITED", "Too many requests. Try again later."));
    }
  }));
  app.use(express.json({ limit: "16kb", strict: true }));
  app.use("/api/v1/profiles", requireDatabase, createProfilesRouter(ProfileModel));

  app.use((_req, _res, next) => next(new ApiError(404, "NOT_FOUND", "Route not found.")));
  app.use(handleError);
  return app;
}

module.exports = { createApp };
