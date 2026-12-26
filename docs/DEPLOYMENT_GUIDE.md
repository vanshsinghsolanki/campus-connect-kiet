# Deployment checklist

This branch prepares a Node service. No cloud infrastructure is provisioned. Start with [local setup](../server/README.md).

## Before hosting the public sample API

1. Keep the static frontend separate. Use a Node-capable host for Express. Build from `server/` with `npm ci --omit=dev` and start with `npm start`. Keep the lockfile.
2. Provide `NODE_ENV=production`, the host's `PORT`, `MONGODB_URI` with a named database and the required exact HTTPS origins. For the current Pages domain the origin is `https://vanshsinghsolanki.github.io`. A project path is not part of the origin. Leave the list empty if browser access is unnecessary.
3. Use an isolated MongoDB database with a least-privilege read account. For Atlas, restrict network access to the host, require TLS and keep credentials in a secret store. Verify the [collection and indexes](DATABASE_SCHEMA.md) separately. Production disables automatic index and collection creation. Do not run the development seed there.
4. Terminate HTTPS at a controlled ingress. Limit network access to the service and review [proxy and quota settings](SECURITY.md). The production listener binds to all IPv4 interfaces.
5. Check `/api/v1/health/live` for process liveness and `/api/v1/health/ready` for database availability. Wait for readiness before sending traffic. Check directory responses for public fields only. Track 429, 500 and 503 counts and latency. Allow more than ten seconds for termination.
6. Roll back to the last tested revision and its locked dependencies if readiness or smoke checks fail. This phase has no schema migration. Keep the frontend on its current data source until integration is tested.

## Future AWS options

Evaluate EC2 for the Node process, S3 and CloudFront for static assets, SES for account email, CloudWatch for metrics and redacted logs, and Secrets Manager for credentials. Keep private uploads separate from public assets. Confirm region, access control, retention and costs before enabling any service. No AWS account or payment is needed for the local tests.
