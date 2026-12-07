import { useState, type FormEvent } from 'react'
import type { DoctorAvailabilityItem, QueueEntryRecord } from '../../types'
import { QueueModal, queueFieldClass } from './QueueModal'

export interface TransferValues {
  destinationDoctorId: string
}

interface TransferPatientModalProps {
  entry: QueueEntryRecord
  sourceDoctor: DoctorAvailabilityItem
  doctors: DoctorAvailabilityItem[]
  onClose: () => void
  onTransfer: (values: TransferValues) => Promise<void>
}

export function TransferPatientModal({ entry, sourceDoctor, doctors, onClose, onTransfer }: TransferPatientModalProps) {
  const destinationOptions = doctors.filter((doctor) => doctor.id !== sourceDoctor.id)
  const [destinationDoctorId, setDestinationDoctorId] = useState(destinationOptions[0]?.id ?? '')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!destinationDoctorId) {
      setError('Choose a destination doctor.')
      return
    }
    setIsSaving(true)
    try {
      await onTransfer({ destinationDoctorId })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to transfer this patient.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <QueueModal title="Transfer patient" description={`Transfer ${entry.patientName} · Token ${String(entry.tokenNumber).padStart(3, '0')}`} submitLabel={isSaving ? 'Transferring…' : 'Confirm transfer'} onClose={onClose} onSubmit={(event) => void handleSubmit(event)}>
      <label className="block">
        <span className="text-[11px] font-medium text-slate-700">Destination doctor</span>
        <select value={destinationDoctorId} onChange={(event) => setDestinationDoctorId(event.target.value)} className={queueFieldClass}>
          {destinationOptions.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name} · {doctor.specialization || 'General practice'}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="text-[10px] text-rose-600">{error}</p>}
    </QueueModal>
  )
}