import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { DashboardMetric } from '../../types'

interface MetricCardProps {
  metric: DashboardMetric
  icon: LucideIcon
  tone: 'blue' | 'teal' | 'amber' | 'green'
}

const tones = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-100',
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
}

export function MetricCard({ metric, icon: Icon, tone }: MetricCardProps) {
  const TrendIcon = metric.trend === 'up'
    ? ArrowUpRight
    : metric.trend === 'down'
      ? ArrowDownRight
      : Minus

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/[0.02] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-slate-500">{metric.label}</p>
          <p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.04em] text-slate-900">{metric.value}</p>
        </div>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ring-1 ${tones[tone]}`}>
          <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>
      <div className="mt-4 flex min-h-5 flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px]">
        {metric.change && (
          <span className={`inline-flex items-center gap-0.5 font-semibold ${metric.trend === 'down' ? 'text-amber-700' : metric.trend === 'steady' ? 'text-slate-500' : 'text-emerald-700'}`}>
            <TrendIcon size={13} aria-hidden="true" />
            {metric.change}
          </span>
        )}
        <span className="text-slate-400">{metric.detail}</span>
      </div>
    </article>
  )
}