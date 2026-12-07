import type { DoctorAvailabilityItem } from '../../types'

interface QueueDoctorSelectorProps {
  doctors: DoctorAvailabilityItem[]
  selectedDoctorId: string
  waitingCounts: Record<string, number>
  onSelect: (doctorId: string) => void
}

const avatarTones = {
  blue: 'bg-blue-100 text-blue-800',
  teal: 'bg-teal-100 text-teal-800',
  violet: 'bg-violet-100 text-violet-800',
  amber: 'bg-amber-100 text-amber-800',
  rose: 'bg-rose-100 text-rose-800',
}

const availabilityStyles: Record<DoctorAvailabilityItem['status'], string> = {
  Active: 'bg-emerald-50 text-emerald-700',
  Inactive: 'bg-slate-100 text-slate-600',
}

export function QueueDoctorSelector({ doctors, selectedDoctorId, waitingCounts, onSelect }: QueueDoctorSelectorProps) {
  return (
    <div role="tablist" aria-label="Select a doctor's queue" className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {doctors.map((doctor) => {
        const selected = doctor.id === selectedDoctorId

        return (
          <button
            key={doctor.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(doctor.id)}
            className={`min-w-0 rounded-lg border p-4 text-left shadow-sm transition-colors ${selected ? 'border-brand-300 bg-brand-50/60 ring-1 ring-brand-100' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'}`}
          >
            <span className="flex items-start gap-3">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${avatarTones[doctor.avatarTone]}`}>
                {doctor.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-slate-900">{doctor.name}</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">{doctor.specialization || 'General practice'}</span>
              </span>
              <span className={`size-2 shrink-0 rounded-full ${doctor.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden="true" />
            </span>
            <span className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3">
              <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${availabilityStyles[doctor.status]}`}>
                {doctor.status}
              </span>
              <span className="text-[10px] font-medium text-slate-600">
                <strong className="text-slate-900">{waitingCounts[doctor.id] ?? 0}</strong> waiting
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}