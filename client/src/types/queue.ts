import type { QueueActivityEvent, QueueEntryRecord } from '../types'

export interface QueueApiEntry extends Omit<
  QueueEntryRecord,
  'patientName' | 'phoneNumber' | 'appointmentType' | 'source' | 'waitingMinutes' | 'startedAt' | 'completedAt'
> {
  startedAt: string | null
  completedAt: string | null
  patient: {
    id: string
    fullName: string
    phoneNumber: string
    preferredDoctorId: string | null
  }
  doctor: {
    id: string
    consultationDurationMinutes: number
    user: { name: string }
  }
  appointment: { id: string; scheduledAt: string } | null
  transferredFrom: {
    id: string
    tokenNumber: number
    status: QueueEntryRecord['status']
    doctor: { id: string; user: { name: string } }
  } | null
  replacementEntry: {
    id: string
    tokenNumber: number
    status: QueueEntryRecord['status']
    doctor: { id: string; user: { name: string } }
  } | null
  waitingEstimateMinutes?: number
  patientsAhead?: number
  estimateIsApproximate?: true
}

export interface QueueApiEvent {
  id: string
  eventType: QueueActivityEvent['eventType']
  fromStatus: QueueEntryRecord['status'] | null
  toStatus: QueueEntryRecord['status'] | null
  fromPriority: QueueEntryRecord['priority'] | null
  toPriority: QueueEntryRecord['priority'] | null
  replacementEntryId: string | null
  occurredAt: string
  queueEntry: {
    id: string
    tokenNumber: number
    status: QueueEntryRecord['status']
    patient: { id: string; fullName: string }
    doctor: { id: string; user: { name: string } }
  }
  replacementEntry: {
    id: string
    tokenNumber: number
    doctor: { id: string; user: { name: string } }
  } | null
}

export interface QueueListResponse {
  queueDate: string
  entries: QueueApiEntry[]
  events: QueueApiEvent[]
}

export interface QueueHistoryResponse {
  entry: QueueApiEntry & { events: QueueApiEvent[] }
}
