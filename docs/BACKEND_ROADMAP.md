# Campus Connect backend roadmap

> Historical planning document. The [current portal](../server/README.md) uses Google Workspace, Express sessions and college approval. Follow the [deployment guide](DEPLOYMENT_GUIDE.md) for current setup.

## Phase 0 audit

Baseline [main at 5878994](https://github.com/vanshsinghsolanki/campus-connect-kiet/commit/5878994dd79168bce735a75c0c32bee0b0796f3b). This roadmap numbers backend work from zero. Earlier project material calls the entire backend effort “Phase 2”.

The repository includes 21 root HTML files (two redirects), four CSS files, shared scripts, page controllers, static images, project documents, a presentation, one API workflow and a separate Node service. This audit covers source, configuration and tests. Images, slides and screenshots were inventoried as assets. No browser or deployment sign-off is implied.

### Frontend data flow

| Area | Current implementation | Integration work |
| --- | --- | --- |
| Shared UI and home | HTML loads data.js, app.js, components.js and page controllers. CC.api clones sample objects after a delay. Home stats and selected sections use these helpers. | Keep the UI. Add an API adapter with loading, empty, error and expired-session states. No page currently fetches the Express API. |
| Login, registration, verification | login.js passes an email to CC.auth.login. register.js removes passwords from drafts. verify.js simulates approval locally. | Treat all browser flags as untrusted. Replace demo identity before any private operation. Use only fictional data in the demo forms. |
| Campus Hub | people.js filters 16 sample profiles. campus-circle.js uses a different set of eight profiles and three ideas. Old People and Circle pages redirect here. | Map identities before combining data. Preserve matching explanations. Support multi-select filters, sorting and pagination explicitly. The API currently accepts one value per key. |
| Profile and My Profile | profile.js loads lists together. my-profile.js uses synchronous peek lookups, saves and activity records. | A single result page cannot supply all joins. Add explicit detail and saved-item reads with ownership checks. |
| Messages | components.js simulates replies. messages.js maintains a different four-thread inbox. | Consolidate demo paths with PR #12 before adding persistent conversations. Check membership on reads, sends and socket events. |
| Opportunities, resources and events | Page controllers filter 12 opportunities, 12 resources and 10 events locally. Components manage application and registration markers. | Add moderated collections and server-side bookmarks. Never infer a real application from a local marker. |
| Other pages | Contact and notification forms simulate success. Thank-you pages use URL parameters. Help, legal, about and error pages are static. | Keep confirmations distinct from actual delivery. Avoid personal data in URLs. |

### Browser storage inventory

All names below start with `cc:`. The shared wrapper ignores storage exceptions. A success notification can therefore outlive a failed local save.

- Account state uses `user`, `session`, `registerDraft` and `verification`. The verification record stores a simulated status, method, submission time and reference.
- Activity uses `connections`, `saved`, `messages`, `calls`, `applications` and `eventRegs`.
- UI state uses `theme`, `bannerDismissed` and `flash`. Several HTML entry points force light mode on load.
- Direct storage uses `circle:demo-profile:v1`, `circle:demo-ideas:v1` and `messages:frontend-demo:v1`. These keys are absent from the My Profile demo deletion list. Demo history can persist across account changes on the same device.

Keep non-sensitive UI preferences local. Never transfer browser accounts, verification claims or private-looking demo content into real records automatically.

### Backend baseline and priorities

- `server/src/index.js` opens Mongoose before listening. `config.js` reads the port, URI, environment and origins. `app.js` already installs Helmet, CORS, JSON parsing, request IDs and an in-memory rate limiter. Keep Express 5, Mongoose 9, dotenv and the existing middleware.
- `routes/profiles.js` handles list and detail GETs under `/api/v1/profiles`. It validates filters, escapes search text, limits page size and projects public fields. The Profile model indexes ID, role/department/batch, verification and skills. No accounts or authorized writes exist.
- `seed.js` reads the committed sample data and upserts by ID. It initially allowed production targets. Treat it as development tooling. Keep secrets outside any served static directory.
- Baseline tests passed all six cases with a test double. Its count and list filters differ. Real MongoDB coverage is needed for filtering, projections, indexes and seeding. The existing API workflow uses Node 22 and npm install without a committed lockfile.
- Reproduced on baseline with local HTTP requests. After two requests and 101 liveness checks, three probes returned 429. Readiness and route misses omitted the request ID from the JSON error. The default limiter returned text. Parser error details could reach clients. No per-request log existed.
- Startup and shutdown need explicit listen-error handling, a time bound on database selection and cleanup on failure. Avoid queuing reads during disconnection. Exact origins, valid environments and a named database should be checked before startup.

### Open pull requests at audit time

| PR | Scope | Coordination |
| --- | --- | --- |
| [#9](https://github.com/vanshsinghsolanki/campus-connect-kiet/pull/9) | Frontend workflow and check script | Separate from API checks. Preserve both. |
| [#10](https://github.com/vanshsinghsolanki/campus-connect-kiet/pull/10) | Theme initialization and shared app | No frontend edits here. |
| [#11](https://github.com/vanshsinghsolanki/campus-connect-kiet/pull/11) | Prototype wording, synopsis, HTML and README | Shared README file. Leave feature and demo-guide sections to #11. |
| [#12](https://github.com/vanshsinghsolanki/campus-connect-kiet/pull/12) | Inbox, message actions and profile integration | Keep local demo changes separate from future messaging permissions. |

## Implementation order

| Phase | Deliverable and acceptance check |
| --- | --- |
| 1 | Strengthen the current four read-only routes. Test configuration, request logging, errors, health, rate limits, production guards and a real isolated MongoDB round trip. Keep the existing URLs. |
| 2 | Choose one identity system. Reconcile the earlier Firebase proposal with server sessions. Test registration, verification, login, reset, logout, expiration, CSRF and denial of privileged self-registration. |
| 3 | Map one account to one profile. Test private defaults, ownership and public projection. |
| 4 | Move Hub filters and recommendations to a paginated service. Test duplicate and self-request rejection, block rules and visibility. |
| 5 | Add conversations, history and authenticated socket delivery. Test two participants, a non-member, blocking and reconnection. |
| 6 | Add moderated content, bookmarks and event registrations with uniqueness checks. |
| 7 | Gate administration by server roles. Record moderation decisions with minimal audit data. |
| 8 | Complete the existing frontend adapter migration. Remove each demo path only after browser regression tests pass. |
| 9–11 | Review schema and indexes, security and test coverage at every phase. Verify query plans, privacy controls and recovery before a student pilot. |
| 12 | Deploy to a separate Node host over HTTPS only after review. Confirm cost, monitoring and rollback before provisioning. |

Authentication, student identity, private messaging and production hosting remain future work. No new frontend framework is required.
