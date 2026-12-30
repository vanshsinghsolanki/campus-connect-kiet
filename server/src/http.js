"use strict";

const { randomUUID } = require("node:crypto");

// Only errors constructed here can provide a public message and code.
class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function requestLog(write) {
  return (req, res, next) => {
    const requestId = randomUUID();
    const start = performance.now();
    res.setHeader("X-Request-ID", requestId);
    res.once("close", () => {
      // Route templates only. Raw URLs, headers, bodies and IPs may contain personal data.
      write(JSON.stringify({
        requestId, method: req.method, route: req.route?.path ?? null,
        status: res.writableFinished ? res.statusCode : null,
        code: res.locals.errorCode, durationMs: Math.round(performance.now() - start)
      }));
    });
    next();
  };
}

function publicError(error) {
  if (error instanceof ApiError) return error;
  if (error.type === "entity.too.large") {
    return new ApiError(413, "BODY_TOO_LARGE", "Request too large. Files can be up to 8 MiB and JSON up to 16 KiB.");
  }
  if (error.status === 415) {
    return new ApiError(415, "UNSUPPORTED_ENCODING", "Unsupported request encoding.");
  }
  if (error.status === 400) {
    return new ApiError(400, "BAD_REQUEST", "Malformed request.");
  }
  return new ApiError(500, "INTERNAL_ERROR", "An unexpected server error occurred.");
}

function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error);
  const { status, code, message } = publicError(error);
  res.locals.errorCode = code;
  res.status(status).json({ error: { code, message, requestId: res.getHeader("X-Request-ID") } });
}

module.exports = { ApiError, handleError, requestLog };
