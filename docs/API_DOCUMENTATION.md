# Profile API v1

Use `http://127.0.0.1:4000/api/v1` locally. All four routes are public and read-only. Use synthetic profiles only. There is no login, registration, verification or messaging API.

| GET path | Success | Other expected results |
| --- | --- | --- |
| `/health/live` | 200 and `{"status":"ok"}` | No database query |
| `/health/ready` | 200 and `{"status":"ready"}` | 503 when disconnected or draining |
| `/profiles` | 200 with `data` and `pagination` | 400 for invalid filters |
| `/profiles/:id` | 200 with a public profile in `data` | 400 for an invalid ID, 404 for a missing profile |

An ID contains 1–40 ASCII letters, digits, underscores or hyphens. The [schema](DATABASE_SCHEMA.md) lists response fields. The API also supports HEAD for GET routes and CORS preflight.

## Directory search

Each list parameter may appear once. Unknown keys and repeated values return 400. Blank values use the default. Combine filters with AND. Results sort by name, then ID.

| Parameter | Rule |
| --- | --- |
| `q` | Up to 120 characters. Literal, case-insensitive substring in name, headline, company, department, bio or skills. |
| `department` | 2–12 letters, digits, underscores or hyphens. Normalized to uppercase. |
| `role` | `student`, `senior` or `alumni` |
| `verification` | `verified`, `pending` or `unverified`. These are sample labels. |
| `batch` | Four-digit year from 1900 through 2100 |
| `skill` | Exact skill, case-sensitive, up to 50 characters |
| `page` | 1–100000, default 1 |
| `limit` | 1–50, default 20 |

Try a search that has no matches in the sample data.

```sh
curl 'http://127.0.0.1:4000/api/v1/profiles?q=%5B&limit=5'
```

```json
{"data":[],"pagination":{"page":1,"limit":5,"total":0,"totalPages":0}}
```

## Error handling

Use the `X-Request-ID` header to find the corresponding server log. Error responses include the same ID. For example, `?page=0` gives HTTP 400 with the following shape.

```json
{"error":{"code":"INVALID_QUERY","message":"page is outside the allowed range.","requestId":"<request-id>"}}
```

| Status | Code | Client action |
| --- | --- | --- |
| 400 | `INVALID_QUERY`, `INVALID_ID`, `BAD_REQUEST` | Correct the request before retrying. |
| 403 | `ORIGIN_NOT_ALLOWED` | Check the exact browser origin in server configuration. |
| 404 | `PROFILE_NOT_FOUND`, `NOT_FOUND` | Check the profile ID, route and HTTP method. |
| 413 / 415 | `BODY_TOO_LARGE`, `UNSUPPORTED_ENCODING` | Omit request bodies for reads. JSON parsing is limited to 16 KiB. |
| 429 | `RATE_LIMITED` | Wait for the number of seconds in `Retry-After`. |
| 500 | `INTERNAL_ERROR` | Record the request ID without the user's search terms. |
| 503 | `NOT_READY` | Retry later after database recovery. |

Readiness uses the driver's connection state. A query already in progress during a disconnect can still fail with 500 before that state changes.
