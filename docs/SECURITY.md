# Security boundaries

## Current scope

The API exposes public sample profiles. Do not import real student records, ID documents, private messages or application data. Demo login, verification badges and browser storage do not prove identity. Even a browser session with every menu visible has no additional API permissions.

- Keep credentials in untracked local environment variables or deployment secrets. Do not serve the repository root when it contains secrets. Publish only the frontend files. Rotate any exposed credentials.
- The service sets Helmet headers, limits JSON to 16 KiB, validates profile queries and IDs, escapes literal search text and returns a public field list. Internal errors use generic messages. Request logs omit raw URLs, payloads, credentials and IPs.
- The server rejects unlisted browser origins. Requests without an Origin header can still read these public routes. [CORS](https://expressjs.com/en/resources/middleware/cors/) cannot authorize a user.
- The quota is per IP in process memory. It resets on restart. Before placing the service behind a proxy, [verify the trusted proxy chain](https://expressjs.com/en/guide/behind-proxies/) and forwarded header handling. Multiple instances need shared limiting or an upstream policy. Keep probes inexpensive and monitor them separately.
- The seed executes the repository's JavaScript fixture. Use a reviewed checkout and a dedicated development database. Production mode blocks it. A mistaken development URI can still point to another database, so separate credentials by environment.

## Before accepting student data

Require verified accounts, server-managed roles and resource ownership. Reject privileged roles at signup. If using cookie sessions, require HTTPS, HttpOnly, Secure, appropriate SameSite and CSRF protection. Define revocation, expiry, password recovery and abuse controls. Check conversation membership and block rules for HTTP and socket operations. Decide consent, retention, deletion, export and incident handling before a pilot.

Run `npm ci`, `npm test` with an isolated database and `npm audit --omit=dev` in the server directory. Review dependency updates and repeat the checks. Passing automated checks covers only the cases tested.
