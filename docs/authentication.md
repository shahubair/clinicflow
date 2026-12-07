# Authentication

ClinicFlow uses database-backed authentication through the Express API and
Prisma. Clinic registration creates the clinic and its initial
`CLINIC_STAFF` account in one transaction. Passwords are stored as bcrypt
hashes; password hashes are never returned by the API.

## Configuration

Set `JWT_SECRET` only in the backend environment to a high-entropy secret of at
least 32 characters. Keep it out of frontend variables and source control.
`DATABASE_URL` is also required by the backend.

The public frontend build variable `VITE_API_BASE_URL` must be an absolute
HTTPS API URL in production, ending in `/api`. Local development defaults to
`http://localhost:3000/api`.

Login and registration are rate-limited per client IP. Defaults are 30 failed
login attempts per 15 minutes and 5 registration requests per hour. Configure
these limits with `AUTH_LOGIN_LIMIT`, `AUTH_LOGIN_WINDOW_MS`,
`AUTH_REGISTER_LIMIT`, and `AUTH_REGISTER_WINDOW_MS`. Limits use an in-memory
store and therefore apply per backend instance.

## Endpoints

- `POST /api/auth/register` accepts `clinicName`, `clinicAddress`,
  `clinicPhone`, `adminName`, `adminEmail`, and `password`. Clinic and initial
  staff account creation is transactional; a JWT is returned on success.
- `POST /api/auth/login` accepts `email` and `password`, verifies the bcrypt
  hash, and returns a JWT on success. Invalid credentials use a generic error.
- `GET /api/auth/me` requires a valid bearer JWT and returns the authenticated
  user's ID, name, email, role, and clinic details.

JWTs are signed with the backend secret and expire after one hour. REST requests
and Socket.IO handshakes validate the token and load the current user from the
database. Sockets are disconnected when the token expires; user and doctor
authorization are rechecked periodically while a socket is connected. The
frontend stores the token in session storage, attaches it to API requests, and
clears the session when the server reports an expired or invalid session.

Application data for patients, appointments, dashboard, and queues is served
by the authenticated backend and persisted through Prisma; clinic scope is
derived from the authenticated user rather than supplied as an authorization
claim by the frontend.
