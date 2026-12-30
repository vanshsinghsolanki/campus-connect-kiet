# Security and privacy boundaries

## Access rules

The static preview has fictional data and browser state. Its flags, badges and buttons have no authority in the portal. Never serve the whole checkout or use the static site to capture real student details.

The portal uses [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) through openid-client. A server-side code exchange checks PKCE, state, nonce, issuer, audience, signature and expiry. The server then requires a verified email, an exact `@kiet.edu` address and Google's signed `hd=kiet.edu` Workspace claim. The account picker hint alone proves nothing.

| Actor | Allowed operations |
| --- | --- |
| Visitor | Open the sign-in screen, start Google login and check service health |
| Eligible student awaiting a decision, rejected, suspended or expired | Read own status and sign out |
| Currently approved student | Also search published listings, read details, publish or hide their own listing |
| Designated staff | Review requests, approve, reject, suspend or renew expired approvals and sign out |

Staff privileges require an immutable Google subject ID in server configuration and a managed staff address. There is no public admin signup or promotion endpoint. Each decision checks the previous revision and records the reviewer and time in the same write. Approval requires a staff confirmation against the college roster. No fee slips, ID scans, passwords or one-time codes are accepted.

## Controls and limits

- Cookies are HttpOnly and SameSite=Lax. HTTPS cookies use Secure and the __Host- prefix. MongoDB stores a digest of the random cookie. Login flows last five minutes, reviewer sessions 15 minutes and student sessions one hour. The server checks expiry on every request independently of database cleanup.
- Student permissions are checked against the current enrollment revision on every private request. Review decisions invalidate previous sessions. An approval lasts 120 days. Hiding a listing suppresses visibility while retaining the saved draft. An existing opt-in may become visible on reapproval. Already delivered content cannot be recalled.
- API writes require the exact portal Origin, JSON and a custom request header. Login initiation requires the same origin. Responses use no-store. The staff and directory pages insert text through DOM text nodes. No student data goes to localStorage in the portal.
- Logs omit request bodies, query strings, IPs and credentials. The portal uses Helmet, bounded queries and JSON, and an in-memory rate limiter. Multiple processes and shared campus IPs require an ingress policy and monitoring.
- Staff decisions are retained within each enrollment record. They are not a tamper-proof external log. There is no automatic roster sync, independent security audit or automated student deletion policy. Restrict operational access and agree retention, privacy requests, incident response and recovery with KIET before launch.
- Keep messaging, calls, opportunities and events confined to the fictional demo until their own server authorization and reporting features are tested.

Follow [setup and handover](DEPLOYMENT_GUIDE.md). See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
