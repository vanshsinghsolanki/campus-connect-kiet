# MongoDB schema

## Current collection

Mongoose maps `Profile` to `profiles`. See [the schema](../server/src/models/profile.js) for validators and [the router](../server/src/routes/profiles.js) for the public projection. Phase 1 changes no collection shape and requires no data migration.

| Fields | Meaning and constraints |
| --- | --- |
| `id`, `name`, `headline` | Required. Immutable, unique public ID up to 40 characters. Name up to 100 and headline up to 180. |
| `role`, `department`, `batch`, `verification` | Required directory labels and year. A profile role does not grant account permissions. |
| `photo`, `company`, `location`, `bio` | Optional text. Photo is a path or URL string. Bio is limited to 2000 characters. |
| `skills`, `openTo`, `achievements` | Arrays of strings with per-item limits of 50, 60 and 160 respectively. Bound array lengths before allowing public writes. |
| `experience`, `links` | Experience entries contain title, org and period. Links provide GitHub and LinkedIn fields. |
| `connections`, `callAvailable` | Sample count and availability flag. No underlying relationship or call service. |
| `email`, `_id`, `createdAt`, `updatedAt` | Internal fields omitted from both public endpoints. Email also defaults to excluded in the model. |

Indexes include MongoDB's primary key, unique `id`, compound `{role: 1, department: 1, batch: -1}`, `verification` and multikey `skills`. Confirm these explicitly in production because automatic index creation is disabled. Measure real query plans before adding indexes. Literal substring searches and deep offset pages may scan many documents.

## Later phases

- Use a separate account ID for authorization and a unique account-to-profile link. Store sessions with expiry and revocation. Never promote a sample ID into an authenticated identity.
- Enforce one relationship per canonical account pair. Use participant indexes for conversations and a stable conversation/time/ID cursor for messages.
- Keep opportunities, resources, events, collaboration ideas, bookmarks and registrations separate from profiles. Index publication state and enforce per-user uniqueness for saves and registrations.
- Restrict reports and audit records to authorized staff. Decide retention before collecting live data.

These are design notes. Only the profile model exists today.
