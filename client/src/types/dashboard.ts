import type { AppointmentRecord } from './appointments'
import type { QueueEntryStatus, QueuePriority } from '../types'

export interface DashboardQueueEntry {
  id: string
  tokenNumber: number
  status: Extract<QueueEntryStatus, 'WAITING' | 'IN_PROGRESS'>
  priority: QueuePriority
  waitingMinutes: number
  patient: { fullName: string }
  doctor: { user: { name: string } }
}

export interface DashboardDoctor {
  id: string
  name: string
  specialization: string | null
  isActive: boolean
  currentQueueCount: number
}

export interface DashboardActivity {
  id: string
  eventType: 'CREATED' | 'STATUS_CHANGED' | 'PRIORITY_CHANGED' | 'TRANSFERRED'
  fromStatus: QueueEntryStatus | null
  toStatus: QueueEntryStatus | null
  fromPriority: QueuePriority | null
  toPriority: QueuePriority | null
  occurredAt: string
  queueEntry: {
    patient: { fullName: string }
    doctor: { user: { name: string } }
  }
}

export interface DashboardResponse {
  date: string
  metrics: {
    appointmentsToday: number
    patientsWaiting: number
    patientsInConsultation: number
    completedConsultationsToday: number
  }
  appointments: AppointmentRecord[]
  queue: DashboardQueueEntry[]
  doctors: DashboardDoctor[]
  activity: DashboardActivity[]
}
