import { createContext, useContext } from 'react'
import type { DoctorAvailabilityItem } from '../types'

export interface NewDoctorValues {
  name: string
  email: string
  password: string
  specialization: string
  consultationDurationMinutes: number
}

export interface UpdateDoctorValues {
  name?: string
  email?: string
  specialization?: string | null
  consultationDurationMinutes?: number
  isActive?: boolean
}

export interface DoctorsContextValue {
  doctors: DoctorAvailabilityItem[]
  isLoading: boolean
  error: string
  refreshDoctors: () => Promise<void>
  createDoctor: (values: NewDoctorValues) => Promise<void>
  updateDoctor: (id: string, values: UpdateDoctorValues) => Promise<void>
  updateAvailability: (id: string, isActive: boolean) => Promise<void>
}

export const DoctorsContext = createContext<DoctorsContextValue | null>(null)

export function useDoctors(): DoctorsContextValue {
  const context = useContext(DoctorsContext)
  if (!context) {
    throw new Error('useDoctors must be used within a DoctorsProvider.')
  }
  return context
}
