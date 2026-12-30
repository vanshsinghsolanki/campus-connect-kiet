# Data model

| Collection | Contains | Indexes |
| --- | --- | --- |
| memberships | Private Google subject as _id, verified email and name, random profileId, status, approval expiry, revision and staff decisions | Unique profileId, status and most recent update |
| sessions | Cookie digest as _id, expiry and kind. A login attempt has state, nonce and PKCE verifier. A signed-in session has subject and, for students, revision. | TTL on expiresAt with zero grace period |
| profiles | Directory ID, opt-in flag, name, role, course, graduation year, verification label, headline and skills. Legacy sample fields remain private. | Unique id, compound role/department/batch, verification, skills |

Each collection also has MongoDB's primary key index. The directory joins profiles.id to memberships.profileId. It requires explicit publication and unexpired approval before projecting an allowlist. A legacy sample or an unlinked profile cannot appear. No email or Google subject appears in the directory.

Membership status starts pending. Staff can approve or reject pending requests, suspend approved students, reinstate suspended or rejected students after checking the roster and renew expired approvals. Every decision increments the revision. Expired is computed from validUntil. Sessions expire independently. See [index setup](DEPLOYMENT_GUIDE.md) and [retention limitations](SECURITY.md).
