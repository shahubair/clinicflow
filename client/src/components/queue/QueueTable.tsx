import { useState } from 'react'
import {
  ArrowRightLeft,
  Ban,
  Check,
  MoreHorizontal,
  Play,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import type { QueueEntryRecord, QueueEntryStatus, QueuePriority } from '../../types'

interface QueueTableProps {
  entries: QueueEntryRecord[]
  canChangePriority: boolean
  canTransfer: boolean
  onStartConsultation: (entry: QueueEntryRecord) => void
  onCompleteConsultation: (entry: QueueEntryRecord) => void
  onChangePriority: (entry: QueueEntryRecord) => void
  onTransfer: (entry: QueueEntryRecord) => void
  onCancel: (entry: QueueEntryRecord) => void
  onHistory: (entry: QueueEntryRecord) => void
}

type QueueActionHandlers = Pick<
  QueueTableProps,
  'onStartConsultation' | 'onCompleteConsultation' | 'onChangePriority' | 'onTransfer' | 'onCancel' | 'onHistory' | 'canChangePriority' | 'canTransfer'
>

const statusStyles: Record<QueueEntryStatus, string> = {
  WAITING: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 ring-1 ring-amber-100',
  COMPLETED: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  CANCELLED: 'bg-slate-100 text-slate-500',
  TRANSFERRED: 'bg-violet-50 text-violet-700 ring-1 ring-violet-100',
}

const priorityStyles: Record<QueuePriority, string> = {
  NORMAL: 'bg-slate-100 text-slate-600',
  FOLLOW_UP: 'bg-blue-50 text-blue-700',
  PRIORITY: 'bg-rose-50 text-rose-700',
}

function StatusBadge({ status }: { status: QueueEntryStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-semibold tracking-[0.03em] ${statusStyles[status]}`}>{status}</span>
}

function PriorityBadge({ priority }: { priority: QueuePriority }) {
  const label = priority === 'FOLLOW_UP' ? 'FOLLOW_UP' : priority
  return <span className={`inline-flex rounded-full px-2 py-1 text-[9px] font-semibold tracking-[0.02em] ${priorityStyles[priority]}`}>{label}</span>
}

function QueueActions({ entry, handlers }: { entry: QueueEntryRecord; handlers: QueueActionHandlers }) {
  const [isOpen, setIsOpen] = useState(false)

  if (entry.status === 'IN_PROGRESS') {
    return (
      <span className="inline-flex items-center gap-1.5">
        <button type="button" onClick={() => handlers.onCompleteConsultation(entry)} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 text-[10px] font-semibold text-white hover:bg-emerald-700">
          <Check size={13} aria-hidden="true" /> Complete
        </button>
        <button type="button" onClick={() => handlers.onCancel(entry)} className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 px-2 text-[10px] font-semibold text-rose-700 hover:bg-rose-50">
          <Ban size={12} aria-hidden="true" /> Cancel
        </button>
      </span>
    )
  }

  if (entry.status !== 'WAITING') return <span className="text-[10px] text-slate-300">—</span>

  const actions = [
    { label: 'Start Consultation', icon: Play, action: () => handlers.onStartConsultation(entry) },
    ...(handlers.canChangePriority ? [{ label: 'Change Priority', icon: SlidersHorizontal, action: () => handlers.onChangePriority(entry) }] : []),
    ...(handlers.canTransfer ? [{ label: 'Transfer Patient', icon: ArrowRightLeft, action: () => handlers.onTransfer(entry) }] : []),
    { label: 'Cancel Entry', icon: Ban, action: () => handlers.onCancel(entry) },
  ]

  return (
    <div className="relative inline-flex justify-end">
      <button
        type="button"
        aria-label={`Actions for token ${String(entry.tokenNumber).padStart(3, '0')}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex size-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800"
      >
        <MoreHorizontal size={17} aria-hidden="true" />
      </button>
      {isOpen && (
        <div role="menu" className="absolute right-0 top-9 z-30 w-48 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
          {actions.map(({ label, icon: Icon, action }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false)
                action()
              }}
              className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[11px] font-medium ${label === 'Cancel Entry' ? 'text-rose-700 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-50'}`}
            >
              <Icon size={14} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function WaitingTime({ entry }: {
  entry: QueueEntryRecord
}) {
  if (entry.status !== 'WAITING') {
    return <span className="text-[11px] tabular-nums text-slate-600">{entry.status === 'IN_PROGRESS' ? 'In consultation' : '—'}</span>
  }

  return (
    <span className="block whitespace-nowrap">
      <span className="block text-[11px] font-medium tabular-nums text-slate-700">~{entry.waitingEstimateMinutes ?? 0} min</span>
      <span className="mt-0.5 block text-[9px] text-slate-400">{entry.patientsAhead ?? 0} ahead · approximate</span>
    </span>
  )
}

function QueueRow({ entry, handlers }: {
  entry: QueueEntryRecord
  handlers: QueueActionHandlers
}) {
  const token = String(entry.tokenNumber).padStart(3, '0')

  return (
    <tr className="border-b border-slate-100 text-[11px] text-slate-700 last:border-0 hover:bg-slate-50/60">
      <td className="px-4 py-3.5 font-semibold tabular-nums text-slate-600">{token}</td>
      <td className="px-4 py-3.5">
        <span className="block font-semibold text-slate-800">{entry.patientName}</span>
        <span className="mt-0.5 block text-[9px] text-slate-500">{entry.phoneNumber}</span>
      </td>
      <td className="px-4 py-3.5">{entry.appointmentType}</td>
      <td className="px-4 py-3.5"><PriorityBadge priority={entry.priority} /></td>
      <td className="px-4 py-3.5"><WaitingTime entry={entry} /></td>
      <td className="px-4 py-3.5"><StatusBadge status={entry.status} /></td>
      <td className="px-4 py-3.5 text-right">
        <div className="inline-flex items-center gap-2">
          <button type="button" onClick={() => handlers.onHistory(entry)} className="text-[10px] font-semibold text-brand-700 hover:text-brand-900">History</button>
          <QueueActions entry={entry} handlers={handlers} />
        </div>
      </td>
    </tr>
  )
}

export function QueueTable({ entries, canChangePriority, canTransfer, ...handlers }: QueueTableProps) {
  const sortedEntries = [...entries].sort((left, right) => left.tokenNumber - right.tokenNumber)
  const actionHandlers: QueueActionHandlers = { ...handlers, canChangePriority, canTransfer }

  if (sortedEntries.length === 0) {
    return (
      <div className="flex min-h-48 flex-col items-center justify-center px-6 text-center">
        <span className="flex size-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><UserRound size={18} aria-hidden="true" /></span>
        <p className="mt-3 text-[12px] font-semibold text-slate-800">Queue is clear</p>
        <p className="mt-1 text-[10px] text-slate-500">New arrivals will appear here.</p>
      </div>
    )
  }

  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[980px] text-left">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80 text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500">
              <th className="px-4 py-3">Token</th>
              <th className="px-4 py-3">Patient</th>
              <th className="px-4 py-3">Appointment type</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Waiting time</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedEntries.map((entry) => (
              <QueueRow key={entry.id} entry={entry} handlers={actionHandlers} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 lg:hidden">
        {sortedEntries.map((entry) => (
          <article key={entry.id} className="space-y-3 px-4 py-4 sm:px-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-slate-50 text-[11px] font-bold tabular-nums text-slate-600 ring-1 ring-slate-200">{String(entry.tokenNumber).padStart(3, '0')}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-semibold text-slate-800">{entry.patientName}</span>
                  <span className="mt-0.5 block text-[10px] text-slate-500">{entry.phoneNumber}</span>
                </span>
              </div>
              <StatusBadge status={entry.status} />
            </div>
            <div className="grid grid-cols-2 gap-3 text-[10px]">
              <div><p className="text-slate-400">Appointment type</p><p className="mt-0.5 text-slate-700">{entry.appointmentType}</p></div>
              <div><p className="text-slate-400">Priority</p><div className="mt-0.5"><PriorityBadge priority={entry.priority} /></div></div>
              <div><p className="text-slate-400">Estimated wait</p><div className="mt-0.5"><WaitingTime entry={entry} /></div></div>
              <div className="flex items-end justify-end gap-3"><button type="button" onClick={() => actionHandlers.onHistory(entry)} className="text-[10px] font-semibold text-brand-700">History</button><QueueActions entry={entry} handlers={actionHandlers} /></div>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}