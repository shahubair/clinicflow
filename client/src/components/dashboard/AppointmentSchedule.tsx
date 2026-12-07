import { ArrowRight, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { AppointmentRecord, AppointmentStatus } from '../../types/appointments'
import { formatTimeInTimezone } from '../../utils/dateTime'

interface AppointmentScheduleProps {
  appointments: AppointmentRecord[]
  isLoading: boolean
  error: string
  timeZone: string
}

const avatarTones = [
  'bg-blue-100 text-blue-800',
  'bg-teal-100 text-teal-800',
  'bg-violet-100 text-violet-800',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-800',
]

const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Scheduled',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

export function AppointmentSchedule({ appointments, isLoading, error, timeZone }: AppointmentScheduleProps) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
        <div>
          <h2 className="text-[14px] font-semibold text-slate-900">Today&apos;s schedule</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">Your next appointments at a glance</p>
        </div>
        <Link to="/appointments" className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-brand-700 hover:text-brand-800">
          Full schedule <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>

      <div className="divide-y divide-slate-100 px-4 sm:px-5">
        {isLoading && <p role="status" className="py-8 text-center text-[11px] text-slate-500">Loading today&apos;s appointments…</p>}
        {!isLoading && error && <p role="alert" className="py-8 text-center text-[11px] text-rose-700">{error}</p>}
        {!isLoading && !error && appointments.length === 0 && <p className="py-8 text-center text-[11px] text-slate-500">No appointments scheduled for today.</p>}
        {!isLoading && !error && appointments.map((appointment, index) => (
          <article key={appointment.id} className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-3 py-3.5 sm:grid-cols-[54px_minmax(0,1fr)_auto] sm:gap-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tabular-nums text-slate-600">
              <Clock3 size={13} className="hidden text-slate-400 sm:block" aria-hidden="true" />
              {formatTimeInTimezone(appointment.scheduledAt, timeZone)}
            </div>
            <div className="flex min-w-0 items-center gap-3">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${avatarTones[index % avatarTones.length]}`}>
                {initials(appointment.patient.fullName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate text-[12px] font-semibold text-slate-800">{appointment.patient.fullName}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-600">
                    {statusLabels[appointment.status]}
                  </span>
                </span>
                <span className="mt-1 block truncate text-[10px] text-slate-500">{appointment.doctor.user.name}</span>
              </span>
            </div>
          </article>
        ))}
      </div>
      <div className="border-t border-slate-100 px-4 py-3 sm:px-5">
        <Link to="/appointments" className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">+ Add an appointment</Link>
      </div>
    </section>
  )
}
