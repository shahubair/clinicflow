import { CalendarDays, Check, Clock3, RefreshCw, Stethoscope, X } from 'lucide-react'
import type { AppointmentRecord, AppointmentStatus } from '../../types/appointments'
import { formatDateTimeInTimezone } from '../../utils/dateTime'

interface AppointmentDetailsPanelProps {
  appointment: AppointmentRecord | null
  isLoading: boolean
  error: string
  canManage: boolean
  isUpdating: boolean
  checkingInId: string | null
  timeZone: string
  onClose: () => void
  onRetry: () => void
  onCheckIn: (appointmentId: string) => void
  onUpdateStatus: (status: AppointmentStatus) => void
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
  CONFIRMED: 'bg-blue-50 text-blue-700',
  CHECKED_IN: 'bg-emerald-50 text-emerald-700',
  COMPLETED: 'bg-teal-50 text-teal-700',
  CANCELLED: 'bg-rose-50 text-rose-700',
  NO_SHOW: 'bg-amber-50 text-amber-800',
}

function displayQueueDate(value: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(new Date(`${value.slice(0, 10)}T00:00:00`))
}

function statusActions(status: AppointmentStatus): { label: string; value: AppointmentStatus }[] {
  if (status === 'SCHEDULED') {
    return [{ label: 'Confirm appointment', value: 'CONFIRMED' }, { label: 'Cancel', value: 'CANCELLED' }, { label: 'Mark no-show', value: 'NO_SHOW' }]
  }
  if (status === 'CONFIRMED') {
    return [{ label: 'Cancel', value: 'CANCELLED' }, { label: 'Mark no-show', value: 'NO_SHOW' }]
  }
  if (status === 'CHECKED_IN') return [{ label: 'Mark completed', value: 'COMPLETED' }]
  return []
}

export function AppointmentDetailsPanel({
  appointment,
  isLoading,
  error,
  canManage,
  isUpdating,
  checkingInId,
  timeZone,
  onClose,
  onRetry,
  onCheckIn,
  onUpdateStatus,
}: AppointmentDetailsPanelProps) {
  const queueEntries = appointment?.queueEntries ?? []

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <button type="button" aria-label="Close appointment details overlay" onClick={onClose} className="absolute inset-0 bg-slate-950/30" />
      <aside role="dialog" aria-modal="true" aria-labelledby="appointment-details-title" className="relative z-10 flex h-full w-full max-w-[620px] flex-col border-l border-slate-200 bg-[#f8fafc] shadow-2xl shadow-slate-950/15">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 sm:px-7">
          <div className="min-w-0">
            <h2 id="appointment-details-title" className="truncate text-[17px] font-semibold tracking-[-0.02em] text-slate-900">
              {appointment?.patient.fullName ?? 'Appointment details'}
            </h2>
            {appointment && <p className="mt-1 text-[11px] text-slate-500">{appointment.patient.phoneNumber}</p>}
          </div>
          <button type="button" aria-label="Close appointment details" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} aria-hidden="true" /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {isLoading && <div className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-[12px] text-slate-500">Loading appointment…</div>}
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-[12px] text-rose-800">
              <p>{error}</p>
              <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 font-semibold underline underline-offset-2"><RefreshCw size={12} aria-hidden="true" />Try again</button>
            </div>
          )}
          {appointment && (
            <>
              <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[appointment.status]}`}>{statusLabels[appointment.status]}</span>
                  <span className="text-[10px] text-slate-400">Appointment</span>
                </div>
                <div className="flex items-start gap-2 text-[11px] text-slate-700"><CalendarDays size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />{formatDateTimeInTimezone(appointment.scheduledAt, timeZone)}</div>
                <div className="flex items-center gap-2 text-[11px] text-slate-700"><Stethoscope size={14} className="shrink-0 text-slate-400" aria-hidden="true" />{appointment.doctor.user.name}{appointment.doctor.specialization ? ` · ${appointment.doctor.specialization}` : ''}</div>
                {canManage && (
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {appointment.status === 'SCHEDULED' || appointment.status === 'CONFIRMED' ? (
                      <button type="button" disabled={checkingInId !== null || isUpdating} onClick={() => onCheckIn(appointment.id)} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-600 px-3 text-[10px] font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                        <Check size={13} aria-hidden="true" />{checkingInId === appointment.id ? 'Checking in…' : 'Check in patient'}
                      </button>
                    ) : null}
                    {statusActions(appointment.status).map((action) => (
                      <button key={action.value} type="button" disabled={isUpdating || checkingInId !== null} onClick={() => onUpdateStatus(action.value)} className="h-8 rounded-md border border-slate-200 px-3 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">
                        {isUpdating ? 'Updating…' : action.label}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <h3 className="text-[12px] font-semibold text-slate-800">Queue history</h3>
                  <span className="text-[10px] text-slate-500">{queueEntries.length} {queueEntries.length === 1 ? 'entry' : 'entries'}</span>
                </div>
                {queueEntries.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[11px] text-slate-500">No queue entry exists. Booking this appointment does not check the patient in.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {queueEntries.map((entry) => (
                      <article key={entry.id} className="space-y-2 px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-800">Token {String(entry.tokenNumber).padStart(3, '0')} · {entry.doctor.user.name}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-semibold text-slate-600">{entry.status.replace('_', ' ')}</span>
                        </div>
                        <p className="text-[10px] text-slate-500">{displayQueueDate(entry.queueDate)} · {entry.priority.replace('_', ' ')}</p>
                        {entry.transferredFrom && <p className="text-[10px] text-violet-700">Transferred from token {String(entry.transferredFrom.tokenNumber).padStart(3, '0')} · {entry.transferredFrom.doctor.user.name}</p>}
                        {entry.replacementEntry && <p className="text-[10px] text-violet-700">Replaced by token {String(entry.replacementEntry.tokenNumber).padStart(3, '0')} · {entry.replacementEntry.doctor.user.name}</p>}
                        {entry.events.map((event) => (
                          <div key={event.id} className="flex items-start gap-2 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                            <Clock3 size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                            <span>{event.eventType.replace('_', ' ')} · {formatDateTimeInTimezone(event.occurredAt, timeZone)}</span>
                          </div>
                        ))}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
