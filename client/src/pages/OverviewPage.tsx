import { useEffect, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  Stethoscope,
  UsersRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../api/client'
import { ActivityFeed } from '../components/dashboard/ActivityFeed'
import { AppointmentSchedule } from '../components/dashboard/AppointmentSchedule'
import { DoctorAvailability } from '../components/dashboard/DoctorAvailability'
import { MetricCard } from '../components/dashboard/MetricCard'
import { WaitingQueue } from '../components/dashboard/WaitingQueue'
import { useAuth } from '../context/AuthContext'
import type { DashboardResponse } from '../types/dashboard'
import type { DashboardMetric } from '../types'

const metricIcons = [CalendarDays, UsersRound, Stethoscope, CheckCircle2] as const
const metricTones = ['blue', 'amber', 'teal', 'green'] as const

export function OverviewPage() {
  const { user } = useAuth()
  const timeZone = user?.clinic.timezone ?? 'Asia/Kolkata'
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone,
  }).format(new Date())

  useEffect(() => {
    let active = true
    let controller: AbortController | null = null

    const refresh = async () => {
      if (document.visibilityState === 'hidden') return
      controller?.abort()
      const requestController = new AbortController()
      controller = requestController
      try {
        const result = await apiRequest<DashboardResponse>('/dashboard', { signal: requestController.signal })
        if (!active) return
        setDashboard(result)
        setError('')
      } catch (cause: unknown) {
        if (!active || requestController.signal.aborted) return
        setError(cause instanceof Error ? cause.message : 'Unable to load dashboard information.')
      } finally {
        if (active && controller === requestController) setIsLoading(false)
      }
    }

    void refresh()
    const intervalId = window.setInterval(() => void refresh(), 30_000)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      active = false
      controller?.abort()
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [user?.clinic.id])

  const dashboardMetrics: DashboardMetric[] = [
    {
      id: 'appointments',
      label: "Today's appointments",
      value: dashboard ? String(dashboard.metrics.appointmentsToday).padStart(2, '0') : '—',
      detail: 'scheduled today',
    },
    {
      id: 'waiting',
      label: 'Patients waiting',
      value: dashboard ? String(dashboard.metrics.patientsWaiting).padStart(2, '0') : '—',
      detail: 'currently waiting',
    },
    {
      id: 'consulting',
      label: 'Currently consulting',
      value: dashboard ? String(dashboard.metrics.patientsInConsultation).padStart(2, '0') : '—',
      detail: 'in consultation now',
    },
    {
      id: 'completed',
      label: 'Completed today',
      value: dashboard ? String(dashboard.metrics.completedConsultationsToday).padStart(2, '0') : '—',
      detail: 'completed consultations',
    },
  ]

  return (
    <div className="space-y-6 sm:space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-medium text-slate-500">{dateLabel}</p>
          <h2 className="mt-1 text-[23px] font-semibold tracking-[-0.04em] text-slate-900 sm:text-[26px]">
            Good morning, {user?.name ?? 'there'}
          </h2>
          <p className="mt-1 text-[12px] text-slate-500">Clinic information updates every 30 seconds.</p>
        </div>
        <Link to="/appointments" className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-md bg-brand-600 px-3.5 text-[11px] font-semibold text-white shadow-sm shadow-blue-900/10 transition-colors hover:bg-brand-700 sm:self-auto">
          <CalendarDays size={15} aria-hidden="true" />
          New appointment
        </Link>
      </div>

      {error && dashboard && (
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          Dashboard refresh failed. Showing the last successfully loaded information.
        </p>
      )}

      <section aria-label="Today's clinic summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardMetrics.map((metric, index) => {
          const Icon = metricIcons[index]
          const tone = metricTones[index]
          return <MetricCard key={metric.id} metric={metric} icon={Icon} tone={tone} />
        })}
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.12fr)_minmax(360px,0.88fr)]">
        <AppointmentSchedule
          appointments={dashboard?.appointments ?? []}
          isLoading={isLoading}
          error={dashboard ? '' : error}
          timeZone={timeZone}
        />
        <WaitingQueue
          queue={dashboard?.queue ?? []}
          waitingCount={dashboard?.metrics.patientsWaiting ?? 0}
          isLoading={isLoading}
          error={dashboard ? '' : error}
        />
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <DoctorAvailability doctors={dashboard?.doctors ?? []} isLoading={isLoading} error={dashboard ? '' : error} />
        <ActivityFeed
          items={dashboard?.activity ?? []}
          isLoading={isLoading}
          error={dashboard ? '' : error}
          timeZone={timeZone}
        />
      </div>
    </div>
  )
}