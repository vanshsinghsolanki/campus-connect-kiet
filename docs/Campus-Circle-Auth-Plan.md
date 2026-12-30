# Campus Circle — Authentication and Email Verification Plan

> Historical planning document. The [current portal](../server/README.md) uses Google Workspace, Express sessions and college approval. Follow the [deployment guide](DEPLOYMENT_GUIDE.md) for current setup.

## Current state

The existing browser application uses a demo-only session in `CC.auth`. It is not a security boundary. The Node.js/Express API currently exposes read-only profile endpoints and has no account registration, session validation, email verification, or authorization middleware.

Campus Circle's current branch therefore contains only local demonstration data and browser-local editing. It must not use the demo session to authorize private data or real student-to-student actions.

## Recommended first production path: Firebase Authentication + existing Express/MongoDB API

For this project's existing stack, Firebase Authentication is a practical low-cost option for the first secure account layer:

- Use email/password registration with mandatory email verification.
- Firebase sends verification and password-reset emails; a separate OTP vendor is not required for this flow.
- Keep MongoDB as the application database. Store the Firebase UID as an external identity key on the existing account/profile mapping; do not create a second student identity.
- The browser obtains a Firebase ID token after sign-in and sends it as a Bearer token to Express.
- Express verifies the token using Firebase Admin SDK, then resolves the corresponding Campus Connect account and enforces ownership/role checks.
- Only a verified account may access protected Campus Circle write routes.
- Do not trust a client-supplied UID, role, course, batch, or verification flag.

Firebase's official documentation currently lists email address verification email quota on the no-cost Spark plan as 1,000 emails/day. Firebase's email-link sign-in quota is much lower (5/day on Spark), so do not choose email-link OTP as the initial login method without checking the current quota and billing requirements. Email/password plus verified-email gating is the recommended initial flow.

References:
- Firebase Authentication docs: https://firebase.google.com/docs/auth
- Firebase Authentication limits: https://firebase.google.com/docs/auth/limits
- Firebase pricing: https://firebase.google.com/pricing/

## Alternative if six-digit email OTP is a strict requirement: Supabase Auth

Supabase Auth supports six-digit email OTP and email/password authentication. Its Free plan currently includes 50,000 monthly active users, but its built-in email provider is limited to 2 emails/hour per project on every plan. For a real student pilot, configure a custom SMTP provider and review the provider's current sending limits and pricing.

Supabase Auth can act as the identity provider while the existing MongoDB remains the Campus Connect application database. Do not move or duplicate the existing profile data into Supabase merely to use its Auth service.

References:
- Supabase pricing: https://supabase.com/pricing
- Supabase email OTP: https://supabase.com/docs/guides/auth/auth-email-passwordless
- Supabase Auth rate limits: https://supabase.com/docs/guides/auth/rate-limits

## Provider abstraction to implement in the backend phase

Keep provider-specific code behind a small interface:

- `verifyAccessToken(token)` — validates signature, issuer, audience, expiry and provider claims.
- `getIdentityClaims(token)` — returns the immutable provider subject (Firebase UID or Supabase user ID) and verified-email status.
- `requireAuthenticated` — rejects missing or invalid tokens.
- `requireVerifiedEmail` — rejects identities without verified email.
- `loadCampusAccount` — maps provider subject to the existing Campus Connect account.
- `requireProfileOwner` / role policy — enforces resource ownership and least privilege.

Provider selection should be configuration-driven (for example, `AUTH_PROVIDER=firebase` or `AUTH_PROVIDER=supabase`). Secrets and service-account credentials belong in deployment secrets or untracked environment files, never in GitHub source control or browser JavaScript.

## Security controls required before enabling real Circle actions

1. Verify provider-issued tokens on every protected API request.
2. Require verified email; for KIET-only access, also validate an approved institutional email domain or a separately approved student verification process. Do not assume an email domain alone proves current enrollment.
3. Use secure, HttpOnly, SameSite cookies if adopting cookie sessions; otherwise carefully manage short-lived bearer tokens and refresh behaviour.
4. Add CSRF protection when cookie-based authentication is used.
5. Add rate limits for OTP, login, profile updates, requests, reports and idea submissions.
6. Validate and normalize all input server-side.
7. Enforce profile visibility and ownership in database queries, not only in the UI.
8. Keep phone numbers, personal email addresses and private fields out of public profile responses.
9. Add audit logging for moderation and sensitive account actions.
10. Add account deletion/export and privacy retention procedures before a real student pilot.

## Rollout sequence

- Phase A (current feature branch): frontend demonstration only; sample profiles and local-only edits/ideas; no real connection or messaging APIs.
- Phase B: configure one identity provider, verify tokens in Express, map identity to existing profile records, and add protected self-profile read/write endpoints.
- Phase C: implement server-side interest profiles, discovery queries and matching; apply visibility rules.
- Phase D: implement connection requests and collaboration applications with authorization, rate limits, block/report controls and audit events.
- Phase E: test abuse cases, regression-test existing modules, configure production secrets and deploy the API separately from GitHub Pages.

## Explicit non-goals for this frontend phase

- No production authentication is claimed.
- No email OTP is sent.
- No student identity is verified.
- No real connection request, private message or application is transmitted.
- LocalStorage is demonstration persistence only and must never be used to protect sensitive information.
