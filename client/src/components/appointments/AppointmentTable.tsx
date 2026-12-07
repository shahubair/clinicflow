import { Check, Clock3, UserRound } from 'lucide-react'
import type { AppointmentRecord, AppointmentStatus } from '../../types/appointments'
import { formatTimeInTimezone } from '../../utils/dateTime'

interface AppointmentTableProps {
  appointments: AppointmentRecord[]
  canManage: boolean
  checkingInId: string | null
  timeZone: string
  onCheckIn: (appointmentId: string) => void
  onSelect: (appointmentId: string) => void
}

const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Scheduled',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No show',
}

const statusStyles: Record<AppointmentStatus, string> = {
  SCHEDULED: 'bg-slate-100 text-slate-600',
  CONFIRMED: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  CHECKED_IN: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  COMPLETED: 'bg-teal-50 text-teal-700 ring-1 ring-teal-100',
  CANCELLED: 'bg-rose-50 text-rose-700 ring-1 ring-rose-100',
  NO_SHOW: 'bg-amber-50 text-amber-800 ring-1 ring-amber-100',
}

function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[status]}`}>
      {statusLabels[status]}
    </span>
  )
}

function CheckInButton({ appointmentId, checkingInId, onCheckIn }: {
  appointmentId: string
  checkingInId: string | null
  onCheckIn: (appointmentId: string) => void
}) {
  const isCheckingIn = checkingInId === appointmentId
  return (
    <button
      type="button"
      disabled={checkingInId !== null}
      onClick={() => onCheckIn(appointmentId)}
      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-brand-200 bg-brand-50 px-2.5 text-[10px] font-semibold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <Check size={13} aria-hidden="true" />
      {isCheckingIn ? 'Checking in…' : 'Check in'}
    </button>
  )
}

export function AppointmentTable({ appointments, canManage, checkingInId, timeZone, onCheckIn, onSelect }: AppointmentTableProps) {
  if (appointments.length === 0) {
    return (
      <div className="flex min-h-52 flex-col items-center justify-center px-6 text-center">
        <span className="flex size-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          <UserRound size={18} aria-hidden="true" />
        </span>
        <p className="mt-3 text-[13px] font-semibold text-slate-800">No appointments found</p>
        <p className="mt-1 text-[11px] text-slate-500">Try changing your date or filters.</p>
      </div>
    )
  }

  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <th className="px-5 py-3">Time</th>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {appointments.map((appointment) => (
              <tr key={appointment.id} className="text-[12px] text-slate-700 transition-colors hover:bg-slate-50/70">
                <td className="whitespace-nowrap px-5 py-4 font-medium tabular-nums text-slate-600">
                  <span className="inline-flex items-center gap-2"><Clock3 size={14} className="text-slate-400" aria-hidden="true" />{formatTimeInTimezone(appointment.scheduledAt, timeZone)}</span>
                </td>
                <td className="px-4 py-4">
                  <button type="button" onClick={() => onSelect(appointment.id)} className="text-left">
                    <span className="block font-semibold text-slate-800 hover:text-brand-700">{appointment.patient.fullName}</span>
                    <span className="mt-0.5 block text-[10px] text-slate-500">{appointment.patient.phoneNumber}</span>
                  </button>
                </td>
                <td className="whitespace-nowrap px-4 py-4">{appointment.doctor.user.name}</td>
                <td className="whitespace-nowrap px-4 py-4"><StatusBadge status={appointment.status} /></td>
                <td className="whitespace-nowrap px-5 py-4 text-right">
                  {canManage && ['SCHEDULED', 'CONFIRMED'].includes(appointment.status)
                    ? <CheckInButton appointmentId={appointment.id} checkingInId={checkingInId} onCheckIn={onCheckIn} />
                    : <span className="text-[10px] text-slate-300">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 lg:hidden">
        {appointments.map((appointment) => (
          <article key={appointment.id} className="space-y-3 px-4 py-4 sm:px-5">
            <div className="flex items-start justify-between gap-3">
              <button type="button" onClick={() => onSelect(appointment.id)} className="min-w-0 text-left">
                <span className="block truncate text-[13px] font-semibold text-slate-900">{appointment.patient.fullName}</span>
                <span className="mt-0.5 block text-[10px] text-slate-500">{appointment.patient.phoneNumber}</span>
              </button>
              <StatusBadge status={appointment.status} />
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[10px]">
              <div>
                <p className="text-slate-400">Time</p>
                <p className="mt-0.5 font-medium tabular-nums text-slate-700">{formatTimeInTimezone(appointment.scheduledAt, timeZone)}</p>
              </div>
              <div>
                <p className="text-slate-400">Doctor</p>
                <p className="mt-0.5 truncate font-medium text-slate-700">{appointment.doctor.user.name}</p>
              </div>
            </div>
            {canManage && ['SCHEDULED', 'CONFIRMED'].includes(appointment.status) && (
              <div className="flex justify-end border-t border-slate-100 pt-2">
                <CheckInButton appointmentId={appointment.id} checkingInId={checkingInId} onCheckIn={onCheckIn} />
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  )
}
