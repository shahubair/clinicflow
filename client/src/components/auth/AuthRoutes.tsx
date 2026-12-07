import { Navigate, Outlet } from 'react-router-dom'
import { DoctorsProvider } from '../../context/DoctorsProvider'
import { useAuth } from '../../context/AuthContext'
import { AppShell } from '../layout/AppShell'

export function RequireAuth() {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">Checking your session…</div>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

export function GuestOnly() {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return <div className="p-8 text-center text-sm text-slate-500">Checking your session…</div>
  }

  return user ? <Navigate to="/" replace /> : <Outlet />
}

export function AuthenticatedApp() {
  return (
    <DoctorsProvider>
      <AppShell />
    </DoctorsProvider>
  )
}
