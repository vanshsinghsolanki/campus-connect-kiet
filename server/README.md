# Campus Connect API

This service reads public sample profiles from MongoDB. It runs separately from the HTML website. The website still uses its built-in sample data.

## Run the API

Use Node.js 22 or 24, npm and a running MongoDB instance. From the repository root, install the locked dependencies and set up a local development database.

```sh
cd server
npm ci
cp -n .env.example .env
```

Check the database name and host in `.env` before seeding, especially if the file already existed. The example expects MongoDB on your machine at port 27017. If using Atlas, supply a URI with a dedicated development database and an authorized network connection. Keep credentials out of the repository and frontend.

```sh
npm run seed
npm run dev
```

The seed reads the project's trusted sample fixture and updates matching IDs. It preserves unrelated rows. Use it only with sample data. Development mode reloads on file changes. Use `npm start` for a single process and Ctrl+C to stop.

In another terminal, check the API directly.

```sh
curl -i http://127.0.0.1:4000/api/v1/health/ready
curl 'http://127.0.0.1:4000/api/v1/profiles?department=CSE&role=alumni&limit=5'
curl http://127.0.0.1:4000/api/v1/profiles/p001
```

A ready service returns HTTP 200 and `{"status":"ready"}`. An empty directory usually means the sample database has not been seeded. If startup fails, check that MongoDB is running, the URI names the intended database and the port is free.

## Configuration

| Variable | Default or requirement |
| --- | --- |
| `MONGODB_URI` | Required. Use `mongodb://127.0.0.1:27017/campus_connect` for local development or a named `mongodb+srv://` URI. |
| `NODE_ENV` | Defaults to `development`. Also accepts `test` or `production`. Development and test bind to loopback. Production binds to all IPv4 interfaces. |
| `PORT` | Defaults to 4000. Range 1–65535. |
| `ALLOWED_ORIGINS` | Comma-separated exact origins. No paths, trailing slashes or credentials. Empty allows requests without an Origin header only. Production browser origins must use HTTPS. |
| `RATE_LIMIT_PER_MINUTE` | Defaults to 100 per client IP per process. Range 1–100000. GET health probes are separate. |
| `TEST_MONGODB_URI` | Optional test shell variable. Only the isolated local test target described below is allowed. |

## Test

```sh
npm test
```

Without a test URI, the database integration case is explicitly skipped. To include it, start a disposable local MongoDB instance and run the following in this directory.

```sh
TEST_MONGODB_URI=mongodb://127.0.0.1:27017/campus_connect_test npm test
```

The integration test appends a random suffix, seeds twice, checks real reads and indexes and removes its own temporary database. It never selects your application database. The CI workflow runs the full suite with MongoDB 7. A separate test server port can replace 27017.

## Guides

- [Endpoints and errors](../docs/API_DOCUMENTATION.md)
- [Schema and indexes](../docs/DATABASE_SCHEMA.md)
- [Architecture](../docs/SYSTEM_ARCHITECTURE.md)
- [Security boundaries](../docs/SECURITY.md)
- [Deployment checklist](../docs/DEPLOYMENT_GUIDE.md)
- [Audit and roadmap](../docs/BACKEND_ROADMAP.md)
