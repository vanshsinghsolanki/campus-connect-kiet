# KIET portal setup and handover

The [public preview](../README.md) can stay on GitHub Pages. Host the college portal separately on a college-controlled HTTPS origin. Deploy only the Node service. Obtain KIET authorization before handling real student data.

## 1. Agree on access with college IT

- Confirm the managed Google Workspace domain is exactly `kiet.edu`. Check student address formats for every course, including lateral entry and integrated programmes. The current rule expects two admission digits, two graduation digits, 2–12 course letters and four registration digits.
- Identify staff who can check the official enrollment roster. Require individual managed accounts with MFA and a documented backup reviewer. Keep the roster outside Campus Connect. The app stores each decision, not a copy of the roster.
- Confirm the 120-day approval period, removal process, student notice, retention periods, incident contact and backup policy. The app does not automatically learn about withdrawals. Staff must suspend access promptly.
- Give reviewers access through their own college account. They do not need MongoDB, GitHub, cloud-owner credentials or the Google client secret.

## 2. Register the Google sign-in client

In a KIET-owned Google Cloud project, configure an internal Google Workspace audience and a web application OAuth client. Request only `openid email profile`. Register the exact redirect URI on the portal host, for example `https://portal.example.edu/auth/callback`. For local testing register a separate development client with `http://127.0.0.1:4000/auth/callback`. Use the same host and port in the browser and APP_ORIGIN.

College IT must identify each reviewer's immutable Google subject ID from an authorized identity source. Verify these assignments with test accounts. Never accept a caller-supplied ID or put real IDs in the repository. See [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

| Server setting | Value |
| --- | --- |
| NODE_ENV | `production` for hosting. Development is loopback only. |
| APP_ORIGIN | Exact public HTTPS origin with no trailing slash or path |
| OIDC_CLIENT_ID, OIDC_CLIENT_SECRET | Credentials for this environment's Google web client |
| REVIEWER_IDS | Comma-separated numeric Google subject IDs for authorized staff |
| MONGODB_URI | Application connection string with the named database `campus_connect` |
| PORT | Listener port, default 4000 |
| RATE_LIMIT_PER_MINUTE | Per-process IP limit, default 100. Apply separate limits at the trusted ingress. |

Store secrets in deployment settings. Leave ALLOWED_ORIGINS unset for same-origin use. To offboard staff, remove the ID, restart all instances and invalidate their existing sessions in the controlled maintenance process. Check access again before any reassignment.

## 3. Prepare the database

Use a dedicated application identity limited to the application database and cluster. Give it only the required collection operations and permission to inspect indexes. Keep schema maintenance separate. Restrict Atlas network access to the backend hosts, enable TLS, and review human and AI client access. Never use an Atlas admin login as the app login.

From `server/` run `npm ci --omit=dev`. In a separate maintenance job inject SETUP_MONGODB_URI for the intended database along with the portal environment. Run `npm run setup-db` once. It adds missing indexes, checks their definitions and never drops existing indexes. Resolve conflicts manually. Remove the maintenance secret from the runtime. Do not load sample records. Verify a backup and a restore before a student rollout.

## 4. Launch and verify

1. Start with `npm start` behind an HTTPS-only ingress. Limit direct network access to the Node port. Preserve the origin and strip untrusted forwarded headers. Verify proxy behavior, quotas and simultaneous logins on campus Wi-Fi. Redact the callback query string and cookies from host logs.
2. Check `/api/v1/health/ready`. Verify signed-out directory requests fail. Check that personal Gmail and an unauthorized staff account cannot enroll.
3. Sign in with a KIET test student. Verify only the pending screen appears. In a separate browser, sign in with a designated staff account and compare the name and address to the official roster before approving.
4. Sign in again as the student. Confirm publishing is optional and a second approved student can search only published profiles. Suspend the first student. Check that old sessions fail and their profile disappears.
5. Review errors, privacy controls and accessibility with KIET before issuing the portal URL. If validation fails, close ingress and investigate. Never roll back to a public profile API against the private database.
