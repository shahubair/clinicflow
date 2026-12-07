import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { DoctorAvailabilityItem } from '../../types'
import type { NewDoctorValues, UpdateDoctorValues } from '../../context/DoctorsContext'

interface DoctorFormModalProps {
  doctor?: DoctorAvailabilityItem
  onClose: () => void
  onSave: (values: NewDoctorValues | UpdateDoctorValues) => Promise<void>
}

const fieldClass = 'mt-1.5 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[12px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

export function DoctorFormModal({ doctor, onClose, onSave }: DoctorFormModalProps) {
  const isEditing = Boolean(doctor)
  const [values, setValues] = useState({
    name: doctor?.name ?? '',
    email: doctor?.email ?? '',
    password: '',
    specialization: doctor?.specialization ?? '',
    consultationDurationMinutes: String(doctor?.consultationDurationMinutes ?? 15),
  })
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  function updateField(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSaving(true)
    try {
      const duration = Number(values.consultationDurationMinutes)
      if (isEditing) {
        await onSave({
          name: values.name.trim(),
          email: values.email.trim(),
          specialization: values.specialization.trim() || null,
          consultationDurationMinutes: duration,
        })
      } else {
        await onSave({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          specialization: values.specialization.trim(),
          consultationDurationMinutes: duration,
        })
      }
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save doctor details.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-5">
      <button type="button" aria-label="Close doctor form overlay" onClick={onClose} className="absolute inset-0 bg-slate-950/35" />
      <section role="dialog" aria-modal="true" aria-labelledby="doctor-form-title" className="relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 sm:max-w-[500px] sm:rounded-lg">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 id="doctor-form-title" className="text-[15px] font-semibold text-slate-900">{isEditing ? 'Edit doctor' : 'Add doctor'}</h2>
            <p className="mt-1 text-[11px] text-slate-500">{isEditing ? 'Update this doctor’s account and consultation details.' : 'Create a doctor account for your clinic.'}</p>
          </div>
          <button type="button" aria-label="Close doctor form" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5 sm:px-6">
          <label className="block text-[11px] font-medium text-slate-700">
            Doctor name
            <input required maxLength={120} autoComplete="name" value={values.name} onChange={(event) => updateField('name', event.target.value)} className={fieldClass} />
          </label>
          <label className="block text-[11px] font-medium text-slate-700">
            Email address
            <input required type="email" autoComplete="email" value={values.email} onChange={(event) => updateField('email', event.target.value)} className={fieldClass} />
          </label>
          {!isEditing && (
            <label className="block text-[11px] font-medium text-slate-700">
              Temporary password
              <input required minLength={8} maxLength={72} type="password" autoComplete="new-password" value={values.password} onChange={(event) => updateField('password', event.target.value)} className={fieldClass} />
              <span className="mt-1 block font-normal text-slate-500">At least 8 characters; share it with the doctor securely.</span>
            </label>
          )}
          <label className="block text-[11px] font-medium text-slate-700">
            Specialization <span className="font-normal text-slate-400">(optional)</span>
            <input maxLength={120} value={values.specialization} onChange={(event) => updateField('specialization', event.target.value)} placeholder="e.g. Family medicine" className={fieldClass} />
          </label>
          <label className="block text-[11px] font-medium text-slate-700">
            Consultation duration
            <span className="relative block">
              <input required type="number" min={5} max={240} step={1} value={values.consultationDurationMinutes} onChange={(event) => updateField('consultationDurationMinutes', event.target.value)} className={`${fieldClass} pr-16`} />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-normal text-slate-400">minutes</span>
            </span>
          </label>
          {error && <p role="alert" className="text-[11px] text-rose-600">{error}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="h-9 rounded-md border border-slate-200 px-4 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isSaving} className="h-9 rounded-md bg-brand-600 px-4 text-[11px] font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70">
              {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Create doctor'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
