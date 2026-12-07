import type { QueueEntryStatus, QueuePriority } from '../types'
import type { AppointmentStatus } from './appointments'

export interface PatientSummary {
  id: string
  fullName: string
  phoneNumber: string
  preferredDoctorId: string | null
  preferredDoctor: { id: string; name: string } | null
  createdAt: string
  appointmentCount: number
  queueEntryCount: number
}

export interface PatientAppointmentHistory {
  id: string
  scheduledAt: string
  status: AppointmentStatus
  doctor: { id: string; name: string }
}

export interface PatientQueueHistory {
  id: string
  doctorId: string
  doctorName: string
  appointmentId: string | null
  queueDate: string
  tokenNumber: number
  status: QueueEntryStatus
  priority: QueuePriority
  replacementEntryId: string | null
  createdAt: string
  transferredFrom: {
    id: string
    tokenNumber: number
    queueDate: string
    doctorName: string
  } | null
  replacementEntry: {
    id: string
    tokenNumber: number
    queueDate: string
    doctorName: string
  } | null
}

export interface PatientProfile extends Omit<PatientSummary, 'appointmentCount' | 'queueEntryCount'> {
  updatedAt: string
  preferredDoctor: (PatientSummary['preferredDoctor'] & {
    email: string
    specialization: string | null
  }) | null
  appointments: PatientAppointmentHistory[]
  queueEntries: PatientQueueHistory[]
}

export interface PatientValues {
  fullName: string
  phoneNumber: string
  preferredDoctorId: string | null
}

export interface PatientListResponse {
  patients: PatientSummary[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export interface PatientProfileResponse {
  patient: PatientProfile
}
