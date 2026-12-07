# Automated testing

ClinicFlow uses Vitest for backend API integration tests and frontend component
tests.

## Frontend

From `client/`:

```powershell
npm test
npm run typecheck
npm run test:watch
```

The component tests use jsdom, Testing Library, and mocked HTTP responses. They
do not connect to a clinic database. `npm run typecheck` runs the frontend
TypeScript project check; the production build runs it as well.

## Backend

From `server/`:

```powershell
npm test
npm run test:integration
```

The suite includes always-runnable tests for the database safety guard.
Database-backed API tests are skipped unless `TEST_DATABASE_URL` is explicitly
set. They never fall back to `DATABASE_URL`; configuration is rejected if the
test URL identifies the same PostgreSQL endpoint or the same Supabase project
and database as `DATABASE_URL`. URL scheme aliases (`postgres://` and
`postgresql://`) and the default PostgreSQL port are normalized for comparison.

### Provision a dedicated Supabase test project

1. In Supabase, create a **new project** dedicated to ClinicFlow automated
   integration tests. Do not use the development project. Use a distinct,
   strong database password and retain it only in a local secret manager or
   ignored environment file.
2. From the test project's **Connect** panel, obtain its PostgreSQL connection
   URI. Prefer the direct database connection for migrations; if the host
   network requires a pooler, use session mode rather than transaction mode.
   The test project's project reference and database must be different from
   development.
3. In `server/`, create an untracked `.env.test` containing only the test
   project's URL:

   ```dotenv
   TEST_DATABASE_URL="postgresql://postgres:<TEST_PROJECT_PASSWORD>@db.<TEST_PROJECT_REF>.supabase.co:5432/postgres"
   ```

   Replace placeholders locally. Do not paste the URL into chat, commit it, or
   put it in a frontend environment file. `.env.test` is ignored by Git.
   Test connections force `sslmode=verify-full` and use the Supabase Root 2021
   CA available locally at `server/certs/prod-ca-2021.crt`; CA and hostname
   verification remain enabled for both the PostgreSQL driver and Prisma CLI.
4. Apply only the checked-in Prisma migrations to the dedicated test project:

   ```powershell
   npm run test:db:migrate
   ```

   This command uses `prisma.test.config.ts`, which requires
   `TEST_DATABASE_URL`, validates it against `DATABASE_URL`, and targets that
   URL explicitly. It runs `prisma migrate deploy`; it does not run `db push`,
   reset, or destructive schema commands.
5. From `server/`, run the API tests:

   ```powershell
   npm run test:integration
   ```

   The test runner loads `server/.env` and then `.env.test` without allowing the
   test file to overwrite variables already supplied by the process. The
   database guard runs before the API integration suite can connect. If
   `TEST_DATABASE_URL` is absent, API tests remain skipped and migration setup
   fails closed; the development `DATABASE_URL` is never substituted.

The integration suite creates uniquely named clinics and records through the
API. It deliberately does not delete test records automatically. Test fixtures
include a per-run UUID in their identifiers; keep the project disposable and
inspect or clean up test-owned records manually only in that isolated project.
Never use broad deletion or cleanup against the development project.

## Coverage

Backend API tests cover registration/login/current-user authorization, doctor
and patient CRUD and tenant isolation, appointment booking and concurrent
check-in idempotency, walk-in reuse and token allocation, queue status
transitions, priority permissions, doctor transfers, and audit history. Socket
integration tests cover JWT and doctor-profile validation, clinic/doctor room
isolation, minimal invalidation payloads, and committed queue changes.

Frontend tests cover login success/failure and expired-session handling,
appointment booking/check-in interactions, queue actions and role-gated
actions, dashboard panel loading/empty/error states, socket reconnection refresh,
and expired socket-session handling.
