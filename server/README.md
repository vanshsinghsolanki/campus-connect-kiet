# Campus Connect · KIET portal

Start here for the private directory, staff review queue and Campus Messages. The public website at the repository root is a fictional preview. The portal serves only its own `public/` folder.

## Local practice

Install Node.js 24 and Git. In the `server` folder, run the following commands on macOS, Windows or Linux.

```sh
npm ci --include=dev
npm run local
```

The first launch downloads a compatible MongoDB binary. A fresh, authenticated MongoDB process runs on loopback. It uses a temporary database and its own randomly generated credentials. No `.env`, cloud database or Google setup is needed. The accounts are fictional and sign-in is simulated. Never enter personal information. Stop with Ctrl+C. Restarting creates a fresh practice database.

1. Open [the portal](http://127.0.0.1:4000) in a regular window and select **Asha Demo**.
2. Open the same URL in a **private or incognito window** and select **Karan Demo**. Two regular tabs share a login.
3. Search for the other name. Choose **Message**, send a note and open **Messages** in the other window. The active inbox checks for updates every ten seconds.
4. Download **sample.txt** from the top of the portal. Use **Attach file → Send** and download the file in the other window. The default lab accepts only those exact bytes. It does not scan arbitrary uploads.
5. Choose **Block** in one chat. Both participants lose access to that thread and its downloads. Choose **Messages → Blocked members → Unblock** to restore access.

For the original static website, use a second terminal in `server` and run `npm run preview`. Visit [the preview](http://127.0.0.1:5500). Its sample activity stays in the browser and is separate from the portal.

### Optional practice modes

Stop the previous local process before changing modes.

- **Manual approvals** — Run `npm run local -- --review`. Sign in as **Test Reviewer**, approve both fictional students, then sign out. Sign in as each student in separate windows and choose **My directory listing → Publish to students**. Review decisions invalidate existing student sessions.
- **File scanner** — With a local ClamAV daemon, current definitions and `clamdscan` in PATH, run `npm run local -- --clamav`. The lab stops if the initial scan fails. Use only non-personal test files. See the [scanner limits](../docs/DEPLOYMENT_GUIDE.md#4-prepare-messaging).
- **Port conflict** — If 4000 or 5500 is occupied, stop the other portal or preview you started. Do not run the normal server and the lab on the same port.

### Laptop and phone on a private network

This optional exercise uses a personal [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) network with HTTPS. Keep both devices on your own private network. Use fictional accounts only. Never enable public Funnel access or expose MongoDB.

1. Install [Tailscale](https://tailscale.com/download) on the laptop and phone, connect both to your private network and check who can access it. Use a machine without another service occupying the default Serve URL.
2. Run `tailscale serve 4000` on the laptop. Follow any HTTPS setup prompt. Leave this terminal running. Copy the displayed HTTPS origin without its trailing slash.
3. In another terminal in `server`, replace the example hostname below with that exact origin.

```sh
npm run local -- --origin=https://laptop.example.ts.net
```

4. Open the same HTTPS URL on both devices. Enter Asha’s practice code on the laptop and Karan’s on the phone, then choose the matching account. Codes appear only in the terminal and change on restart. Treat them as private. Do not use localhost on the phone.
5. Try search, chat and the sample file as above. Stop both foreground commands with Ctrl+C when finished. Run `tailscale serve status` to confirm sharing has stopped.

The lab runs from [test-support/local.js](test-support/local.js). The production entry point never imports this script. Real KIET sign-in is a separate deployment step.

## Run the college portal locally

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
