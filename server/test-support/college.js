"use strict";

// Test-only identity provider. No HTTP requests leave the test process.
const { generateKeyPairSync, sign, randomUUID } = require("node:crypto");
const oidc = require("openid-client");
const { loadConfig } = require("../src/config");

const student = { sub: "100000000000000000001", name: "Example Student", email: "2628mca0000@kiet.edu" };
const staff = { sub: "200000000000000000002", name: "Test Reviewer", email: "example.reviewer@kiet.edu" };

function college(origin, alumni = false) {
  const { identity } = loadConfig({
    NODE_ENV: "test", APP_ORIGIN: origin, MONGODB_URI: "mongodb://127.0.0.1:27017/campus_connect_test",
    ALUMNI_CLIENT_ID: "graduates.test", ALUMNI_CLIENT_SECRET: randomUUID(),
    OIDC_CLIENT_ID: "example.test", OIDC_CLIENT_SECRET: randomUUID(), REVIEWER_IDS: staff.sub
  });
  const credentials = alumni ? identity.alumni : identity;
  const issuer = "https://accounts.google.com";
  const client = new oidc.Configuration({
    issuer, authorization_endpoint: issuer + "/authorize",
    token_endpoint: issuer + "/token", jwks_uri: issuer + "/keys"
  }, credentials.clientId, credentials.clientSecret);
  oidc.enableNonRepudiationChecks(client);
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const key = { ...publicKey.export({ format: "jwk" }), alg: "RS256", kid: "test" };
  const grants = new Map();
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");

  function callback(url, person, invalidSignature = false) {
    const params = new URL(url).searchParams;
    const code = randomUUID();
    grants.set(code, { params, person, invalidSignature });
    const target = new URL(params.get("redirect_uri"));
    target.search = new URLSearchParams({ state: params.get("state"), code });
    return target.href;
  }

  client[oidc.customFetch] = async (url, options) => {
    if (url === issuer + "/keys") return Response.json({ keys: [key] });
    if (url !== issuer + "/token") throw Error("Unexpected network call");
    const body = new URLSearchParams(options.body);
    const grant = grants.get(body.get("code"));
    grants.delete(body.get("code"));
    if (!grant || grant.params.get("code_challenge") !==
        await oidc.calculatePKCECodeChallenge(body.get("code_verifier"))) throw Error("Invalid code or PKCE");
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: issuer, aud: credentials.clientId, exp: now + 180, iat: now, nonce: grant.params.get("nonce"),
      hd: "kiet.edu", email_verified: true, ...grant.person
    };
    const payload = encode({ alg: "RS256", kid: "test" }) + "." + encode(claims);
    const signature = sign("RSA-SHA256", Buffer.from(payload), privateKey);
    if (grant.invalidSignature) signature[0] ^= 1;
    return Response.json({
      token_type: "Bearer", access_token: randomUUID(), id_token: payload + "." + signature.toString("base64url")
    });
  };
  return { identity, client, callback, allowedOrigins: [origin] };
}

module.exports = { college, student, staff };
