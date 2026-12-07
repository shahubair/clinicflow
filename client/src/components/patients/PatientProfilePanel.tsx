import { useState } from 'react'
import { CalendarDays, Clock3, Pencil, Phone, RefreshCw, Stethoscope, X } from 'lucide-react'
import type { PatientProfile } from '../../types/patients'

interface PatientProfilePanelProps {
  patient: PatientProfile | null
  isLoading: boolean
  error: string
  canEdit: boolean
  onClose: () => void
  onRetry: () => void
  onEdit: () => void
}

const appointmentStatusStyles: Record<string, string> = {
  SCHEDULED: 'bg-slate-100 text-slate-600',
  CONFIRMED: 'bg-blue-50 text-blue-700',
  CHECKED_IN: 'bg-emerald-50 text-emerald-700',
  COMPLETED: 'bg-teal-50 text-teal-700',
  CANCELLED: 'bg-rose-50 text-rose-700',
  NO_SHOW: 'bg-amber-50 text-amber-800',
}

const queueStatusStyles: Record<string, string> = {
  WAITING: 'bg-blue-50 text-blue-700',
  IN_PROGRESS: 'bg-amber-50 text-amber-800',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-600',
  TRANSFERRED: 'bg-violet-50 text-violet-700',
}

const priorityLabels: Record<string, string> = {
  NORMAL: 'Normal',
  FOLLOW_UP: 'Follow-up',
  PRIORITY: 'Priority',
}

function displayDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

function displayDateTime(date: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date))
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

export function PatientProfilePanel({ patient, isLoading, error, canEdit, onClose, onRetry, onEdit }: PatientProfilePanelProps) {
  const [activeHistory, setActiveHistory] = useState<'appointments' | 'queue'>('appointments')

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <button type="button" aria-label="Close patient profile overlay" onClick={onClose} className="absolute inset-0 bg-slate-950/30" />
      <aside role="dialog" aria-modal="true" aria-labelledby="patient-profile-title" className="relative z-10 flex h-full w-full max-w-[620px] flex-col border-l border-slate-200 bg-[#f8fafc] shadow-2xl shadow-slate-950/15">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[12px] font-semibold text-blue-800">{patient ? initials(patient.fullName) : '…'}</span>
            <span className="min-w-0">
              <span id="patient-profile-title" className="block truncate text-[17px] font-semibold tracking-[-0.02em] text-slate-900">{patient?.fullName ?? 'Patient profile'}</span>
              {patient && <span className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500"><Phone size={12} aria-hidden="true" />{patient.phoneNumber}</span>}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {patient && canEdit && <button type="button" onClick={onEdit} aria-label="Edit patient" className="rounded-md p-1.5 text-brand-700 hover:bg-brand-50"><Pencil size={16} aria-hidden="true" /></button>}
            <button type="button" aria-label="Close patient profile" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} aria-hidden="true" /></button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {isLoading && <div className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-[12px] text-slate-500">Loading patient profile…</div>}
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-[12px] text-rose-800">
              <p>{error}</p>
              <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 font-semibold underline underline-offset-2"><RefreshCw size={12} aria-hidden="true" />Try again</button>
            </div>
          )}
          {patient && (
            <>
              <section className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3">
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-slate-400">Preferred doctor</p>
                  <p className="mt-1 truncate text-[11px] font-medium text-slate-800">{patient.preferredDoctor?.name ?? 'No preference'}</p>
                  {patient.preferredDoctor?.specialization && <p className="mt-0.5 truncate text-[10px] text-slate-500">{patient.preferredDoctor.specialization}</p>}
                </div>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-slate-400">Registered</p>
                  <p className="mt-1 text-[11px] font-medium text-slate-800">{displayDate(patient.createdAt)}</p>
                </div>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.07em] text-slate-400">Visit records</p>
                  <p className="mt-1 text-[11px] font-medium text-slate-800">{patient.appointments.length} appointments · {patient.queueEntries.length} queue entries</p>
                </div>
              </section>

              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div role="tablist" aria-label="Patient visit history" className="flex border-b border-slate-100">
                  <button type="button" role="tab" aria-selected={activeHistory === 'appointments'} onClick={() => setActiveHistory('appointments')} className={`flex flex-1 items-center justify-center gap-2 px-3 py-3 text-[11px] font-semibold ${activeHistory === 'appointments' ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500 hover:text-slate-800'}`}>
                    <CalendarDays size={14} aria-hidden="true" />Appointments ({patient.appointments.length})
                  </button>
                  <button type="button" role="tab" aria-selected={activeHistory === 'queue'} onClick={() => setActiveHistory('queue')} className={`flex flex-1 items-center justify-center gap-2 px-3 py-3 text-[11px] font-semibold ${activeHistory === 'queue' ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500 hover:text-slate-800'}`}>
                    <Clock3 size={14} aria-hidden="true" />Queue history ({patient.queueEntries.length})
                  </button>
                </div>
                {activeHistory === 'appointments' ? (
                  patient.appointments.length === 0 ? (
                    <p className="px-4 py-6 text-center text-[11px] text-slate-500">No appointment history recorded.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {patient.appointments.map((appointment) => (
                        <article key={appointment.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                          <span className="min-w-0">
                            <span className="block truncate text-[11px] font-semibold text-slate-800">{displayDateTime(appointment.scheduledAt)}</span>
                            <span className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500"><Stethoscope size={11} aria-hidden="true" />{appointment.doctor.name}</span>
                          </span>
                          <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${appointmentStatusStyles[appointment.status]}`}>{appointment.status.replace('_', ' ')}</span>
                        </article>
                      ))}
                    </div>
                  )
                ) : patient.queueEntries.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[11px] text-slate-500">No queue history recorded.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {patient.queueEntries.map((entry) => (
                      <article key={entry.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-50 px-2 py-1 text-[10px] font-bold tabular-nums text-slate-600 ring-1 ring-slate-200">Token {String(entry.tokenNumber).padStart(3, '0')}</span>
                            <span className="text-[10px] font-medium text-slate-700">{entry.doctorName}</span>
                          </span>
                          <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${queueStatusStyles[entry.status]}`}>{entry.status.replace('_', ' ')}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-slate-500">
                          <span>Queue date: {displayDate(entry.queueDate)}</span><span>Priority: {priorityLabels[entry.priority]}</span>
                        </div>
                        {entry.replacementEntry && <p className="mt-2 rounded-md bg-violet-50 px-2.5 py-1.5 text-[9px] font-medium text-violet-700">Transferred to token {String(entry.replacementEntry.tokenNumber).padStart(3, '0')} with {entry.replacementEntry.doctorName}.</p>}
                        {entry.transferredFrom && <p className="mt-2 rounded-md bg-blue-50 px-2.5 py-1.5 text-[9px] font-medium text-blue-700">Transferred from token {String(entry.transferredFrom.tokenNumber).padStart(3, '0')} with {entry.transferredFrom.doctorName}.</p>}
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
