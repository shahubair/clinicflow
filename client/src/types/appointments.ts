export type AppointmentStatus =
  | 'SCHEDULED'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW'

export interface AppointmentQueueEvent {
  id: string
  eventType: 'CREATED' | 'STATUS_CHANGED' | 'PRIORITY_CHANGED' | 'TRANSFERRED'
  fromStatus: string | null
  toStatus: string | null
  fromPriority: string | null
  toPriority: string | null
  replacementEntryId: string | null
  occurredAt: string
}

export interface AppointmentQueueEntry {
  id: string
  queueDate: string
  tokenNumber: number
  status: string
  priority: string
  replacementEntryId: string | null
  createdAt: string
  doctor: { id: string; user: { name: string } }
  transferredFrom: {
    id: string
    queueDate: string
    tokenNumber: number
    doctor: { user: { name: string } }
  } | null
  replacementEntry: {
    id: string
    queueDate: string
    tokenNumber: number
    doctor: { user: { name: string } }
  } | null
  events: AppointmentQueueEvent[]
}

export interface AppointmentRecord {
  id: string
  scheduledAt: string
  status: AppointmentStatus
  createdAt: string
  updatedAt: string
  patient: {
    id: string
    fullName: string
    phoneNumber: string
  }
  doctor: {
    id: string
    specialization: string | null
    user: { name: string }
  }
  queueEntries?: AppointmentQueueEntry[]
}

export interface AppointmentListResponse {
  appointments: AppointmentRecord[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export interface AppointmentDetailsResponse {
  appointment: AppointmentRecord & { queueEntries: AppointmentQueueEntry[] }
}

export interface AppointmentCreateValues {
  patientId: string
  doctorId: string
  scheduledAt: string
  date: string
}
