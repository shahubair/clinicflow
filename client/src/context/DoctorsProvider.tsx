import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiRequest } from '../api/client'
import type { AvatarTone, DoctorAvailabilityItem } from '../types'
import { DoctorsContext, type NewDoctorValues, type UpdateDoctorValues } from './DoctorsContext'

interface ApiDoctor {
  id: string
  specialization: string | null
  consultationDurationMinutes: number
  isActive: boolean
  user: {
    id: string
    name: string
    email: string
  }
}

interface DoctorsResponse {
  doctors: ApiDoctor[]
}

interface DoctorResponse {
  doctor: ApiDoctor
}

const avatarTones: AvatarTone[] = ['blue', 'teal', 'violet', 'amber', 'rose']

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

function mapDoctor(doctor: ApiDoctor, index: number): DoctorAvailabilityItem {
  return {
    id: doctor.id,
    name: doctor.user.name,
    email: doctor.user.email,
    initials: initials(doctor.user.name),
    specialization: doctor.specialization,
    consultationDurationMinutes: doctor.consultationDurationMinutes,
    isActive: doctor.isActive,
    status: doctor.isActive ? 'Active' : 'Inactive',
    avatarTone: avatarTones[index % avatarTones.length],
  }
}

export function DoctorsProvider({ children }: { children: ReactNode }) {
  const [doctors, setDoctors] = useState<DoctorAvailabilityItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const refreshDoctors = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const { doctors: records } = await apiRequest<DoctorsResponse>('/doctors')
      setDoctors(records.map(mapDoctor))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load doctors.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    async function loadDoctors() {
      try {
        const { doctors: records } = await apiRequest<DoctorsResponse>('/doctors')
        if (isMounted) setDoctors(records.map(mapDoctor))
      } catch (cause) {
        if (isMounted) setError(cause instanceof Error ? cause.message : 'Unable to load doctors.')
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    void loadDoctors()
    return () => {
      isMounted = false
    }
  }, [])

  const createDoctor = useCallback(async (values: NewDoctorValues) => {
    const { doctor } = await apiRequest<DoctorResponse>('/doctors', {
      method: 'POST',
      body: JSON.stringify(values),
    })
    setDoctors((current) => [...current, mapDoctor(doctor, current.length)].sort((a, b) => a.name.localeCompare(b.name)))
  }, [])

  const updateDoctor = useCallback(async (id: string, values: UpdateDoctorValues) => {
    const { doctor } = await apiRequest<DoctorResponse>(`/doctors/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(values),
    })
    setDoctors((current) => current.map((item, index) => item.id === id ? mapDoctor(doctor, index) : item).sort((a, b) => a.name.localeCompare(b.name)))
  }, [])

  const updateAvailability = useCallback(async (id: string, isActive: boolean) => {
    const { doctor } = await apiRequest<DoctorResponse>(`/doctors/${encodeURIComponent(id)}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    })
    setDoctors((current) => current.map((item, index) => item.id === id ? mapDoctor(doctor, index) : item))
  }, [])

  const value = useMemo(
    () => ({ doctors, isLoading, error, refreshDoctors, createDoctor, updateDoctor, updateAvailability }),
    [doctors, isLoading, error, refreshDoctors, createDoctor, updateDoctor, updateAvailability],
  )

  return <DoctorsContext.Provider value={value}>{children}</DoctorsContext.Provider>
}
