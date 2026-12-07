import { CalendarDays, Search } from 'lucide-react'
import type { AppointmentStatus } from '../../types/appointments'

interface AppointmentFiltersProps {
  date: string
  today: string
  tomorrow: string
  search: string
  doctor: string
  status: 'ALL' | AppointmentStatus
  doctors: { id: string; name: string }[]
  onDateChange: (date: string) => void
  onSearchChange: (search: string) => void
  onDoctorChange: (doctor: string) => void
  onStatusChange: (status: 'ALL' | AppointmentStatus) => void
}

const appointmentStatuses: { value: AppointmentStatus; label: string }[] = [
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CHECKED_IN', label: 'Checked in' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'NO_SHOW', label: 'No show' },
]

const controlClass = 'h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[12px] text-slate-700 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

export function AppointmentFilters({
  date,
  today,
  tomorrow,
  search,
  doctor,
  status,
  doctors,
  onDateChange,
  onSearchChange,
  onDoctorChange,
  onStatusChange,
}: AppointmentFiltersProps) {
  return (
    <section aria-label="Appointment filters" className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm shadow-slate-900/[0.02] sm:grid-cols-2 xl:grid-cols-[minmax(260px,1.2fr)_minmax(220px,1.1fr)_minmax(170px,0.8fr)_minmax(165px,0.8fr)]">
      <div className="flex min-w-0 items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Appointment date</span>
          <CalendarDays size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
            className={`${controlClass} pl-9`}
          />
        </label>
        <div className="flex h-10 shrink-0 rounded-md border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Quick date filters">
          <button
            type="button"
            onClick={() => onDateChange(today)}
            aria-pressed={date === today}
            className={`rounded px-2 text-[10px] font-medium transition-colors ${date === today ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onDateChange(tomorrow)}
            aria-pressed={date === tomorrow}
            className={`rounded px-2 text-[10px] font-medium transition-colors ${date === tomorrow ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            Tomorrow
          </button>
        </div>
      </div>

      <label className="relative min-w-0">
        <span className="sr-only">Search patients</span>
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search patient or phone"
          className={`${controlClass} pl-9 placeholder:text-slate-400`}
        />
      </label>

      <label>
        <span className="sr-only">Filter by doctor</span>
        <select value={doctor} onChange={(event) => onDoctorChange(event.target.value)} className={controlClass}>
          <option value="All doctors">All doctors</option>
          {doctors.map((doctorOption) => <option key={doctorOption.id} value={doctorOption.id}>{doctorOption.name}</option>)}
        </select>
      </label>

      <label>
        <span className="sr-only">Filter by status</span>
        <select
          value={status}
          onChange={(event) => onStatusChange(event.target.value as 'ALL' | AppointmentStatus)}
          className={controlClass}
        >
          <option value="ALL">All statuses</option>
          {appointmentStatuses.map((appointmentStatus) => (
            <option key={appointmentStatus.value} value={appointmentStatus.value}>{appointmentStatus.label}</option>
          ))}
        </select>
      </label>
    </section>
  )
}