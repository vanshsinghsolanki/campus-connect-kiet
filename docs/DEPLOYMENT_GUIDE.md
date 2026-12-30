# KIET portal setup and handover

The [public preview](../README.md) can stay on GitHub Pages. Host the college portal separately on a college-controlled HTTPS origin. Keep the project root, HTML and assets alongside `server/`. Start the Node service from `server/` and route HTTPS traffic to it. Never expose the checkout through a static file server. Obtain KIET authorization before handling real student data.

## 1. Agree on access with college IT

- Confirm the managed Google Workspace domain is exactly `kiet.edu`. Check student address formats for every course, including lateral entry and integrated programmes. The current rule expects two admission digits, two graduation digits, 2–12 course letters and four registration digits.
- Identify staff who can check the official enrollment roster. Require individual managed accounts with MFA and a documented backup reviewer. Keep the roster outside Campus Connect. The app stores each decision, not a copy of the roster.
- Confirm the 120-day approval period, removal process, student notice, retention periods, incident contact and backup policy. The app does not automatically learn about withdrawals. Staff must suspend access promptly.
- Give reviewers access through their own college account. They do not need MongoDB, GitHub, cloud-owner credentials or the Google client secret.

## 2. Register the Google sign-in client

In a KIET-owned Google Cloud project, configure an internal Google Workspace audience and a web application OAuth client. Request only `openid email profile`. Register the exact redirect URI on the portal host, for example `https://portal.example.edu/auth/callback`. For local testing register a separate development client with `http://127.0.0.1:4000/auth/callback`. Use the same host and port in the browser and APP_ORIGIN.

For alumni, use a separate college-controlled project configured for an external Google audience, with its own web client and the same portal callback. Keep the internal Workspace client restricted to KIET. Leave alumni credentials unset until the college has a procedure to verify degrees and identity. See [Google audience settings](https://developers.google.com/workspace/guides/configure-oauth-consent).

College IT must identify each reviewer's immutable Google subject ID from an authorized identity source. Verify these assignments with test accounts. Never accept a caller-supplied ID or put real IDs in the repository. See [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

| Server setting | Value |
| --- | --- |
| NODE_ENV | `production` for hosting. Development is loopback only. |
| APP_ORIGIN | Exact public HTTPS origin with no trailing slash or path |
| OIDC_CLIENT_ID, OIDC_CLIENT_SECRET | Credentials for this environment's Google web client |
| ALUMNI_CLIENT_ID, ALUMNI_CLIENT_SECRET | Optional external Google client pair for college-invited personal Gmail accounts |
| FILE_SCANNER | Blank disables uploads. Set to `clamav` only after validating the scanner. |
| REVIEWER_IDS | Comma-separated numeric Google subject IDs for authorized staff |
| MONGODB_URI | Application connection string with the named database `campus_connect` |
| PORT | Listener port, default 4000 |
| RATE_LIMIT_PER_MINUTE | Per-process IP limit, default 100. Apply separate limits at the trusted ingress. |

Store secrets in deployment settings. Leave ALLOWED_ORIGINS unset for same-origin use. To offboard staff, remove the ID, restart all instances and invalidate their existing sessions in the controlled maintenance process. Check access again before any reassignment.

## 3. Prepare the database

Use a dedicated application identity limited to the application database and cluster. Give it only the required collection operations and permission to inspect indexes. Keep schema maintenance separate. Restrict Atlas network access to the backend hosts, enable TLS, and review human and AI client access. Never use an Atlas admin login as the app login.

From `server/` run `npm ci --omit=dev`. In a separate maintenance job inject SETUP_MONGODB_URI for the intended database along with the portal environment. Run `npm run setup-db` once. It adds missing indexes, checks their definitions and never drops existing indexes. Resolve conflicts manually. Remove the maintenance secret from the runtime. Do not load sample records. Verify a backup and a restore before a student rollout.

## 4. Prepare messaging

- Set up a private, maintained ClamAV daemon and `clamdscan` on the application host. Keep definitions current. Permit streams of at least 8 MiB, restrict access to the daemon and test its timeouts and resource limits. Run a clean file check, a scanner rejection check and an outage check through staging. Use synthetic data. Uploads use standard input and only a positive result allows storage. Do not forward private files to public scanning services.
- Set ingress body and time limits that allow the 8 MiB upload route while protecting login and JSON routes. Plan storage for message contents, private files, indexes and backups. The 24 MiB per-sender allowance does not reserve database capacity. Keep uploads off if capacity or scanning is uncertain. Use distributed limits before running multiple instances.
- Agree on a help channel for harassment, a block policy and retention with KIET. Staff can suspend accounts through the review screen. That role has no chat-reading permission.

## 5. Launch and verify

1. Start with `npm start` behind an HTTPS-only ingress. Limit direct network access to the Node port. Preserve the origin and strip untrusted forwarded headers. Verify proxy behavior, quotas and simultaneous logins on campus Wi-Fi. Redact the callback query string and cookies from host logs.
2. Check `/api/v1/health/ready`. Verify signed-out directory requests fail. Check that personal Gmail cannot use the student route and an unlisted staff account cannot review members.
3. Sign in with a KIET test student. Verify only the pending screen appears. In a separate browser, sign in with a designated staff account and compare the name and address to the official roster before approving.
4. Sign in again as the student. Confirm publishing is optional and a second approved student can search only published profiles. Suspend the first student. Check that old sessions fail and their profile disappears.
5. For invited alumni, check the graduate’s identity, Gmail ownership, degree, year and course against trusted records outside the app. Issue the one-time code through the staff panel. Deliver it privately. Try revoking an unused code. Test redemption with the matching Gmail account and leave the code blank on subsequent visits. No degree scan is needed.
6. Use two accounts to test direct chat and both block directions. Confirm a third account and a blocked account cannot download an attachment. Verify server logs and proxy logs exclude private contents and codes.
7. Review errors, privacy controls and accessibility with KIET before issuing the portal URL. If validation fails, close ingress and investigate. Never roll back to a public profile API against the private database.
