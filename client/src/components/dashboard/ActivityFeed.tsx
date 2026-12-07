import {
  ArrowRightLeft,
  CheckCircle2,
  Clock3,
  UserRoundPlus,
} from 'lucide-react'
import type { DashboardActivity } from '../../types/dashboard'
import { formatTimeInTimezone } from '../../utils/dateTime'

interface ActivityFeedProps {
  items: DashboardActivity[]
  isLoading: boolean
  error: string
  timeZone: string
}

const activityIcons: Record<DashboardActivity['eventType'], { icon: typeof UserRoundPlus; style: string }> = {
  CREATED: { icon: UserRoundPlus, style: 'bg-blue-50 text-blue-700' },
  STATUS_CHANGED: { icon: CheckCircle2, style: 'bg-emerald-50 text-emerald-700' },
  TRANSFERRED: { icon: ArrowRightLeft, style: 'bg-violet-50 text-violet-700' },
  PRIORITY_CHANGED: { icon: Clock3, style: 'bg-amber-50 text-amber-700' },
}

function activityLabel(item: DashboardActivity): string {
  switch (item.eventType) {
    case 'CREATED':
      return 'Queue entry created'
    case 'TRANSFERRED':
      return 'Queue transfer recorded'
    case 'PRIORITY_CHANGED':
      return `Priority changed to ${item.toPriority?.replace('_', ' ').toLowerCase() ?? 'updated'}`
    case 'STATUS_CHANGED':
      if (item.toStatus === 'IN_PROGRESS') return 'Consultation started'
      if (item.toStatus === 'COMPLETED') return 'Consultation completed'
      if (item.toStatus === 'CANCELLED') return 'Queue entry cancelled'
      return `Status changed to ${item.toStatus?.toLowerCase() ?? 'updated'}`
  }
}

export function ActivityFeed({ items, isLoading, error, timeZone }: ActivityFeedProps) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4 sm:px-5">
        <div>
          <h2 className="text-[14px] font-semibold text-slate-900">Recent activity</h2>
          <p className="mt-0.5 text-[11px] text-slate-500">Updates from your clinic</p>
        </div>
        <span className="text-[10px] text-slate-400">Today</span>
      </div>
      <div className="divide-y divide-slate-100 px-4 sm:px-5">
        {isLoading && <p role="status" className="py-8 text-center text-[11px] text-slate-500">Loading recent activity…</p>}
        {!isLoading && error && <p role="alert" className="py-8 text-center text-[11px] text-rose-700">{error}</p>}
        {!isLoading && !error && items.length === 0 && <p className="py-8 text-center text-[11px] text-slate-500">No queue activity recorded today.</p>}
        {!isLoading && !error && items.map((item) => {
          const { icon: Icon, style } = activityIcons[item.eventType]

          return (
            <article key={item.id} className="flex items-start gap-3 py-3.5">
              <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md ${style}`}>
                <Icon size={15} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold text-slate-800">{activityLabel(item)}</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">{item.queueEntry.patient.fullName} · {item.queueEntry.doctor.user.name}</span>
              </span>
              <span className="shrink-0 pt-0.5 text-[9px] text-slate-400">{formatTimeInTimezone(item.occurredAt, timeZone)}</span>
            </article>
          )
        })}
      </div>
    </section>
  )
}