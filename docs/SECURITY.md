# Security and privacy boundaries

## Access rules

The static preview has fictional data and browser state. Its flags, badges and buttons have no authority in the portal. Never serve the whole checkout or use the static site to capture real student details.

The portal uses [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) through openid-client. A server-side code exchange checks PKCE, state, nonce, issuer, audience, signature and expiry. For students and staff the server then requires a verified email, an exact `@kiet.edu` address and Google's signed `hd=kiet.edu` Workspace claim. The account picker hint alone proves nothing.

| Actor | Allowed operations |
| --- | --- |
| Visitor | Open the sign-in screen, start Google login and check service health |
| Eligible student awaiting a decision, rejected, suspended or expired | Read own status and sign out |
| Currently approved student | Search published listings, publish or hide a listing, message a listed student or mentor directly and block or unblock |
| Currently approved graduate | Publish or hide mentor guidance, reply in existing conversations and block or unblock. No directory access. |
| Designated staff | Review enrollment, approve, reject, suspend, renew and manage graduate invitations. No access to member conversations. |

Staff privileges require an immutable Google subject ID in server configuration and a managed staff address. There is no public admin signup or promotion endpoint. Each decision checks the previous revision and records the reviewer and time in the same write. Student approval requires a staff confirmation against the college roster. Never collect fee slips, degree scans, ID numbers or account passwords.

An optional second Google client accepts verified personal Gmail accounts for alumni. Staff confirm identity, Gmail ownership and degree against KIET records first. A private invitation is bound to one address, expires in 48 hours and is consumed on first enrollment. Only its digest is stored. Returning graduates must match the enrolled Google subject and address. Staff recheck identity and degree on reinstatement or renewal.

## Controls and limits

- Cookies are HttpOnly and SameSite=Lax. HTTPS cookies use Secure and the __Host- prefix. MongoDB stores a digest of the random cookie. Login flows last five minutes, reviewer sessions 15 minutes and member sessions one hour. The server checks expiry on every request independently of database cleanup.
- Member permissions are checked against the current enrollment revision on every private request. Review decisions invalidate previous sessions. An approval lasts 120 days. Hiding a listing suppresses visibility while retaining the saved draft. An existing opt-in may become visible on reapproval. Already delivered content cannot be recalled.
- API writes require the exact portal Origin and a custom request header. Content must be JSON except on the binary chat upload route. Login initiation requires the same origin. Responses use no-store. The staff and directory pages insert text through DOM text nodes. No student data goes to localStorage in the portal.
- Logs omit request bodies, query strings, IPs and credentials. The portal uses Helmet, bounded queries and JSON, and an in-memory rate limiter. Multiple processes and shared campus IPs require an ingress policy and monitoring.
- Staff decisions are retained within each enrollment record. They are not a tamper-proof external log. There is no automatic roster sync, independent security audit or automated student deletion policy. Restrict operational access and agree retention, privacy requests, incident response and recovery with KIET before launch.
## Campus Messages

- A student can write immediately to a published member. Sending reveals the sender’s name and role, even if their own listing is hidden. No phone number is required. Login addresses stay out of the directory and chat responses. Screening detects common contact formats in listing fields, but people can disguise personal information. Exchange contact details in private only by mutual agreement.
- A block hides the other profile and closes message history, sending and downloads in both directions. Each person controls only their own block. Unblocking restores unexpired history when both members are eligible. Already copied content and previously saved downloads remain outside the app’s control.
- Messages and attachments expire after 30 days. Queries enforce expiry before MongoDB’s asynchronous TTL cleanup. Backups may last longer. Unblocked conversation metadata expires 30 days after the last message. A blocked pair retains the member IDs, last activity time and block state so that the block persists. Establish a deletion policy with KIET. Content is readable by privileged database operators. There is no end-to-end encryption.
- Uploads require a positive scanner result and a permitted byte pattern. This cannot guarantee file safety. Downloads use generic filenames, attachment disposition, no-store and a fresh participant check. Files can contain identifying metadata. Avoid sensitive documents. See the [OWASP file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
- An account can send 30 text messages and attempt five uploads per minute per process. Each process permits four simultaneous uploads and one per sender. IP limits also apply. Test actual campus traffic and provision shared controls before scaling. There is no in-app abuse reporting or moderation queue.

Follow [setup and handover](DEPLOYMENT_GUIDE.md). See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
