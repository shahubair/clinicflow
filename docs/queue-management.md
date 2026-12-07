# Queue Management

The authenticated queue API is mounted at `/api/queue`. Every route is clinic-scoped from the authenticated user; clients must not send a clinic ID.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/queue` | List today's entries, optionally filtered by `doctorId` and `status`. |
| POST | `/api/queue/walk-ins` | Reuse or register a patient and create a walk-in entry. |
| PATCH | `/api/queue/:id/status` | Start, complete, or cancel an entry using allowed status transitions. |
| PATCH | `/api/queue/:id/priority` | Change a waiting entry's priority; clinic staff only. |
| POST | `/api/queue/:id/transfer` | Transfer a waiting entry to another doctor; clinic staff only. |
| GET | `/api/queue/:id/history` | Read chronological events and linked transfer entries. |

Walk-in registration, token allocation, and audit-event creation run transactionally. Tokens are sequential per clinic, doctor, and queue date, with serializable transaction retries for allocation conflicts. Appointment check-ins use the existing appointment workflow and appear in the queue after the page refreshes.

Wait estimates are approximate. They combine the number of waiting patients ahead, the doctor's consultation duration, and any remaining time for an active consultation.

The queue page refreshes queue data every three seconds and when the browser window regains focus. Transfer events record the old and replacement entries, but the current Prisma schema has no transfer-reason field, so the API does not collect or persist a reason.
