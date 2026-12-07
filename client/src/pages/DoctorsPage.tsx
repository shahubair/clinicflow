import { useMemo, useState } from 'react'
import { CheckCircle2, CircleAlert, LoaderCircle, Mail, Plus, Search, Stethoscope, X } from 'lucide-react'
import { DoctorDetailsPanel } from '../components/doctors/DoctorDetailsPanel'
import { DoctorFormModal } from '../components/doctors/DoctorFormModal'
import { useDoctors } from '../context/DoctorsContext'
import type { DoctorAvailabilityItem } from '../types'

type FormState = { mode: 'create' } | { mode: 'edit'; doctorId: string } | null

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

export function DoctorsPage() {
  const { doctors, isLoading, error, refreshDoctors, createDoctor, updateDoctor, updateAvailability } = useDoctors()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [form, setForm] = useState<FormState>(null)
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  const filteredDoctors = useMemo(() => doctors
    .filter((doctor) => statusFilter === 'all' || (statusFilter === 'active' ? doctor.isActive : !doctor.isActive))
    .filter((doctor) => `${doctor.name} ${doctor.email} ${doctor.specialization ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((left, right) => left.name.localeCompare(right.name)), [doctors, statusFilter, query])
  const selectedDoctor = doctors.find((doctor) => doctor.id === selectedDoctorId) ?? null
  const editingDoctor = form?.mode === 'edit' ? doctors.find((doctor) => doctor.id === form.doctorId) : undefined

  async function toggleAvailability(doctor: DoctorAvailabilityItem) {
    setActionError('')
    await updateAvailability(doctor.id, !doctor.isActive)
    setNotice(`${doctor.name} is now ${doctor.isActive ? 'inactive' : 'active'}.`)
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.035em] text-slate-900 sm:text-[24px]">Doctors</h2>
          <p className="mt-1 text-[12px] text-slate-500">Manage doctor accounts and clinic availability.</p>
        </div>
        <button type="button" onClick={() => { setActionError(''); setForm({ mode: 'create' }) }} className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-md bg-brand-600 px-3.5 text-[11px] font-semibold text-white shadow-sm shadow-blue-900/10 transition-colors hover:bg-brand-700 sm:self-auto">
          <Plus size={15} aria-hidden="true" /> Add doctor
        </button>
      </div>

      <section aria-label="Doctor filters" className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm shadow-slate-900/[0.02] sm:grid-cols-[minmax(0,1fr)_190px]">
        <label className="relative">
          <span className="sr-only">Search doctors</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by doctor, email or specialization" className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-[12px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </label>
        <label>
          <span className="sr-only">Filter doctors by availability</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[12px] text-slate-700 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
            <option value="all">All doctors</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </section>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">
          <span className="inline-flex items-center gap-2"><CircleAlert size={16} aria-hidden="true" />{error}</span>
          <button type="button" onClick={() => void refreshDoctors()} className="font-semibold underline underline-offset-2">Try again</button>
        </div>
      )}
      {actionError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">{actionError}</p>}

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <p className="text-[12px] font-semibold text-slate-800">Doctor directory</p>
          <p className="text-[10px] text-slate-500"><strong className="font-semibold text-slate-700">{isLoading ? '—' : filteredDoctors.length}</strong> {filteredDoctors.length === 1 ? 'doctor' : 'doctors'}</p>
        </div>
        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-[12px] text-slate-500"><LoaderCircle size={16} className="animate-spin" aria-hidden="true" />Loading doctors…</div>
        ) : error ? (
          <div role="status" className="flex min-h-48 items-center justify-center px-6 text-center text-[12px] text-slate-500">Doctor directory is unavailable until the request succeeds.</div>
        ) : filteredDoctors.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
            <span className="flex size-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><Stethoscope size={20} aria-hidden="true" /></span>
            <p className="mt-3 text-[13px] font-semibold text-slate-800">{doctors.length === 0 ? 'No doctors yet' : 'No doctors found'}</p>
            <p className="mt-1 max-w-sm text-[11px] text-slate-500">{doctors.length === 0 ? 'Add your first doctor to make them available in clinic workflows.' : 'Try a different search or availability filter.'}</p>
            {doctors.length === 0 && <button type="button" onClick={() => setForm({ mode: 'create' })} className="mt-4 inline-flex h-9 items-center gap-2 rounded-md bg-brand-600 px-3 text-[11px] font-semibold text-white hover:bg-brand-700"><Plus size={14} aria-hidden="true" />Add doctor</button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                  <th className="px-5 py-3">Doctor</th>
                  <th className="px-4 py-3">Specialization</th>
                  <th className="px-4 py-3">Consultation</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDoctors.map((doctor) => (
                  <tr key={doctor.id} className="text-[11px] text-slate-700 transition-colors hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <button type="button" onClick={() => setSelectedDoctorId(doctor.id)} className="flex items-center gap-2.5 text-left">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-[9px] font-semibold text-blue-800">{initials(doctor.name)}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-800 hover:text-brand-700">{doctor.name}</span>
                          <span className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500"><Mail size={11} aria-hidden="true" />{doctor.email}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5">{doctor.specialization || <span className="text-slate-400">Not specified</span>}</td>
                    <td className="px-4 py-3.5">{doctor.consultationDurationMinutes} min</td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[9px] font-semibold ${doctor.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        <span className={`size-1.5 rounded-full ${doctor.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden="true" />{doctor.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button type="button" onClick={() => setForm({ mode: 'edit', doctorId: doctor.id })} className="rounded-md px-2.5 py-1.5 font-semibold text-brand-700 hover:bg-brand-50">Edit</button>
                      <button type="button" onClick={() => void toggleAvailability(doctor).catch((cause: unknown) => setActionError(cause instanceof Error ? cause.message : 'Unable to update availability.'))} className="rounded-md px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-100">{doctor.isActive ? 'Deactivate' : 'Activate'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {notice && (
        <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[80] flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-lg border border-emerald-200 bg-white px-3.5 py-3 text-[12px] font-medium text-slate-800 shadow-lg shadow-slate-900/10">
          <CheckCircle2 size={17} className="shrink-0 text-emerald-600" aria-hidden="true" /><span className="min-w-0 flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notification" className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100"><X size={14} aria-hidden="true" /></button>
        </div>
      )}

      {form && (
        <DoctorFormModal
          doctor={form.mode === 'edit' ? editingDoctor : undefined}
          onClose={() => setForm(null)}
          onSave={async (values) => {
            if (form.mode === 'edit') {
              await updateDoctor(form.doctorId, values)
              setNotice('Doctor details updated.')
            } else if ('password' in values) {
              await createDoctor(values)
              setNotice('Doctor account created.')
            }
          }}
        />
      )}
      {selectedDoctor && (
        <DoctorDetailsPanel
          doctor={selectedDoctor}
          onClose={() => setSelectedDoctorId(null)}
          onEdit={() => setForm({ mode: 'edit', doctorId: selectedDoctor.id })}
          onToggleAvailability={toggleAvailability}
        />
      )}
    </div>
  )
}
