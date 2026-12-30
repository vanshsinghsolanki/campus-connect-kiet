"use strict";

// Identity policy for one campus. Changing institutions requires an explicit policy review.
const domain = "kiet.edu";

function identitySettings(env, production, ConfigError) {
  const origin = env.APP_ORIGIN;
  const clientId = env.OIDC_CLIENT_ID?.trim();
  const clientSecret = env.OIDC_CLIENT_SECRET?.trim();
  const reviewers = (env.REVIEWER_IDS || "").split(",").map(v => v.trim()).filter(Boolean);

  const alumniId = env.ALUMNI_CLIENT_ID?.trim();
  const alumniSecret = env.ALUMNI_CLIENT_SECRET?.trim();
  if ((alumniId || alumniSecret) && (!alumniId || !alumniSecret || alumniId === clientId || !clientId)) {
    throw new ConfigError("Use a separate Google client ID and secret for alumni, or leave both blank.");
  }
  const alumni = alumniId ? { clientId: alumniId, clientSecret: alumniSecret } : null;
  if (!production && !clientId && !clientSecret && !reviewers.length) return null;
  if (!origin || !URL.canParse(origin) || new URL(origin).origin !== origin ||
      !(origin.startsWith("https://") || (!production && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)))) {
    throw new ConfigError("APP_ORIGIN must be an exact HTTPS origin or a local development origin.");
  }
  if (!clientId || !clientSecret || !reviewers.length || reviewers.some(id => !/^[0-9]{10,32}$/.test(id))) {
    throw new ConfigError("Set Google client credentials and immutable staff subject IDs.");
  }
  return Object.freeze({ domain, origin, clientId, clientSecret, alumni, reviewers: Object.freeze(reviewers) });
}

module.exports = { identitySettings };
