# ClinicFlow deployment preparation

This repository is prepared for a Render Node.js API, a Cloudflare Pages React
frontend, and Supabase PostgreSQL. These files configure deployment settings;
they do not deploy services, provision infrastructure, apply migrations, or
contain production secrets.

## Render API

The root `render.yaml` Blueprint defines the backend web service:

- Root directory: `server`
- Build: `npm ci --include=dev && npm run build && npm ci --omit=dev --omit=optional`
- Start: `npm start`
- Liveness endpoint: `/health`
- Readiness endpoint / Render health check: `/health/ready` (bounded, read-only
  `SELECT 1`; returns only a generic unavailable status when PostgreSQL cannot
  be reached)
- Instance count: exactly one (`numInstances: 1`); autoscaling is not configured.
- `DATABASE_URL`, `JWT_SECRET`, and `CORS_ALLOWED_ORIGINS` must be supplied in
  the Render dashboard. The CORS value is a comma-separated list of exact
  frontend origins, such as `https://clinicflow.pages.dev` and any production
  custom domain. Unexpected browser origins are rejected.
- `DATABASE_CA_CERT` points to `/etc/secrets/supabase-prod-ca.crt`. Upload the
  official production Supabase CA as a Render Secret File with that exact
  filename. Do not commit the production CA file. In production, the backend
  requires this CA and enforces certificate-chain and hostname verification;
  SSL URL parameters cannot weaken that policy.
- Authentication rate limits default to 30 failed login attempts per IP per
  15 minutes and 5 registration requests per IP per hour. They can be adjusted
  with `AUTH_LOGIN_LIMIT`, `AUTH_LOGIN_WINDOW_MS`, `AUTH_REGISTER_LIMIT`, and
  `AUTH_REGISTER_WINDOW_MS`. The in-memory limiter is per instance.

The Render build installs development tools only for compilation and Prisma
Client generation, then runs `npm ci --omit=dev --omit=optional` for a clean
production-only dependency install.
The production process starts from the compiled output and does not require
the Prisma CLI or TypeScript. Optional dependencies are omitted as well to
avoid installing Prisma's optional CLI/TypeScript peer tools into the runtime;
the generated client, PostgreSQL adapter, and required runtime packages remain
installed.

Use the Render PostgreSQL connection URI for the production Supabase project's
database, not a local or test-project URL. Set `JWT_SECRET` to a securely
generated value of at least 32 characters. Do not put secret values in
`render.yaml`, Cloudflare Pages variables, source control, or build logs.

The Blueprint does not run Prisma migrations. Review and apply checked-in
migrations to the intended production database through an explicitly approved
deployment procedure before routing traffic. Do not use `prisma db push` or a
database reset for production deployment.

## Cloudflare Pages frontend

Create a Pages project from the repository with:

- Root directory: `client`
- Build command: `npm run build`
- Build output directory: `dist`
- Environment variable `VITE_API_BASE_URL` set to the deployed Render API URL
  ending in `/api` (for example, `https://<render-service>.onrender.com/api`).
- The production build fails if `VITE_API_BASE_URL` is missing, malformed, or
  not HTTPS. The local development fallback remains `http://localhost:3000/api`.

`VITE_API_BASE_URL` is public client configuration, not a secret. Never put
`DATABASE_URL` or `JWT_SECRET` in Cloudflare Pages variables. The Socket.IO
client derives its origin from this API URL and connects to the API service.
Every variable prefixed with `VITE_` is included in browser-visible code; do
not place credentials or other secrets in one.

## Socket.IO deployment limitation

ClinicFlow currently uses Socket.IO's default in-memory adapter. The Render
Blueprint fixes the backend service at one instance and does not configure
autoscaling, which is required for queue invalidations to reach all connected
clients. Do not increase the instance count, add another API replica, or route
clients across multiple backend processes without first adding a shared
Socket.IO adapter and appropriate load-balancer support.

This is a deployment configuration, not an application-level distributed
topology lock. Operators can still manually change the instance count or
create another service. Confirm the Render service remains at one instance
after Blueprint changes. Socket delivery is best-effort; clients recover queue
state through the authenticated REST API on reconnection and window focus.
