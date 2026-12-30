# Campus Connect · KIET portal

Start here for the private directory, staff review queue and Campus Messages. The public website at the repository root is a fictional preview. The portal serves only its own `public/` folder.

## Run locally

Use Node.js 22.13+ or 24 and a local MongoDB 7 or 8 server. Run these commands from the repository root on macOS or Linux.

```sh
cd server
npm ci
cp -n .env.example .env
npm run dev
```

Open [the portal](http://127.0.0.1:4000). With blank Google settings, the sign-in button is disabled and protected APIs return 503. You can still check [readiness](http://127.0.0.1:4000/api/v1/health/ready). To enable sign-in, follow the [KIET setup guide](../docs/DEPLOYMENT_GUIDE.md). Never put credentials in frontend files.

## Test without college credentials

In `server/`, with a disposable local MongoDB server running, use the commands below. The second command creates simulated identities in a random isolated database and removes that database after the run.

```sh
npm audit --omit=dev
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/campus_connect_test npm test
```

Plain `npm test` skips the MongoDB suite. The provider in `test-support/` signs test tokens with a fresh test key. It cannot be selected through environment configuration. Test live Workspace separately with college-authorized test accounts.

## Direct messages

Students choose **Message** on a published student or mentor profile. The recipient can reply immediately. **Block** closes access both ways. Open **Messages → Blocked members** to undo your own block. Hiding a listing stops new introductions and leaves current conversations available. The inbox refreshes every ten seconds while visible.

Mentors first need a private invitation issued after staff check their degree and identity. They can publish guidance and reply to students. The optional alumni client and file scanner are configured separately in the [handover guide](../docs/DEPLOYMENT_GUIDE.md). Tests substitute a local identity provider and scanner responses.

## Find the right file

| Task | File |
| --- | --- |
| Read the screens, styles and browser behavior | [index.html](public/index.html), [portal.css](public/portal.css), [portal.js](public/portal.js) |
| Follow a request from startup to the API | [index.js](src/index.js), [app.js](src/app.js) |
| Check KIET email rules and Google tokens | [identity.js](src/auth/identity.js), [settings.js](src/auth/settings.js) |
| Understand cookies and permissions | [sessions.js](src/auth/sessions.js), [access.js](src/routes/access.js) |
| Review student approvals and suspensions | [reviews.js](src/routes/reviews.js) |
| Publish, hide or find profiles | [my-profile.js](src/routes/my-profile.js), [profiles.js](src/routes/profiles.js) |
| Check graduate invitations | [alumni.js](src/routes/alumni.js) |
| Follow a message, block or file download | [messages.js](public/messages.js), [chats.js](src/routes/chats.js), [attachments.js](src/attachments.js) |
| Check direct message test cases | [messaging.js](test-support/messaging.js) |
| Understand collections and indexes | [models](src/models), [indexes.js](src/indexes.js) |
| Trace the complete login and review test | [mongodb.test.js](test/mongodb.test.js) |

The old `npm run seed` helper is only for local sample development in `campus_connect_demo` or isolated tests. The portal does not need a seed. A sample profile never grants access.
