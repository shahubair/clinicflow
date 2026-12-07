import { ArrowRightLeft, CircleDot, SlidersHorizontal, UserRoundPlus } from 'lucide-react'
import type { QueueActivityEvent } from '../../types'

interface QueueActivityFeedProps {
  events: QueueActivityEvent[]
}

const eventStyles = {
  TRANSFERRED: { icon: ArrowRightLeft, color: 'bg-violet-50 text-violet-700', label: 'Transfer' },
  CREATED: { icon: UserRoundPlus, color: 'bg-teal-50 text-teal-700', label: 'Queue entry created' },
  PRIORITY_CHANGED: { icon: SlidersHorizontal, color: 'bg-blue-50 text-blue-700', label: 'Priority updated' },
  STATUS_CHANGED: { icon: CircleDot, color: 'bg-amber-50 text-amber-700', label: 'Queue status changed' },
}

export function QueueActivityFeed({ events }: QueueActivityFeedProps) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-[13px] font-semibold text-slate-900">Recent queue activity</h2>
          <p className="mt-0.5 text-[10px] text-slate-500">Staff actions and patient movement</p>
        </div>
        <span className="text-[10px] text-slate-400">Latest {Math.min(events.length, 5)}</span>
      </div>
      {events.length === 0 ? (
        <p className="px-5 py-5 text-[11px] text-slate-500">No recent queue activity.</p>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-slate-100 px-4 sm:grid-cols-2 sm:divide-x sm:divide-y-0 sm:px-5 xl:grid-cols-3">
          {events.slice(0, 5).map((event) => {
            const config = eventStyles[event.eventType]
            const Icon = config.icon

            return (
              <article key={event.id} className="flex min-w-0 gap-2.5 py-3 sm:px-3 sm:first:pl-0 xl:border-b xl:border-slate-100 xl:nth-last-1:border-b-0">
                <span className={`flex size-7 shrink-0 items-center justify-center rounded-md ${config.color}`}><Icon size={14} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-semibold text-slate-800">{config.label} · {event.patientName}</span>
                    <span className="shrink-0 text-[9px] text-slate-400">{event.time}</span>
                  </span>
                  <span className="mt-0.5 block text-[9px] leading-4 text-slate-500">{event.detail}</span>
                </span>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}