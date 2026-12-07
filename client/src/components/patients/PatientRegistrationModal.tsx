import { useState, type FormEvent } from 'react'
import { Phone, UserRound, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import type { DoctorAvailabilityItem } from '../../types'
import type { PatientSummary, PatientValues } from '../../types/patients'

interface PatientRegistrationModalProps {
  doctors: DoctorAvailabilityItem[]
  patient?: PatientSummary
  onClose: () => void
  onSave: (values: PatientValues) => Promise<void>
}

const fieldClass = 'mt-1.5 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[12px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

export function PatientRegistrationModal({ doctors, patient, onClose, onSave }: PatientRegistrationModalProps) {
  const { user } = useAuth()
  const [values, setValues] = useState<PatientValues>({
    fullName: patient?.fullName ?? '',
    phoneNumber: patient?.phoneNumber ?? '',
    preferredDoctorId: patient?.preferredDoctorId ?? null,
  })
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  function updateField<Key extends keyof PatientValues>(key: Key, value: PatientValues[Key]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const digits = values.phoneNumber.replace(/\D/g, '')
    if (values.fullName.trim().length < 2) {
      setError('Enter the patient name.')
      return
    }
    if (digits.length < 8 || digits.length > 15) {
      setError('Enter a valid phone number.')
      return
    }

    setError('')
    setIsSaving(true)
    try {
      await onSave({
        ...values,
        fullName: values.fullName.trim(),
        phoneNumber: values.phoneNumber.trim(),
      })
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save patient details.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-5">
      <button type="button" aria-label="Close patient form overlay" onClick={onClose} className="absolute inset-0 bg-slate-950/35" />
      <section role="dialog" aria-modal="true" aria-labelledby="register-patient-title" className="relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 sm:max-w-[480px] sm:rounded-lg">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 id="register-patient-title" className="text-[15px] font-semibold text-slate-900">{patient ? 'Edit patient' : 'Register patient'}</h2>
            <p className="mt-1 text-[11px] text-slate-500">{patient ? 'Update this patient’s registration details.' : `Add a patient to ${user?.clinic.name}.`}</p>
          </div>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <form noValidate onSubmit={handleSubmit} className="space-y-4 px-5 py-5 sm:px-6">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">Full name</span>
            <span className="relative block">
              <UserRound size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input autoFocus required maxLength={120} value={values.fullName} onChange={(event) => updateField('fullName', event.target.value)} placeholder="Patient full name" className={`${fieldClass} pl-9`} />
            </span>
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">Phone number</span>
            <span className="relative block">
              <Phone size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input required type="tel" value={values.phoneNumber} onChange={(event) => updateField('phoneNumber', event.target.value)} placeholder="+91 98765 43210" className={`${fieldClass} pl-9`} />
            </span>
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-slate-700">Preferred doctor <span className="font-normal text-slate-400">(optional)</span></span>
            <select value={values.preferredDoctorId ?? ''} onChange={(event) => updateField('preferredDoctorId', event.target.value || null)} className={fieldClass}>
              <option value="">No preference</option>
              {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}{doctor.isActive ? '' : ' · Inactive'}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-[10px] text-rose-600">{error}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="h-9 rounded-md border border-slate-200 px-4 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isSaving} className="inline-flex h-9 items-center justify-center rounded-md bg-brand-600 px-4 text-[11px] font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70">
              {isSaving ? 'Saving…' : patient ? 'Save changes' : 'Register patient'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
