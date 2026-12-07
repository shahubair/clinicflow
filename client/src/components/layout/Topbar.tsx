import { useState } from 'react'
import { Bell, ChevronDown, LogOut, Menu } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { formatRole, getInitials } from '../../context/identity'

interface TopbarProps {
  title: string
  onMenuClick: () => void
}

export function Topbar({ title, onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          aria-controls="sidebar-navigation"
          className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <p className="hidden text-[11px] font-medium text-slate-400 sm:block">{user?.clinic.name}</p>
          <h1 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-slate-900 sm:mt-0.5 sm:text-[19px]">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            onClick={() => {
              setNotificationsOpen((open) => !open)
              setProfileOpen(false)
            }}
            className="relative flex size-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <Bell size={17} aria-hidden="true" />
          </button>
          {notificationsOpen && (
            <div className="absolute right-0 top-11 z-50 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-[13px] font-semibold text-slate-900">Notifications</span>
              </div>
              <div className="px-4 py-7 text-center">
                <p className="text-[12px] font-medium text-slate-700">No notifications yet</p>
                <p className="mt-1 text-[11px] text-slate-500">Notifications will appear here when available.</p>
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            aria-expanded={profileOpen}
            aria-label="Open profile menu"
            onClick={() => {
              setProfileOpen((open) => !open)
              setNotificationsOpen(false)
            }}
            className="flex items-center gap-2 rounded-md p-1.5 pr-1 text-left hover:bg-slate-50"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-sky-100 text-[11px] font-semibold text-sky-800">
              {user ? getInitials(user.name) : ''}
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block text-[12px] font-semibold leading-4 text-slate-800">{user?.name}</span>
              <span className="block text-[10px] leading-4 text-slate-500">{user ? formatRole(user.role) : ''}</span>
            </span>
            <ChevronDown size={15} className="hidden text-slate-400 sm:block" aria-hidden="true" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-11 z-50 w-48 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
              <div className="border-b border-slate-100 px-2.5 py-2">
                <p className="text-[12px] font-semibold text-slate-800">{user?.name}</p>
                <p className="text-[10px] text-slate-500">{user ? formatRole(user.role) : ''}</p>
              </div>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="mt-1 block rounded-md px-2.5 py-2 text-[12px] text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                Account settings
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12px] text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <LogOut size={14} aria-hidden="true" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}