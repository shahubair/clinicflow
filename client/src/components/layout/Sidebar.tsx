import {
  Activity,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  LayoutDashboard,
  ListOrdered,
  Settings2,
  Stethoscope,
  UsersRound,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { formatRole, getInitials } from '../../context/identity'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

const navigation = [
  { label: 'Overview', to: '/', icon: LayoutDashboard, end: true },
  { label: 'Appointments', to: '/appointments', icon: CalendarDays },
  { label: 'Queue Management', to: '/queue', icon: ListOrdered },
  { label: 'Patients', to: '/patients', icon: UsersRound },
  { label: 'Doctors', to: '/doctors', icon: Stethoscope },
  { label: 'Settings', to: '/settings', icon: Settings2 },
]

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth()

  return (
    <aside
      id="sidebar-navigation"
      aria-label="Main navigation"
      className={`fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="flex h-[76px] items-center justify-between border-b border-slate-100 px-5">
        <NavLink to="/" onClick={onClose} className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm shadow-blue-200">
            <Activity size={20} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.03em] text-slate-900">
            Clinic<span className="text-brand-600">Flow</span>
          </span>
        </NavLink>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="rounded-md p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 pt-5">
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white text-brand-700 shadow-sm ring-1 ring-slate-200">
            <Stethoscope size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[10px] font-semibold tracking-[0.1em] text-slate-400">
              CURRENT CLINIC
            </span>
            <span className="mt-0.5 block truncate text-[13px] font-semibold text-slate-800">
              {user?.clinic.name}
            </span>
          </span>
          <ChevronDown size={16} className="shrink-0 text-slate-400" aria-hidden="true" />
        </div>
      </div>

      <nav className="flex-1 px-3 pt-7" aria-label="Clinic sections">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          Workspace
        </p>
        <div className="space-y-1">
          {navigation.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `group relative flex min-h-10 items-center gap-3 rounded-md px-3 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-brand-600" />
                  )}
                  <Icon
                    size={18}
                    strokeWidth={isActive ? 2.2 : 1.8}
                    className={isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-sky-100 text-[11px] font-semibold text-sky-800">
            {user ? getInitials(user.name) : ''}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-semibold text-slate-800">{user?.name}</span>
            <span className="block truncate text-[11px] text-slate-500">{user ? formatRole(user.role) : ''}</span>
          </span>
          <CircleHelp size={17} className="text-slate-400" aria-hidden="true" />
        </div>
      </div>
    </aside>
  )
}