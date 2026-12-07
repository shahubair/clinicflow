import { useState, type FormEvent } from 'react'
import type { QueueEntryRecord, QueuePriority } from '../../types'
import { QueueModal, queueFieldClass } from './QueueModal'

interface PriorityModalProps {
  entry: QueueEntryRecord
  onClose: () => void
  onSave: (priority: QueuePriority) => Promise<void>
}

export function PriorityModal({ entry, onClose, onSave }: PriorityModalProps) {
  const [priority, setPriority] = useState<QueuePriority>(entry.priority)
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSaving(true)
    setError('')
    try {
      await onSave(priority)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to change priority.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <QueueModal title="Change priority" description={`Update the queue priority for ${entry.patientName}.`} submitLabel={isSaving ? 'Saving…' : 'Save priority'} onClose={onClose} onSubmit={(event) => void handleSubmit(event)}>
      <label className="block">
        <span className="text-[11px] font-medium text-slate-700">Priority</span>
        <select value={priority} onChange={(event) => setPriority(event.target.value as QueuePriority)} className={queueFieldClass}>
          <option value="NORMAL">Normal</option>
          <option value="FOLLOW_UP">Follow-up</option>
          <option value="PRIORITY">Priority</option>
        </select>
      </label>
      {error && <p role="alert" className="text-[10px] text-rose-600">{error}</p>}
    </QueueModal>
  )
}