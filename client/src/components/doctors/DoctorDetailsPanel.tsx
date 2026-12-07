import { useState } from 'react'
import { CheckCircle2, Clock3, Mail, Pencil, Stethoscope, UserRound, X } from 'lucide-react'
import type { DoctorAvailabilityItem } from '../../types'

interface DoctorDetailsPanelProps {
  doctor: DoctorAvailabilityItem
  onClose: () => void
  onEdit: () => void
  onToggleAvailability: (doctor: DoctorAvailabilityItem) => Promise<void>
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

export function DoctorDetailsPanel({ doctor, onClose, onEdit, onToggleAvailability }: DoctorDetailsPanelProps) {
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  async function toggleAvailability() {
    setError('')
    setIsSaving(true)
    try {
      await onToggleAvailability(doctor)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update availability.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <button type="button" aria-label="Close doctor details overlay" onClick={onClose} className="absolute inset-0 bg-slate-950/30" />
      <aside role="dialog" aria-modal="true" aria-labelledby="doctor-details-title" className="relative z-10 flex h-full w-full max-w-[500px] flex-col border-l border-slate-200 bg-[#f8fafc] shadow-2xl shadow-slate-950/15">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[12px] font-semibold text-blue-800">{initials(doctor.name)}</span>
            <span className="min-w-0">
              <span id="doctor-details-title" className="block truncate text-[17px] font-semibold tracking-[-0.02em] text-slate-900">{doctor.name}</span>
              <span className="mt-1 block text-[11px] text-slate-500">{doctor.isActive ? 'Active doctor' : 'Inactive doctor'}</span>
            </span>
          </div>
          <button type="button" aria-label="Close doctor details" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-[12px] font-semibold text-slate-900">Account details</h3>
            <dl className="mt-4 space-y-4">
              <div className="flex items-start gap-3">
                <Mail size={15} className="mt-0.5 text-slate-400" aria-hidden="true" />
                <div><dt className="text-[10px] text-slate-400">Email address</dt><dd className="mt-0.5 break-all text-[12px] font-medium text-slate-800">{doctor.email}</dd></div>
              </div>
              <div className="flex items-start gap-3">
                <Stethoscope size={15} className="mt-0.5 text-slate-400" aria-hidden="true" />
                <div><dt className="text-[10px] text-slate-400">Specialization</dt><dd className="mt-0.5 text-[12px] font-medium text-slate-800">{doctor.specialization || 'Not specified'}</dd></div>
              </div>
              <div className="flex items-start gap-3">
                <Clock3 size={15} className="mt-0.5 text-slate-400" aria-hidden="true" />
                <div><dt className="text-[10px] text-slate-400">Consultation duration</dt><dd className="mt-0.5 text-[12px] font-medium text-slate-800">{doctor.consultationDurationMinutes} minutes</dd></div>
              </div>
              <div className="flex items-start gap-3">
                <UserRound size={15} className="mt-0.5 text-slate-400" aria-hidden="true" />
                <div><dt className="text-[10px] text-slate-400">Account status</dt><dd className="mt-0.5 text-[12px] font-medium text-slate-800">{doctor.isActive ? 'Available for scheduling' : 'Unavailable for scheduling'}</dd></div>
              </div>
            </dl>
          </section>
          {error && <p role="alert" className="text-[11px] text-rose-600">{error}</p>}
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-white px-4 py-4 sm:px-6">
          <button type="button" disabled={isSaving} onClick={() => void toggleAvailability()} className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[11px] font-semibold disabled:opacity-60 ${doctor.isActive ? 'border-amber-200 text-amber-800 hover:bg-amber-50' : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'}`}>
            <CheckCircle2 size={14} aria-hidden="true" />
            {isSaving ? 'Updating…' : doctor.isActive ? 'Deactivate' : 'Activate'}
          </button>
          <button type="button" onClick={onEdit} className="inline-flex h-9 items-center gap-2 rounded-md bg-brand-600 px-3 text-[11px] font-semibold text-white hover:bg-brand-700">
            <Pencil size={14} aria-hidden="true" /> Edit doctor
          </button>
        </div>
      </aside>
    </div>
  )
}
