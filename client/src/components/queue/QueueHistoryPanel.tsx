import { ArrowRightLeft, Clock3, RefreshCw, X } from 'lucide-react'
import type { QueueHistoryResponse } from '../../types/queue'

interface QueueHistoryPanelProps {
  history: QueueHistoryResponse['entry'] | null
  isLoading: boolean
  error: string
  onClose: () => void
  onRetry: () => void
}

function displayDateTime(value: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}

function eventLabel(event: QueueHistoryResponse['entry']['events'][number]): string {
  if (event.eventType === 'CREATED') return 'Queue entry created'
  if (event.eventType === 'TRANSFERRED') return 'Patient transferred'
  if (event.eventType === 'PRIORITY_CHANGED') {
    return `Priority changed from ${event.fromPriority ?? '—'} to ${event.toPriority ?? '—'}`
  }
  return `Status changed from ${event.fromStatus ?? '—'} to ${event.toStatus ?? '—'}`
}

export function QueueHistoryPanel({ history, isLoading, error, onClose, onRetry }: QueueHistoryPanelProps) {
  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <button type="button" aria-label="Close queue history overlay" onClick={onClose} className="absolute inset-0 bg-slate-950/30" />
      <aside role="dialog" aria-modal="true" aria-labelledby="queue-history-title" className="relative z-10 flex h-full w-full max-w-[560px] flex-col border-l border-slate-200 bg-[#f8fafc] shadow-2xl shadow-slate-950/15">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-5 sm:px-7">
          <div className="min-w-0">
            <h2 id="queue-history-title" className="truncate text-[17px] font-semibold text-slate-900">{history?.patient.fullName ?? 'Queue history'}</h2>
            {history && <p className="mt-1 text-[11px] text-slate-500">Token {String(history.tokenNumber).padStart(3, '0')} · {history.doctor.user.name}</p>}
          </div>
          <button type="button" aria-label="Close queue history" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {isLoading && <div role="status" className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-[12px] text-slate-500">Loading queue history…</div>}
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-[12px] text-rose-800">
              <p>{error}</p>
              <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 font-semibold underline underline-offset-2"><RefreshCw size={12} aria-hidden="true" />Try again</button>
            </div>
          )}
          {history && (
            <>
              <section className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Transfer lineage</h3>
                <div className="mt-3 space-y-2 text-[11px] text-slate-700">
                  {history.transferredFrom && <p>Transferred from token {String(history.transferredFrom.tokenNumber).padStart(3, '0')} · {history.transferredFrom.doctor.user.name}</p>}
                  {!history.transferredFrom && <p>This is the first queue entry in this lineage.</p>}
                  {history.replacementEntry && <p>Replaced by token {String(history.replacementEntry.tokenNumber).padStart(3, '0')} · {history.replacementEntry.doctor.user.name}</p>}
                  {history.appointmentId && <p>Appointment-linked queue entry</p>}
                  {!history.replacementEntry && history.status !== 'TRANSFERRED' && <p>No replacement transfer recorded.</p>}
                </div>
              </section>
              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-4 py-3">
                  <h3 className="text-[12px] font-semibold text-slate-800">Audit history</h3>
                  <p className="mt-0.5 text-[10px] text-slate-500">Chronological events for this entry and linked transfer.</p>
                </div>
                {history.events.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[11px] text-slate-500">No audit events recorded.</p>
                ) : (
                  <ol className="divide-y divide-slate-100">
                    {history.events.map((event) => (
                      <li key={event.id} className="flex gap-3 px-4 py-3">
                        {event.eventType === 'TRANSFERRED'
                          ? <ArrowRightLeft size={14} className="mt-0.5 shrink-0 text-violet-600" aria-hidden="true" />
                          : <Clock3 size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />}
                        <span className="min-w-0">
                          <span className="block text-[11px] font-semibold text-slate-800">{eventLabel(event)}</span>
                          {event.replacementEntry && <span className="mt-0.5 block text-[10px] text-violet-700">Replacement token {String(event.replacementEntry.tokenNumber).padStart(3, '0')} · {event.replacementEntry.doctor.user.name}</span>}
                          <span className="mt-1 block text-[10px] text-slate-400">{displayDateTime(event.occurredAt)} · Token {String(event.queueEntry.tokenNumber).padStart(3, '0')} · {event.queueEntry.doctor.user.name}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
