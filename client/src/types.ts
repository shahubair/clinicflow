export type AvatarTone = 'blue' | 'teal' | 'violet' | 'amber' | 'rose'

export interface DoctorAvailabilityItem {
  id: string
  name: string
  email: string
  initials: string
  specialization: string | null
  consultationDurationMinutes: number
  isActive: boolean
  status: 'Active' | 'Inactive'
  avatarTone: AvatarTone
}

export interface DashboardMetric {
  id: string
  label: string
  value: string
  detail: string
  change?: string
  trend?: 'up' | 'down' | 'steady'
}

export type QueueEntryStatus =
  | 'WAITING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'TRANSFERRED'

export type QueuePriority = 'NORMAL' | 'FOLLOW_UP' | 'PRIORITY'

export interface QueueEntryRecord {
  id: string
  doctorId: string
  tokenNumber: number
  patientName: string
  phoneNumber: string
  appointmentType: string
  priority: QueuePriority
  waitingMinutes: number
  status: QueueEntryStatus
  queueDate: string
  source: 'APPOINTMENT' | 'WALK_IN'
  replacementEntryId?: string
  transferredFromId?: string
  startedAt?: string
  completedAt?: string
  appointmentId?: string | null
  doctorName?: string
  waitingEstimateMinutes?: number
  patientsAhead?: number
}

export type QueueEventType =
  | 'CREATED'
  | 'STATUS_CHANGED'
  | 'TRANSFERRED'
  | 'PRIORITY_CHANGED'

export interface QueueActivityEvent {
  id: string
  doctorIds: string[]
  patientName: string
  eventType: QueueEventType
  detail: string
  time: string
  occurredAt: string
  tokenNumber: number
  doctorName: string
  fromPriority?: QueuePriority
  toPriority?: QueuePriority
  fromStatus?: QueueEntryStatus
  toStatus?: QueueEntryStatus
  replacementTokenNumber?: number
}