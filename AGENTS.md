# ClinicFlow Agent Guide

This file is the repository-wide guidance for people and coding agents working on ClinicFlow. Preserve the product and architecture decisions below unless the user explicitly changes them. Keep changes scoped to the requested work and do not introduce unrelated features or dependencies.

## Product Context

ClinicFlow is a B2B SaaS application for independent private clinics, typically with one to three doctors. It digitizes patient registration, appointment scheduling, doctor-specific queues, and waiting-time management.

The initial product supports these authenticated roles:

- `CLINIC_STAFF`
- `DOCTOR`

Patients do not need accounts initially. Patients can choose a preferred doctor, book appointments, join as walk-ins, and check queue status. Do not add patient accounts or patient-facing medical records as part of the initial MVP.

The MVP does not store or manage diagnoses, prescriptions, or other medical records. Keep patient data limited to what is needed for registration, scheduling, and queue operations.

## Repository Layout and Stack

- `client/` contains the React, TypeScript, and Vite frontend. Tailwind CSS is part of the frontend stack.
- `server/` contains the Node.js, Express, and TypeScript backend.
- `docs/` contains project documentation.
- PostgreSQL is the planned relational database, accessed through Prisma ORM.
- Zod is used to validate untrusted input at application boundaries.
- Socket.IO supports real-time queue updates; REST APIs remain the standard request/response interface.

Keep frontend and backend responsibilities separate. Follow the existing package configuration and local code style. Run package scripts from the relevant directory; do not assume there are root-level scripts. Existing scripts include `client`: `dev`, `build`, `lint`, and `preview`; `server`: `dev`, `build`, and `start`. Use test commands only when they are defined by the package.

## Architecture

- Build a modular monolith, not a collection of independently deployed microservices.
- Organize backend code into clear modules, preferably by feature or domain as the application grows. Keep HTTP routing, domain behavior, and persistence responsibilities understandable and testable.
- Use REST endpoints for application operations. Use Socket.IO for timely client updates, not as a substitute for validating or persisting state on the server.
- Use Prisma for database access when database work is in scope. Keep persistence behind the backend; the frontend must not connect directly to PostgreSQL.
- Validate request data with Zod on the server. TypeScript types do not replace runtime validation.
- Use database transactions for operations that must remain consistent under concurrent requests, especially queue token allocation and queue changes.
- Avoid circular module dependencies and unnecessary abstraction. Prefer existing project patterns and utilities.

## Domain Invariants

- A clinic can accept both appointments and walk-ins.
- Each doctor has an independent queue. Queue ordering and token allocation must respect the selected doctor and clinic.
- Queue tokens are sequential within the applicable doctor-specific queue; concurrent arrivals must not receive conflicting or skipped tokens because of a race.
- Appointment check-in must be idempotent under concurrency. In one Prisma transaction, conditionally transition an eligible appointment to `CHECKED_IN` and create its initial queue entry and `CREATED` event only when that transition succeeds. A repeated or racing request must return the existing queue lineage or a conflict, never create a duplicate initial check-in. Keep multiple appointment-linked queue entries available for valid doctor transfers.
- Patients may choose a preferred doctor. Preserve that choice through the appointment or queue workflow unless the user changes it or an explicitly designed workflow requires otherwise.
- A doctor transfer must preserve the original queue entry and appointment, mark the original entry as transferred, and link a replacement entry for the same clinic and patient. Keep transfer history auditable.
- Only authorized clinic staff may adjust queue priority. Every priority change must be auditable; do not silently bypass or erase its audit history.
- Queue-status access for patients must reveal only the minimum information needed for their own status and must not expose another patient's information.
- Enforce clinic-level data isolation across reads, writes, queue operations, and real-time events. Never rely on a client-supplied clinic identifier as proof of access; derive and verify tenant scope on the server.

## Security and Privacy

- Implement secure authentication and role-based authorization for staff and doctors. Check authorization on the server for every protected operation; hiding a frontend control is not authorization.
- Scope database queries and real-time subscriptions to the authenticated user's clinic and permitted role.
- Treat all client input, URL parameters, headers, and socket messages as untrusted. Validate and authorize them before use.
- Never commit, log, expose in responses, or hard-code secrets, credentials, private keys, or production environment values. Use environment configuration and keep example files limited to placeholders or non-sensitive defaults.
- Return useful, consistent errors without exposing stack traces, internal implementation details, or sensitive patient data to clients.
- Collect and return only the patient information required for the current workflow.

## Engineering Standards

- Keep TypeScript strict. Prefer precise types and safe narrowing; avoid `any` unless there is a clear, documented interoperability reason.
- Handle expected failures explicitly, including invalid input, missing resources, authorization failures, and database conflicts.
- Keep React components reusable where reuse improves clarity. Avoid premature generalization and duplicated business rules between client and server.
- Keep business invariants authoritative on the backend; frontend validation is for usability, not security or correctness.
- Do not add dependencies when the existing stack or platform APIs are sufficient. Add one only when it is necessary for the requested behavior and fits the current architecture.
- Do not commit or push changes unless explicitly asked.

## Testing and Verification

- Add automated tests for critical business behavior when implementing it, especially queue token allocation under concurrency, doctor-specific queue separation, priority authorization and auditability, and clinic-level isolation.
- Test important failure paths as well as successful behavior. Use database-backed integration tests for persistence and transaction guarantees when the database test environment exists.
- For a change, run the narrowest relevant tests and type/build checks available in the affected package. Run the client lint script when frontend code is affected.
- Do not claim tests were run if the corresponding test setup or command is absent. Report verification limits clearly.

## Change Discipline

- Inspect the relevant code and package configuration before editing. Preserve existing project decisions and user changes.
- Make the smallest complete change for the requested task. Do not modify unrelated frontend or backend areas.
- Do not implement authentication, database features, business workflows, or other roadmap work unless it is explicitly part of the task.
- Update documentation when a change alters documented behavior or project conventions.