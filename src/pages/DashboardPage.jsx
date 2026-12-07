import { useCallback, useEffect, useState } from 'react'

import { request } from '../api/client'
import { useSession } from '../auth/auth'
import Icon from '../components/Icon'

// Each card reads only the `total` of a list endpoint (page size 1), so it is cheap.
// Staff logins without a permission get 403 for that card, shown as "No access".
const STATS = [
  { key: 'students', label: 'Students', icon: 'students', tone: 'bg-blue-50 text-brand', path: '/api/admin/students/', query: { limit: 1 } },
  { key: 'tests', label: 'Tests', icon: 'tests', tone: 'bg-green-50 text-green-600', path: '/api/admin/tests/', query: { size: 1 } },
  { key: 'attempts', label: 'Test attempts', icon: 'attempts', tone: 'bg-amber-50 text-amber-500', path: '/api/admin/reports/', query: { size: 1 } },
  { key: 'enquiries', label: 'Enquiries', icon: 'enquiry', tone: 'bg-pink-50 text-pink-600', path: '/api/admin/enquiry/', query: { size: 1 } },
]

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const settle = (p) => p.then((value) => ({ ok: true, value }), (error) => ({ ok: false, error }))
const failText = (state) => (state.error?.status === 403 ? 'No access' : 'Could not load')

const Skeleton = ({ className = 'h-[22px] w-16' }) => (
  <span className={`inline-block animate-pulse rounded-md bg-line ${className}`} />
)

const Empty = ({ children }) => <div className="grid min-h-40 place-items-center text-sm text-ink-2">{children}</div>

function StatCard({ stat, state }) {
  let value = <Skeleton />
  let note = ''
  if (state) {
    if (state.ok) value = (state.value?.total ?? 0).toLocaleString()
    else {
      value = '—'
      note = failText(state)
    }
  }
  return (
    <div className="rounded-2xl border border-line bg-white shadow-sm shadow-ink/5 flex flex-col items-start gap-2.5 p-4 sm:flex-row sm:items-center sm:gap-3.5 sm:p-5">
      <div className={`grid size-12 shrink-0 place-items-center rounded-[14px] ${stat.tone}`}>
        <Icon name={stat.icon} size={22} />
      </div>
      <div>
        <div className="text-[13px] font-semibold text-ink-2">{stat.label}</div>
        <div className="flex min-h-[34px] items-center text-[22px] font-extrabold tracking-tight tabular-nums sm:text-[26px]">
          {value}
        </div>
        {note && <div className="text-xs text-ink-2">{note}</div>}
      </div>
    </div>
  )
}

function Panel({ title, hint, children }) {
  return (
    <div className="rounded-2xl border border-line bg-white shadow-sm shadow-ink/5 min-w-0 p-[22px]">
      <div className="mb-3.5 flex items-baseline justify-between">
        <h2 className="text-[17px] font-bold">{title}</h2>
        <span className="text-[13px] text-ink-2">{hint}</span>
      </div>
      {children}
    </div>
  )
}

function AttemptsChart({ state }) {
  if (!state) return <Empty>Loading…</Empty>
  if (!state.ok) return <Empty>{failText(state)}</Empty>
  const rows = state.value?.data ?? []
  const max = Math.max(1, ...rows.map((r) => r.count))
  const total = rows.reduce((s, r) => s + r.count, 0)
  return (
    <>
      <div className="mb-3.5 text-sm text-ink-2">
        <strong className="mr-1 text-[22px] text-ink">{total.toLocaleString()}</strong> attempts in the last {rows.length} days
      </div>
      <div
        className="grid h-44 auto-cols-fr grid-flow-col gap-1.5 sm:h-56 sm:gap-2.5"
        role="img"
        aria-label={rows.map((r) => `${r.date}: ${r.count}`).join(', ')}
      >
        {rows.map((r) => {
          const d = new Date(r.date + 'T00:00:00')
          return (
            <div key={r.date} className="flex min-w-0 flex-col items-center justify-end gap-1.5" title={`${d.toDateString()}: ${r.count}`}>
              <span className="text-xs font-bold text-ink-2">{r.count}</span>
              <div
                className="bg-linear-135 from-brand-light via-brand to-brand-dark min-h-1 w-full max-w-11 rounded-t-lg rounded-b transition-[height] duration-500"
                style={{ height: `${(r.count / max) * 100}%` }}
              />
              <span className="text-xs text-ink-2">{d.toLocaleDateString(undefined, { weekday: 'short' })}</span>
            </div>
          )
        })}
      </div>
    </>
  )
}

function RecentEnquiries({ state }) {
  if (!state) return <Empty>Loading…</Empty>
  if (!state.ok) return <Empty>{failText(state)}</Empty>
  const rows = state.value?.results ?? []
  if (!rows.length) return <Empty>No enquiries yet.</Empty>
  return (
    <ul className="divide-y divide-line">
      {rows.map((e) => (
        <li key={e._id || e.id} className="flex gap-3 py-3">
          <div className="grid size-[38px] shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand">
            {(e.name || '?').trim()[0]?.toUpperCase() || '?'}
          </div>
          <div className="grid min-w-0 gap-0.5">
            <strong className="text-sm">{e.name || 'Unknown'}</strong>
            <small className="text-xs text-ink-2">{[e.mobile, e.email].filter(Boolean).join(' · ') || '—'}</small>
            {(e.subject || e.message) && <p className="truncate text-[13px] text-ink-2">{e.subject || e.message}</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function DashboardPage() {
  const user = useSession()
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState({})
  const [daily, setDaily] = useState(null)
  const [recent, setRecent] = useState(null)
  const [loadedAt, setLoadedAt] = useState(null)

  /** Starts every request; state is only set when each one answers. */
  const fetchAll = useCallback(() => {
    request('/api/admin/profile')
      .then((r) => setProfile(r?.profile ?? null))
      .catch(() => {})
    const jobs = STATS.map((s) =>
      settle(request(s.path, { query: s.query })).then((res) => setStats((prev) => ({ ...prev, [s.key]: res }))),
    )
    jobs.push(settle(request('/api/admin/reports/stats/daily', { query: { days: 7 } })).then(setDaily))
    jobs.push(settle(request('/api/admin/enquiry/', { query: { size: 5 } })).then(setRecent))
    Promise.all(jobs).then(() => setLoadedAt(new Date()))
  }, [])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  const refresh = () => {
    setStats({})
    setDaily(null)
    setRecent(null)
    fetchAll()
  }

  const title = profile?.site_title || profile?.name || user?.name || 'Admin'

  return (
    <div className="grid gap-[22px]">
      <section className="bg-linear-135 from-brand-light via-brand to-brand-dark relative flex flex-col items-start justify-between gap-4 overflow-hidden rounded-[22px] p-[22px] text-white shadow-xl shadow-brand/25 sm:flex-row sm:p-7">
        <div className="pointer-events-none absolute -right-14 -bottom-36 size-[260px] rounded-full border-40 border-accent/20" />
        <div className="relative">
          <span className="text-[15px] text-white/85">{greeting()},</span>
          <h1 className="mt-0.5 mb-1.5 text-2xl font-extrabold tracking-tight sm:text-[30px]">{user?.name || 'Admin'}</h1>
          <p className="text-white/90">
            Here’s what’s happening at <b className="text-accent">{title}</b> today.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="relative inline-flex h-[38px] items-center gap-2 rounded-xl bg-white/20 px-3.5 text-sm font-semibold text-white transition hover:bg-white/30"
        >
          <Icon name="refresh" size={18} /> Refresh
        </button>
      </section>

      <section className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {STATS.map((s) => (
          <StatCard key={s.key} stat={s} state={stats[s.key]} />
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Test attempts" hint="Last 7 days">
          <AttemptsChart state={daily} />
        </Panel>
        <Panel title="Recent enquiries" hint="Latest 5">
          <RecentEnquiries state={recent} />
        </Panel>
      </section>

      {loadedAt && (
        <p className="text-right text-xs text-ink-2">
          Updated {loadedAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
        </p>
      )}
    </div>
  )
}
