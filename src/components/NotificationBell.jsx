// The bell in the top bar. Backend: notificationsController.py (/api/admin/notifications)
// — support replies, enquiries and student sign-ups.
import { Bell, CheckCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { request } from '../api/client'
import { useApi } from '../api/useApi'
import { toDate } from '../lib/format'
import { cx } from './ui'

const API = '/api/admin/notifications/'

function ago(v) {
  const d = toDate(v)
  if (!d) return ''
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** Backend links point at the old /admin/... pages; map them onto this panel's routes. */
function panelPath(link) {
  if (!link || link === '#') return null
  const p = link.replace(/^https?:\/\/[^/]+/, '').replace(/^\/admin(?=\/|$)/, '')
  return p
    .replace(/^\/all-reports\//, '/reports/')
    .replace(/^\/support\/tickets\//, '/support/')
    .replace(/^\/enquiry\b.*/, '/enquiries') || '/dashboard'
}

export default function NotificationBell() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const res = useApi(API, { limit: 10 })
  const box = useRef(null)
  const data = res.data ?? res.stale
  const rows = data?.results ?? []
  const unread = data?.unread ?? 0
  const { reload } = res

  // Check again every minute, and whenever the tab comes back into view.
  useEffect(() => {
    const t = setInterval(reload, 60000)
    const vis = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [reload])
  useEffect(() => {
    if (!open) return undefined
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  // Staff without access, or the module switched off: no bell.
  if (res.error && !data) return null

  async function openRow(n) {
    setOpen(false)
    if (!n.read) await request(`${API}${n._id}/read`, { method: 'POST' }).catch(() => {})
    reload()
    const to = panelPath(n.link)
    if (to) navigate(to)
  }

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen(!open)} aria-label={unread ? `${unread} new notifications` : 'Notifications'} aria-expanded={open} className="relative grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-page hover:text-ink">
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <b className="text-sm">{unread ? `${unread} new notification${unread === 1 ? '' : 's'}` : 'Notifications'}</b>
            <button type="button" disabled={!unread} onClick={() => request(`${API}read`, { method: 'POST' }).then(reload, () => {})} className="inline-flex items-center gap-1 text-xs font-semibold text-brand disabled:opacity-40">
              <CheckCheck className="size-3.5" /> Mark all read
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {rows.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-ink-2">Nothing new. Support replies, enquiries and student sign-ups show up here.</p>
            ) : (
              rows.map((n) => (
                <button key={n._id} type="button" onClick={() => openRow(n)} className={cx('grid w-full gap-0.5 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-page', !n.read && 'bg-brand-soft/40')}>
                  <span className="flex items-baseline justify-between gap-2 text-sm"><b className="truncate">{n.title}</b><span className="shrink-0 text-[11px] text-ink-2">{ago(n.created_at)}</span></span>
                  {n.text && <span className="line-clamp-2 text-xs text-ink-2">{n.text}</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
