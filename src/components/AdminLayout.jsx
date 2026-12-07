import { LogOut, Menu as MenuIcon } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'

import { logout, useSession } from '../auth/auth'
import { MENU } from '../data/menu'
import BrandMark from './BrandMark'
import NotificationBell from './NotificationBell'

const navClass = ({ isActive }) =>
  'flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ' +
  (isActive ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-page hover:text-ink')

const initials = (name, email) =>
  (name || email || '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('')

export default function AdminLayout() {
  const user = useSession()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {/* sidebar: slide-out drawer on small screens, sticky column on desktop */}
      <aside
        className={
          'fixed inset-y-0 left-0 z-30 flex w-68 flex-col border-r border-line bg-white shadow-2xl transition-transform duration-200 ' +
          'lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0 lg:shadow-none ' +
          (menuOpen ? 'translate-x-0' : '-translate-x-full')
        }
      >
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4 text-lg font-bold">
          <BrandMark />
          <span>
            psofts <b className="text-brand">Admin</b>
          </span>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {MENU.map((group) => (
            <div key={group.section || 'main'} className="mb-3">
              {group.section && <div className="px-3 pt-2 pb-1.5 text-[11px] font-bold tracking-wider text-ink-2/70 uppercase">{group.section}</div>}
              <div className="grid gap-0.5">
                {group.items.map((n) => (
                  <NavLink key={n.to} to={n.to} className={navClass} onClick={() => setMenuOpen(false)}>
                    <n.icon className="size-[18px] shrink-0" />
                    <span className="truncate">{n.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={logout}
            className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink-2 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut className="size-[18px]" />
            Log out
          </button>
        </div>
      </aside>
      {menuOpen && <div className="fixed inset-0 z-20 bg-ink/35 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3.5 border-b border-line bg-white/90 px-4 backdrop-blur lg:px-7">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-page lg:hidden"
          >
            <MenuIcon className="size-5" />
          </button>
          <div className="flex-1" />
          <NotificationBell />
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-linear-135 from-brand-light via-brand to-brand-dark text-sm font-bold text-white">
              {initials(user?.name, user?.email)}
            </div>
            <div className="hidden min-w-0 leading-tight sm:grid">
              <strong className="text-sm">{user?.name || 'Admin'}</strong>
              <small className="truncate text-xs text-ink-2">
                {user?.email}
                {user?.isStaff ? ' · Staff' : ''}
              </small>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-2.5 text-sm font-semibold text-ink-2 transition hover:border-red-200 hover:text-red-600 sm:px-3.5"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </header>
        <main className="w-full max-w-7xl p-4 lg:p-7">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
