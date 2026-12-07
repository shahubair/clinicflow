import { createContext, useContext } from 'react'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'CLINIC_STAFF' | 'DOCTOR'
  clinic: {
    id: string
    name: string
    address: string | null
    phone: string | null
    timezone: string
  }
}

export interface RegistrationDetails {
  clinicName: string
  clinicAddress: string
  clinicPhone: string
  adminName: string
  adminEmail: string
  password: string
}

export interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (details: RegistrationDetails) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return context
}
