# Data model

| Collection | Contains | Indexes |
| --- | --- | --- |
| memberships | Private Google subject as _id, verified email and name, role, graduate course and year where applicable, random profileId, status, approval expiry, revision and staff decisions | Unique profileId, status and most recent update |
| sessions | Cookie digest as _id, expiry and kind. A login attempt has state, nonce, PKCE verifier, client selection and optional invitation digest. Member sessions carry a revision. | TTL on expiresAt with zero grace period |
| profiles | Directory ID, opt-in flag, name, role, course, graduation year, verification label, headline, skills and optional mentor guidance. Legacy sample fields remain private. | Unique id, compound role/department/batch, verification, skills |
| alumniinvites | Gmail address as _id, random inviteId, name, course, year, reviewer, verification time, expiry and code digest | Unique inviteId and TTL on expiresAt |
| chats | Sorted profile ID pair as _id, both members, IDs of blockers and latest activity | Members and latest activity, TTL on purgeAt for unblocked pairs |
| messages | Pair, sender, timestamps, text or private file bytes, detected format and size | TTL on expiresAt, pair and message ID, sender and expiry |

Each collection also has MongoDB's primary key index. The directory joins profiles.id to memberships.profileId. It requires explicit publication and unexpired approval before projecting an allowlist. A legacy sample or an unlinked profile cannot appear. No email or Google subject appears in the directory.

Student membership starts pending. Alumni join approved after redeeming a degree-verified invitation. Staff can approve or reject pending requests, suspend approved students, reinstate suspended or rejected students after checking the roster and renew expired approvals. Every subsequent review decision increments the revision. Expired is computed from validUntil. Sessions expire independently. See [index setup](DEPLOYMENT_GUIDE.md) and [retention limitations](SECURITY.md).
