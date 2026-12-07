# Doctor management

Doctor management is available under `/api/doctors` to authenticated
`CLINIC_STAFF` users. The clinic scope is derived from the authenticated user;
request bodies do not accept a clinic ID.

- `GET /api/doctors` lists doctors in the current clinic with the associated
  user's name and email.
- `POST /api/doctors` creates a `DOCTOR` user and doctor profile in one Prisma
  transaction. Passwords are bcrypt-hashed before storage.
- `GET /api/doctors/:id` returns a doctor only when the doctor belongs to the
  current clinic.
- `PATCH /api/doctors/:id` updates name, email, specialization, consultation
  duration, and optionally active status.
- `PATCH /api/doctors/:id/availability` updates active status.

Emails are unique per clinic according to the existing Prisma schema. Duplicate
emails in the same clinic return `409`; an ID from another clinic is reported as
not found.

The frontend loads the clinic's doctors through the authenticated API and uses
active doctors in appointment and queue selectors. Appointment, patient, and
queue records themselves remain on their existing mock-store implementation.
