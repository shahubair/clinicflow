import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, LoaderCircle, Plus, Search, UserRound, X } from 'lucide-react'
import { apiRequest } from '../api/client'
import { PatientProfilePanel } from '../components/patients/PatientProfilePanel'
import { PatientRegistrationModal } from '../components/patients/PatientRegistrationModal'
import { useAuth } from '../context/AuthContext'
import { useDoctors } from '../context/DoctorsContext'
import type { PatientListResponse, PatientProfile, PatientProfileResponse, PatientSummary, PatientValues } from '../types/patients'

const PAGE_SIZE = 20

function displayDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date))
}

export function PatientsPage() {
  const { user } = useAuth()
  const { doctors } = useDoctors()
  const canManagePatients = user?.role === 'CLINIC_STAFF'
  const [patients, setPatients] = useState<PatientSummary[]>([])
  const [search, setSearch] = useState('')
  const [preferredDoctorFilter, setPreferredDoctorFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [formPatient, setFormPatient] = useState<PatientSummary | null | undefined>(undefined)
  const [profilePatientId, setProfilePatientId] = useState<string | null>(null)
  const [profile, setProfile] = useState<PatientProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileRetry, setProfileRetry] = useState(0)
  const [toast, setToast] = useState('')
  const requestId = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const request = ++requestId.current
    const timeoutId = window.setTimeout(() => {
      setIsLoading(true)
      setError('')
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
      })
      if (search.trim()) params.set('search', search.trim())
      if (preferredDoctorFilter !== 'all') {
        params.set('preferredDoctorId', preferredDoctorFilter)
      }

      void apiRequest<PatientListResponse>(`/patients?${params.toString()}`, { signal: controller.signal })
        .then((result) => {
          if (request !== requestId.current) return
          setPatients(result.patients)
          setTotal(result.pagination.total)
          setTotalPages(result.pagination.totalPages)
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted || request !== requestId.current) return
          setError(cause instanceof Error ? cause.message : 'Unable to load patients.')
        })
        .finally(() => {
          if (request === requestId.current) setIsLoading(false)
        })
    }, search ? 250 : 0)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [page, search, preferredDoctorFilter, refreshKey])

  useEffect(() => {
    if (!profilePatientId) return
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => {
      setProfileLoading(true)
      setProfileError('')
      void apiRequest<PatientProfileResponse>(`/patients/${encodeURIComponent(profilePatientId)}`, { signal: controller.signal })
        .then((result) => setProfile(result.patient))
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            setProfileError(cause instanceof Error ? cause.message : 'Unable to load patient profile.')
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setProfileLoading(false)
        })
    }, 0)
    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [profilePatientId, profileRetry])

  useEffect(() => {
    if (!toast) return
    const timeoutId = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timeoutId)
  }, [toast])

  const reload = useCallback(() => setRefreshKey((current) => current + 1), [])

  async function savePatient(values: PatientValues) {
    if (formPatient) {
      await apiRequest<{ patient: PatientSummary }>(`/patients/${encodeURIComponent(formPatient.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(values),
      })
      setToast(`${values.fullName} updated successfully.`)
    } else {
      await apiRequest<{ patient: PatientSummary }>('/patients', {
        method: 'POST',
        body: JSON.stringify(values),
      })
      setToast(`${values.fullName} registered successfully.`)
    }
    setPage(1)
    reload()
    if (profilePatientId) {
      setProfilePatientId(null)
      setProfile(null)
    }
  }

  function openProfile(patientId: string) {
    setProfile(null)
    setProfileError('')
    setProfileLoading(true)
    setProfilePatientId(patientId)
  }

  function editProfile() {
    if (!profile) return
    setFormPatient({
      id: profile.id,
      fullName: profile.fullName,
      phoneNumber: profile.phoneNumber,
      preferredDoctorId: profile.preferredDoctorId,
      preferredDoctor: profile.preferredDoctor,
      createdAt: profile.createdAt,
      appointmentCount: profile.appointments.length,
      queueEntryCount: profile.queueEntries.length,
    })
  }

  const filterDoctors = doctors

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.035em] text-slate-900 sm:text-[24px]">Patients</h2>
          <p className="mt-1 text-[12px] text-slate-500">Manage your clinic&apos;s registered patients.</p>
        </div>
        {canManagePatients && <button type="button" onClick={() => setFormPatient(null)} className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-md bg-brand-600 px-3.5 text-[11px] font-semibold text-white shadow-sm shadow-blue-900/10 transition-colors hover:bg-brand-700 sm:self-auto"><Plus size={15} aria-hidden="true" />Register patient</button>}
      </div>

      <section aria-label="Patient filters" className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm shadow-slate-900/[0.02] sm:grid-cols-[minmax(0,1fr)_minmax(210px,0.5fr)]">
        <label className="relative">
          <span className="sr-only">Search patients by name or phone number</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Search by patient name or phone" className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-[12px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </label>
        <label>
          <span className="sr-only">Filter by preferred doctor</span>
          <select value={preferredDoctorFilter} onChange={(event) => { setPreferredDoctorFilter(event.target.value); setPage(1) }} className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[12px] text-slate-700 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100">
            <option value="all">All preferred doctors</option>
            <option value="none">No preference</option>
            {filterDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
          </select>
        </label>
      </section>

      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800"><span className="inline-flex items-center gap-2"><CircleAlert size={15} aria-hidden="true" />{error}</span><button type="button" onClick={reload} className="font-semibold underline underline-offset-2">Try again</button></div>}

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <p className="text-[12px] font-semibold text-slate-800">Patient directory</p>
          <p className="text-[10px] text-slate-500"><strong className="font-semibold text-slate-700">{isLoading ? '—' : total}</strong> patients</p>
        </div>
        {isLoading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-[12px] text-slate-500"><LoaderCircle size={16} className="animate-spin" aria-hidden="true" />Loading patients…</div>
        ) : error ? (
          <div role="status" className="flex min-h-48 items-center justify-center px-6 text-center text-[12px] text-slate-500">Patient directory is unavailable until the request succeeds.</div>
        ) : patients.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
            <span className="flex size-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><UserRound size={18} aria-hidden="true" /></span>
            <p className="mt-3 text-[13px] font-semibold text-slate-800">{total === 0 && !search && preferredDoctorFilter === 'all' ? 'No patients yet' : 'No patients found'}</p>
            <p className="mt-1 text-[11px] text-slate-500">{total === 0 && !search && preferredDoctorFilter === 'all' ? 'Register your first patient to begin.' : 'Try another search or preferred doctor filter.'}</p>
            {canManagePatients && total === 0 && !search && preferredDoctorFilter === 'all' && <button type="button" onClick={() => setFormPatient(null)} className="mt-4 inline-flex h-9 items-center gap-2 rounded-md bg-brand-600 px-3 text-[11px] font-semibold text-white hover:bg-brand-700"><Plus size={14} aria-hidden="true" />Register patient</button>}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[790px] text-left">
                <thead><tr className="border-b border-slate-100 bg-slate-50/80 text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500"><th className="px-5 py-3">Patient</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Preferred doctor</th><th className="px-4 py-3">Registered</th><th className="px-5 py-3 text-right">Visit records</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {patients.map((patient) => (
                    <tr key={patient.id} className="text-[11px] text-slate-700 transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3.5"><button type="button" onClick={() => openProfile(patient.id)} className="text-left font-semibold text-slate-800 hover:text-brand-700">{patient.fullName}</button></td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{patient.phoneNumber}</td>
                      <td className="px-4 py-3.5">{patient.preferredDoctor?.name ?? <span className="text-slate-400">No preference</span>}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">{displayDate(patient.createdAt)}</td>
                      <td className="px-5 py-3.5 text-right font-medium tabular-nums">{patient.appointmentCount} appointments · {patient.queueEntryCount} queue</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 lg:hidden">
              {patients.map((patient) => (
                <button key={patient.id} type="button" onClick={() => openProfile(patient.id)} className="block w-full px-4 py-4 text-left hover:bg-slate-50/70 sm:px-5">
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0"><span className="block truncate text-[12px] font-semibold text-slate-800">{patient.fullName}</span><span className="mt-0.5 block text-[10px] text-slate-500">{patient.phoneNumber}</span></span>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[9px] font-semibold text-slate-600">{patient.appointmentCount + patient.queueEntryCount} records</span>
                  </span>
                  <span className="mt-3 grid grid-cols-2 gap-3 text-[10px]"><span><span className="block text-slate-400">Preferred doctor</span><span className="mt-0.5 block truncate text-slate-700">{patient.preferredDoctor?.name ?? 'No preference'}</span></span><span><span className="block text-slate-400">Registered</span><span className="mt-0.5 block text-slate-700">{displayDate(patient.createdAt)}</span></span></span>
                </button>
              ))}
            </div>
          </>
        )}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 sm:px-5">
            <p className="text-[10px] text-slate-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={13} aria-hidden="true" />Previous</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight size={13} aria-hidden="true" /></button>
            </div>
          </div>
        )}
      </section>

      {formPatient !== undefined && <PatientRegistrationModal doctors={doctors} patient={formPatient ?? undefined} onClose={() => setFormPatient(undefined)} onSave={savePatient} />}
      {profilePatientId && <PatientProfilePanel patient={profile} isLoading={profileLoading} error={profileError} canEdit={Boolean(canManagePatients)} onClose={() => { setProfilePatientId(null); setProfile(null) }} onRetry={() => setProfileRetry((current) => current + 1)} onEdit={editProfile} />}
      {toast && <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[80] flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-lg border border-emerald-200 bg-white px-3.5 py-3 text-[12px] font-medium text-slate-800 shadow-lg shadow-slate-900/10"><CheckCircle2 size={17} className="shrink-0 text-emerald-600" aria-hidden="true" /><span className="min-w-0 flex-1">{toast}</span><button type="button" onClick={() => setToast('')} aria-label="Dismiss notification" className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={14} aria-hidden="true" /></button></div>}
    </div>
  )
}
