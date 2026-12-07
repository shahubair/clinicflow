import type { AuthUser } from './AuthContext'

export function formatRole(role: AuthUser['role']): string {
  return role === 'CLINIC_STAFF' ? 'Clinic staff' : 'Doctor'
}

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
