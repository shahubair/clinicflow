import { ArrowRight, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { DashboardQueueEntry } from '../../types/dashboard'

interface WaitingQueueProps {
  queue: DashboardQueueEntry[]
  waitingCount: number
  isLoading: boolean
  error: string
}

const statusLabels = {
  WAITING: 'Waiting',
  IN_PROGRESS: 'In consultation',
}

const priorityLabels = {
  NORMAL: null,
  FOLLOW_UP: 'Follow-up',
  PRIORITY: 'Priority',
}

export function WaitingQueue({ queue, waitingCount, isLoading, error }: WaitingQueueProps) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold text-slate-900">Waiting queue</h2>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">{waitingCount} waiting</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">Live clinic queue by doctor</p>
        </div>
        <Link to="/queue" aria-label="Open queue management" className="flex size-8 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800">
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      <div className="divide-y divide-slate-100 px-4 sm:px-5">
        {isLoading && <p role="status" className="py-8 text-center text-[11px] text-slate-500">Loading today&apos;s queue…</p>}
        {!isLoading && error && <p role="alert" className="py-8 text-center text-[11px] text-rose-700">{error}</p>}
        {!isLoading && !error && queue.length === 0 && <p className="py-8 text-center text-[11px] text-slate-500">No patients are currently in the queue.</p>}
        {!isLoading && !error && queue.map((item) => (
          <article key={item.id} className="flex min-w-0 items-center gap-3 py-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-slate-50 text-[11px] font-bold tabular-nums text-slate-600 ring-1 ring-slate-200">
              {String(item.tokenNumber).padStart(3, '0')}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-[12px] font-semibold text-slate-800">{item.patient.fullName}</span>
                {priorityLabels[item.priority] && (
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] font-semibold ${item.priority === 'PRIORITY' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                    {priorityLabels[item.priority]}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-slate-500">{item.doctor.user.name}</span>
              <span className="mt-1 block text-[9px] text-slate-400">{statusLabels[item.status]}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[10px] tabular-nums text-slate-500">
              <Clock3 size={12} aria-hidden="true" /> {item.waitingMinutes}m
            </span>
          </article>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 sm:px-5">
        <span className="text-[10px] text-slate-500">Active queue records shown: <strong className="font-semibold text-slate-700">{queue.length}</strong></span>
        <Link to="/queue" className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">Manage queue</Link>
      </div>
    </section>
  )
}