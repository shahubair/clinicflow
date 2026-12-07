import { useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, Clock3, Search, UserRound, X } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { getDateKeyInTimezone, localDateTimeToIso } from '../../utils/dateTime'
import type { DoctorAvailabilityItem } from '../../types'
import type { PatientListResponse, PatientSummary } from '../../types/patients'
import type { AppointmentCreateValues } from '../../types/appointments'

interface NewAppointmentModalProps {
  doctors: DoctorAvailabilityItem[]
  doctorsLoading: boolean
  doctorsError: string
  defaultDate: string
  timeZone: string
  onClose: () => void
  onSave: (values: AppointmentCreateValues) => Promise<void>
}

const fieldClass = 'mt-1.5 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[12px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

export function NewAppointmentModal({
  doctors,
  doctorsLoading,
  doctorsError,
  defaultDate,
  timeZone,
  onClose,
  onSave,
}: NewAppointmentModalProps) {
  const [patientSearch, setPatientSearch] = useState('')
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(null)
  const [patients, setPatients] = useState<PatientSummary[]>([])
  const [patientsLoading, setPatientsLoading] = useState(true)
  const [patientsError, setPatientsError] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [date, setDate] = useState(defaultDate || getDateKeyInTimezone(new Date(), timeZone))
  const [time, setTime] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => {
      setPatientsLoading(true)
      setPatientsError('')
      const params = new URLSearchParams({ page: '1', pageSize: '8' })
      if (patientSearch.trim()) params.set('search', patientSearch.trim())

      void apiRequest<PatientListResponse>(`/patients?${params.toString()}`, { signal: controller.signal })
        .then((result) => setPatients(result.patients))
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            setPatientsError(cause instanceof Error ? cause.message : 'Unable to search patients.')
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setPatientsLoading(false)
        })
    }, patientSearch ? 250 : 0)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [patientSearch])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldError('')
    setSubmitError('')

    if (!selectedPatient) {
      setFieldError('Choose a patient from your clinic directory.')
      return
    }
    if (!doctorId) {
      setFieldError('Choose an active doctor.')
      return
    }
    if (!date || !time) {
      setFieldError('Choose an appointment date and time.')
      return
    }

    let scheduledAt: string
    try {
      scheduledAt = localDateTimeToIso(date, time, timeZone)
    } catch (cause) {
      setFieldError(cause instanceof Error ? cause.message : 'Choose a valid appointment date and time.')
      return
    }

    setIsSaving(true)
    try {
      await onSave({
        patientId: selectedPatient.id,
        doctorId,
        scheduledAt,
        date,
      })
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : 'Unable to schedule the appointment.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-5">
      <button type="button" aria-label="Close new appointment dialog" onClick={onClose} className="absolute inset-0 bg-slate-950/35" />
      <section role="dialog" aria-modal="true" aria-labelledby="new-appointment-title" className="relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 sm:max-w-[560px] sm:rounded-lg">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 id="new-appointment-title" className="text-[16px] font-semibold text-slate-900">New appointment</h2>
            <p className="mt-1 text-[11px] text-slate-500">Schedule a registered patient. Check-in remains a separate action.</p>
          </div>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={(event) => void handleSubmit(event)} className="space-y-4 px-5 py-5 sm:px-6">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">Patient</span>
            <span className="relative block">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                autoFocus
                type="search"
                value={patientSearch}
                onChange={(event) => {
                  setPatientSearch(event.target.value)
                  setSelectedPatient(null)
                }}
                placeholder="Search registered patients by name or phone"
                className={`${fieldClass} pl-9`}
              />
            </span>
            {selectedPatient && (
              <span className="mt-2 flex items-center justify-between rounded-md border border-brand-100 bg-brand-50 px-3 py-2 text-[11px]">
                <span className="font-semibold text-brand-800">{selectedPatient.fullName} <span className="font-normal text-brand-700">· {selectedPatient.phoneNumber}</span></span>
                <button type="button" onClick={() => { setSelectedPatient(null); setPatientSearch('') }} className="ml-2 font-semibold text-brand-700 hover:text-brand-900">Change</button>
              </span>
            )}
            {!selectedPatient && (
              <span className="mt-2 block max-h-36 overflow-y-auto rounded-md border border-slate-200">
                {patientsLoading && <span className="block px-3 py-2 text-[11px] text-slate-500">Searching patients…</span>}
                {patientsError && <span role="alert" className="block px-3 py-2 text-[11px] text-rose-700">{patientsError}</span>}
                {!patientsLoading && !patientsError && patients.length === 0 && (
                  <span className="block px-3 py-2 text-[11px] text-slate-500">No registered patients found. Register the patient first.</span>
                )}
                {!patientsLoading && patients.map((patient) => (
                  <button
                    key={patient.id}
                    type="button"
                    onClick={() => { setSelectedPatient(patient); setPatientSearch(patient.fullName) }}
                    className="flex w-full items-center gap-2 border-b border-slate-100 px-3 py-2 text-left last:border-0 hover:bg-slate-50"
                  >
                    <UserRound size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-slate-800">{patient.fullName}</span>
                      <span className="block truncate text-[10px] text-slate-500">{patient.phoneNumber}</span>
                    </span>
                  </button>
                ))}
              </span>
            )}
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">Doctor</span>
            <select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} className={fieldClass}>
              <option value="">Choose an active doctor</option>
              {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
            </select>
            {doctorsLoading && <span className="mt-1 block text-[10px] text-slate-500">Loading doctors…</span>}
            {doctorsError && <span role="alert" className="mt-1 block text-[10px] text-rose-700">{doctorsError}</span>}
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label>
              <span className="text-[11px] font-medium text-slate-700">Appointment date</span>
              <span className="relative block">
                <CalendarDays size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className={`${fieldClass} pl-9`} />
              </span>
            </label>
            <label>
              <span className="text-[11px] font-medium text-slate-700">Appointment time</span>
              <span className="relative block">
                <Clock3 size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input type="time" value={time} onChange={(event) => setTime(event.target.value)} className={`${fieldClass} pl-9`} />
              </span>
            </label>
          </div>

          {fieldError && <p role="alert" className="text-[11px] text-rose-700">{fieldError}</p>}
          {submitError && <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">{submitError}</p>}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={isSaving} className="h-9 rounded-md border border-slate-200 px-4 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={isSaving || patientsLoading || doctorsLoading} className="inline-flex h-9 items-center justify-center rounded-md bg-brand-600 px-4 text-[11px] font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60">
              {isSaving ? 'Scheduling…' : 'Save appointment'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
