import { useState, type FormEvent } from 'react'
import { Phone, UserRound } from 'lucide-react'
import type { DoctorAvailabilityItem, QueuePriority } from '../../types'
import { QueueModal, queueFieldClass } from './QueueModal'

export interface WalkInValues {
  patientName: string
  phoneNumber: string
  doctorId: string
  priority: QueuePriority
}

interface RegisterWalkInModalProps {
  doctors: DoctorAvailabilityItem[]
  defaultDoctorId: string
  initialValues?: Partial<WalkInValues>
  onClose: () => void
  onRegister: (values: WalkInValues) => Promise<void>
}

export function RegisterWalkInModal({ doctors, defaultDoctorId, initialValues, onClose, onRegister }: RegisterWalkInModalProps) {
  const [values, setValues] = useState<WalkInValues>({
    patientName: initialValues?.patientName ?? '',
    phoneNumber: initialValues?.phoneNumber ?? '',
    doctorId: initialValues?.doctorId ?? defaultDoctorId,
    priority: initialValues?.priority ?? 'NORMAL',
  })
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const digits = values.phoneNumber.replace(/\D/g, '')
    if (values.patientName.trim().length < 2) {
      setError('Enter the patient name.')
      return
    }
    if (digits.length < 8 || digits.length > 15) {
      setError('Enter a valid phone number.')
      return
    }
    if (!values.doctorId) {
      setError('Choose a preferred doctor.')
      return
    }
    setIsSaving(true)
    try {
      await onRegister({ ...values, patientName: values.patientName.trim(), phoneNumber: values.phoneNumber.trim() })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to register the walk-in.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <QueueModal title="Register walk-in" description="Add a patient directly to a doctor's queue." submitLabel={isSaving ? 'Adding…' : 'Add to queue'} onClose={onClose} onSubmit={(event) => void handleSubmit(event)}>
      <label className="block">
        <span className="text-[11px] font-medium text-slate-700">Patient name</span>
        <span className="relative block">
          <UserRound size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input autoFocus value={values.patientName} onChange={(event) => setValues((current) => ({ ...current, patientName: event.target.value }))} placeholder="Full name" aria-invalid={Boolean(error && values.patientName.trim().length < 2)} className={`${queueFieldClass} pl-9`} />
        </span>
      </label>
      <label className="block">
        <span className="text-[11px] font-medium text-slate-700">Phone number</span>
        <span className="relative block">
          <Phone size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="tel" value={values.phoneNumber} onChange={(event) => setValues((current) => ({ ...current, phoneNumber: event.target.value }))} placeholder="+91 98765 43210" aria-invalid={Boolean(error && values.phoneNumber.replace(/\D/g, '').length < 8)} className={`${queueFieldClass} pl-9`} />
        </span>
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label>
          <span className="text-[11px] font-medium text-slate-700">Queue doctor / preference</span>
          <select value={values.doctorId} onChange={(event) => setValues((current) => ({ ...current, doctorId: event.target.value }))} className={queueFieldClass}>
            <option value="">Choose a doctor</option>
            {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
          </select>
        </label>
        <label>
          <span className="text-[11px] font-medium text-slate-700">Priority</span>
          <select value={values.priority} onChange={(event) => setValues((current) => ({ ...current, priority: event.target.value as QueuePriority }))} className={queueFieldClass}>
            <option value="NORMAL">Normal</option>
            <option value="FOLLOW_UP">Follow-up</option>
            <option value="PRIORITY">Priority</option>
          </select>
        </label>
      </div>
      {error && <p role="alert" className="text-[10px] text-rose-600">{error}</p>}
    </QueueModal>
  )
}