"use strict";

const { hasContact } = require("../privacy");
const oidc = require("openid-client");
const { ApiError } = require("../http");

const CALLBACK = "/auth/callback";
const denied = () => new ApiError(403, "COLLEGE_ONLY", "Use an eligible college account.");

// Example student format: two admission digits, two graduation digits, course and four digits.
// This is a routing rule. Only staff can establish enrollment against the official roster.
function studentDetails(email) {
  const match = /^(\d{2})(\d{2})([a-z]{2,12})\d{4}$/.exec(email.split("@")[0]);
  if (!match || Number(match[2]) <= Number(match[1])) throw denied();
  return { department: match[3].toUpperCase(), batch: 2000 + Number(match[2]) };
}

// Called only after the OpenID client has validated the signed Google ID token.
function collegeIdentity(settings, claims) {
  const { domain, reviewers } = settings;
  const subject = claims.sub;
  const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
  const parts = email.split("@");
  if (claims.email_verified !== true || claims.hd !== domain ||
      typeof subject !== "string" || !/^[0-9]{10,32}$/.test(subject) ||
      parts.length !== 2 || parts[1] !== domain || !/^[a-z0-9._-]{1,64}$/.test(parts[0])) throw denied();

  // Reviewers are provisioned outside the portal. A student address cannot become a reviewer.
  const reviewer = reviewers.includes(subject);
  if (reviewer && /^\d{4}/.test(parts[0])) throw denied();
  if (!reviewer) studentDetails(email);
  if (typeof claims.name !== "string" || !claims.name.trim() || hasContact(claims.name)) throw denied();
  return { subject, reviewer, email, name: claims.name.trim().slice(0, 100) };
}

async function discover(settings) {
  const issuer = "https://accounts.google.com";
  const client = await oidc.discovery(new URL(issuer), settings.clientId, settings.clientSecret);
  oidc.enableNonRepudiationChecks(client);
  return client;
}

async function startLogin(client, settings, alumniLogin = false) {
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  const verifier = oidc.randomPKCECodeVerifier();
  const url = oidc.buildAuthorizationUrl(client, {
    redirect_uri: settings.origin + CALLBACK,
    scope: "openid email profile", prompt: "select_account",
    state, nonce, code_challenge_method: "S256",
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    ...(alumniLogin ? {} : { hd: settings.domain })
  });
  return { url, state, nonce, verifier };
}

async function finishLogin(client, settings, flow, search) {
  const callback = new URL(settings.origin + CALLBACK);
  callback.search = search;
  let tokens;
  try {
    tokens = await oidc.authorizationCodeGrant(client, callback, {
      expectedState: flow.state, expectedNonce: flow.nonce, pkceCodeVerifier: flow.verifier
    });
  } catch {
    throw denied();
  }
  return tokens.claims();
}

module.exports = { discover, startLogin, finishLogin, collegeIdentity, studentDetails, CALLBACK };
