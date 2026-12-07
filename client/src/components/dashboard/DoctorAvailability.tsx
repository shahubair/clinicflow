import type { DashboardDoctor } from '../../types/dashboard'

interface DoctorAvailabilityProps {
  doctors: DashboardDoctor[]
  isLoading: boolean
  error: string
}

const avatarTones = [
  'bg-blue-100 text-blue-800',
  'bg-teal-100 text-teal-800',
  'bg-violet-100 text-violet-800',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-800',
]

const statusStyles = {
  available: { dot: 'bg-emerald-500', label: 'text-emerald-700', text: 'Available' },
  unavailable: { dot: 'bg-slate-400', label: 'text-slate-600', text: 'Unavailable' },
}

export function DoctorAvailability({ doctors, isLoading, error }: DoctorAvailabilityProps) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
      <div className="border-b border-slate-100 px-4 py-4 sm:px-5">
        <h2 className="text-[14px] font-semibold text-slate-900">Doctor availability</h2>
        <p className="mt-0.5 text-[11px] text-slate-500">Today&apos;s care team</p>
      </div>
      {isLoading ? (
        <p role="status" className="px-5 py-6 text-[11px] text-slate-500">Loading doctor availability…</p>
      ) : error ? (
        <p role="alert" className="px-5 py-6 text-[11px] text-rose-700">Doctor availability is temporarily unavailable.</p>
      ) : doctors.length === 0 ? (
        <p className="px-5 py-6 text-[11px] text-slate-500">No doctors have been added to this clinic.</p>
      ) : <div className="divide-y divide-slate-100 px-4 sm:px-5">
        {doctors.map((doctor, index) => {
          const tone = avatarTones[index % avatarTones.length]
          const status = doctor.isActive ? statusStyles.available : statusStyles.unavailable

          return (
            <article key={doctor.id} className="flex items-center gap-3 py-3.5">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${tone}`}>
                {doctor.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-slate-800">{doctor.name}</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">{doctor.specialization || 'General practice'}</span>
                <span className="mt-1 block text-[9px] text-slate-400">Current queue: {doctor.currentQueueCount}</span>
              </span>
              <span className={`inline-flex shrink-0 items-center gap-1.5 text-[9px] font-medium ${status.label}`}>
                <span className={`size-1.5 rounded-full ${status.dot}`} />
                <span className="hidden sm:inline">{status.text}</span>
              </span>
            </article>
          )
        })}
      </div>}
    </section>
  )
}