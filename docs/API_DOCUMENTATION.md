# KIET portal API

Use one origin for the frontend and API. Start sign-in with a same-origin form POST to `/auth/start`. Google returns to `/auth/callback`. A successful callback sets a server-managed session cookie. Graduates use `POST /auth/alumni/start` with a form-encoded `code` for first enrollment and an empty field on later visits. There is no degree-upload endpoint.

The paths below follow `/api/v1`. For API writes send JSON (raw bytes for file uploads), the portal Origin and `X-Campus-Request: 1`. Sessions and roles come from the server.

| Route | Who | Behavior |
| --- | --- | --- |
| GET /health/live, /health/ready, /provider | Anyone | Process health, database readiness or configured sign-in provider |
| GET /session | Signed in | Role, time remaining and own member status if applicable |
| POST /logout | Same-origin client | Remove current session and any login attempt |
| GET /reviews | Reviewer | Filter by status and page. Up to 25 requests with contact and revision fields |
| POST /reviews/:id | Reviewer | Send action and revision for the selected profile ID. Approval and renewal require checkedRoster for students or checkedDegree for graduates. Reject and suspend are also supported. |
| GET /me/profile | Approved member | Own editable fields or null |
| POST /me/profile | Approved member | Publish with headline, skills and published set to true. Graduates must include guidance. Send only published set to false to hide. |
| GET /profiles | Approved student | Published directory entries with pagination |
| GET /profiles/:id | Approved student | One published listing or 404 |
| POST /me/hub/interests | Approved student with a published listing | Send an interests object or null to reset. |
| POST /me/hub/ideas | Same | Add a title, description, type and skills. Maximum five ideas per student. |
| POST /me/hub/ideas/:id/remove | Same | Remove an idea from your own listing. |

### Professional profiles

In `POST /me/profile` the optional `links` object replaces the previous set. Omit it to keep existing links or send `{}` to clear them. Only supported HTTPS profile URLs are accepted. Empty values are omitted. See [the shared platform definitions](../assets/js/profile-links.js) for examples.

```json
{
  "headline": "Exploring business analytics",
  "skills": ["SQL"],
  "published": true,
  "links": {
    "leetcode": "https://leetcode.com/u/example/",
    "unstop": "https://unstop.com/u/example"
  }
}
```

## Graduate invitations and direct messages

| Route | Who | Behavior |
| --- | --- | --- |
| GET /alumni-invites | Reviewer | Unused invitations, 25 per page |
| POST /alumni-invites | Reviewer | Send name, personal Gmail email, course, numeric year, checkedDegree and checkedIdentity. Both checks must be true. Returns the code once and the expiry. |
| POST /alumni-invites/:id/revoke | Reviewer | Invalidate an unused inviteId with an empty object |
| GET /chats | Approved member | Conversations and own blocks, newest first |
| GET /chats/:peer | Participant or eligible student starting a conversation | Up to 40 messages in ascending order. Pass the oldest message ID as before for earlier history. |
| POST /chats/:peer | Same | Send text of 1–2,000 characters. Returns 201. No acceptance step. |
| POST /chats/:peer/block | Approved member | Send boolean blocked. Either participant can block. A student can also block a listed member before sending. |
| POST /chats/:peer/files | Eligible sender | Raw application/octet-stream body. JPEG, PNG, MP4 or plain PDF up to 8 MiB, UTF-8 text up to 256 KiB. Requires scanner. |
| GET /chats/:peer/files/:file | Participant | Private attachment by message ID. Requests after blocking or expiry return 404. |

Use the other member’s random profile ID as `:peer`. Students can start chats from published profiles. Mentors can reply. Only the sender’s session determines authorship. A 403 or 404 closes the chat. File sharing returns 503 if unavailable, 422 for scanner rejection and 413 for a size or storage limit. See [security and retention](SECURITY.md).

## Directory search

Each list parameter may appear once. Unknown keys and repeated values return 400. Blank values use the default. Combine filters with AND. Results sort by name, then ID.

| Parameter | Rule |
| --- | --- |
| `q` | Up to 120 characters. Literal, case-insensitive substring in name, headline, department or skills. |
| `department` | 2–12 letters, digits, underscores or hyphens. Normalized to uppercase. |
| `role` | `student`, `senior` or `alumni` |
| `verification` | `verified`, `pending` or `unverified`. Only published, approved members can appear. |
| `batch` | Four-digit year from 1900 through 2100 |
| `skill` | Exact skill, case-sensitive, up to 50 characters |
| `hub` | Set to 1 for shared interests and ideas instead of professional links. Visibility and block rules still apply. |
| `page` | 1–100000, default 1 |
| `limit` | 1–50, default 20 |

Example for an approved browser session on the portal origin.

```js
const response = await fetch("/api/v1/profiles?department=MCA&skill=Java&limit=5")
const result = await response.json()
```

## Error handling

Use the `X-Request-ID` header to find the corresponding server log. Error responses include the same ID. For example, `?page=0` gives HTTP 400 with the following shape.

```json
{"error":{"code":"INVALID_QUERY","message":"page is outside the allowed range.","requestId":"<request-id>"}}
```

| Status | Code | Client action |
| --- | --- | --- |
| 400 | `INVALID_QUERY`, `INVALID_ID`, `BAD_REQUEST` | Correct the request before retrying. |
| 401 | `LOGIN_REQUIRED` | Sign in again after expiry or a staff decision. |
| 403 | Access or request denied | Check approval, role, request headers and exact browser origin. |
| 409 | `REVIEW_CHANGED` | Refresh the queue before deciding. |
| 404 | `PROFILE_NOT_FOUND`, `NOT_FOUND` | Check the profile ID, route and HTTP method. |
| 413 / 415 | `BODY_TOO_LARGE`, `UNSUPPORTED_ENCODING` | Omit request bodies for reads. JSON parsing is limited to 16 KiB. |
| 429 | `RATE_LIMITED` | Wait for the number of seconds in `Retry-After`. |
| 500 | `INTERNAL_ERROR` | Record the request ID without the user's search terms. |
| 503 | `NOT_READY`, `SIGN_IN_DISABLED` | Check database connectivity or college configuration. |

Readiness uses the driver's connection state. A query already in progress during a disconnect can still fail with 500 before that state changes.
