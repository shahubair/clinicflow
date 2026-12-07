# Appointment management

Appointment management uses `/api/appointments` and the existing Prisma
appointment, patient, doctor, queue-entry, and queue-event models. No schema
change is required. Every endpoint requires authentication and derives clinic
scope from the authenticated user.

- Clinic staff can list, create, update, and check in appointments. Doctors can
  read only appointments assigned to their own doctor record.
- Lists support clinic-local date, doctor, status, patient name/phone filters,
  and pagination. Details include queue history, transfer relationships, and
  queue audit events.
- New appointments require an existing clinic patient and active clinic
  doctor. Booking only creates a `SCHEDULED` appointment; it does not allocate
  a queue token or create a queue entry.
- Rescheduling is allowed before check-in. Status changes are limited to
  `SCHEDULED -> CONFIRMED/CANCELLED/NO_SHOW`,
  `CONFIRMED -> CANCELLED/NO_SHOW`, and `CHECKED_IN -> COMPLETED`.
- Check-in conditionally transitions a `SCHEDULED` or `CONFIRMED` appointment
  to `CHECKED_IN`, allocates the next token for the clinic-local queue date,
  creates the initial `QueueEntry`, and records a `CREATED` `QueueEvent` in one
  serializable transaction. Serialization and token uniqueness conflicts are
  retried; repeated check-in returns the existing queue entry instead of
  creating another initial entry.
- Queue transfers remain separate linked queue-entry history records for the
  appointment.

The appointment directory and dashboard schedule use the API. Walk-in
registration and the Queue Management screen still use the pre-existing
mock-store implementation and are not changed by this module.
