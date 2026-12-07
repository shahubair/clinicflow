# Patient management

Patient management uses `/api/patients` and existing patient, appointment,
queue, and doctor models. Patient records are scoped to the authenticated
user's clinic; client-provided clinic IDs are not accepted.

- Authenticated clinic staff and doctors can list patients, search by name or
  phone, filter by preferred doctor, and view profiles.
- Only clinic staff can register or edit patient details.
- Patient creation and updates validate preferred doctors against the current
  clinic. Duplicate phone numbers are compared by digits within the clinic and
  checked in serializable transactions to prevent concurrent duplicates without
  changing the existing schema.
- Profile appointment history and queue history are returned separately.
  Queue entries remain distinct and include their transfer-from and
  replacement-entry relationships.

The patient directory uses server-side pagination (`page` and `pageSize`, up
to 100 rows per page). No diagnoses, prescriptions, or clinical notes are
collected or returned.

Appointment scheduling and check-in are database-backed by the appointment
module. Walk-in registration and the Queue Management screen continue to use
their existing mock store.
