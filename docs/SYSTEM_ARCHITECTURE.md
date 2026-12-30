# How the KIET portal works

The Node service serves a same-origin portal and its API. The repository root contains a separate fictional public preview. No demo account, session, message or badge is imported.

```mermaid
flowchart TD
    A["College sign-in"] --> B{"Verified KIET Google account?"}
    B -->|No| C["Access denied"]
    B -->|Yes| D{"Designated reviewer?"}
    D -->|Yes| E["Staff review queue"]
    D -->|No| F{"Student address format?"}
    F -->|No| C
    F -->|Yes| G["Enrollment record"]
    E -->|Roster decision| G
    G --> H{"Current approval and fresh session?"}
    H -->|No| I["Status only or sign in again"]
    H -->|Yes| J["Student directory"]
    J --> K["Optional listing"]
    E -->|Degree and identity check| L["Private graduate invitation"]
    L --> M{"Matching verified Gmail and code?"}
    M -->|No| C
    M -->|Yes| N["Mentor profile and replies"]
    N --> O["Direct conversations"]
    J --> O
```

1. [Startup](../server/src/index.js) validates configuration, discovers Google endpoints, connects to MongoDB and checks production indexes.
2. [Express](../server/src/app.js) serves only the portal's public folder. It applies headers, request logging, limits, origin rules and permission checks.
3. [Sign-in](../server/src/routes/access.js) consumes a one-time login flow. [Sessions](../server/src/auth/sessions.js) check expiry, role and enrollment revision.
4. [Staff decisions](../server/src/routes/reviews.js) update the enrollment record atomically. Old student cookies stop working on the next request.
5. [Profile writes](../server/src/routes/my-profile.js) use the signed-in member’s own ID. [Directory reads](../server/src/routes/profiles.js) join profiles to valid approvals before sorting, counting and pagination.

6. [Graduate enrollment](../server/src/routes/alumni.js) binds a staff-verified invitation to an exact personal Gmail account. Alumni sign in through a separate client.
7. [Chat](../server/src/routes/chats.js) checks both members and both block directions on sends, reads and downloads. [File checks](../server/src/attachments.js) run before storage.

See the [file map](../server/README.md), [API](API_DOCUMENTATION.md) and [data model](DATABASE_SCHEMA.md).
