# KIET portal API

Use one origin for the frontend and API. Start sign-in with a same-origin form POST to `/auth/start`. Google returns to `/auth/callback`. A successful callback sets a server-managed session cookie. There is no password, OTP or document-upload endpoint.

The paths below follow `/api/v1`. For API writes send JSON, the portal Origin and `X-Campus-Request: 1`. Sessions and roles come from the server.

| Route | Who | Behavior |
| --- | --- | --- |
| GET /health/live, /health/ready, /provider | Anyone | Process health, database readiness or configured sign-in provider |
| GET /session | Signed in | Role, time remaining and own student status if applicable |
| POST /logout | Same-origin client | Remove current session and any login attempt |
| GET /reviews | Reviewer | Filter by status and page. Up to 25 requests with contact and revision fields |
| POST /reviews/:id | Reviewer | Send action and revision for the selected profile ID. Approve and renew require checkedRoster set to true. Reject and suspend are also supported. |
| GET /me/profile | Approved student | Own editable fields or null |
| POST /me/profile | Approved student | Publish with headline, skills and published set to true. Send only published set to false to hide. |
| GET /profiles | Approved student | Published directory entries with pagination |
| GET /profiles/:id | Approved student | One published listing or 404 |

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
