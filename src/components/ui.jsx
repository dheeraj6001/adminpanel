// Shared Tailwind UI kit for every admin page.
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

// eslint-disable-next-line react-refresh/only-export-components -- tiny helper shared by every page
export const cx = (...c) => c.filter(Boolean).join(' ')

/* ---------- layout ---------- */

/** preview: show the "Design preview" badge (pages still on sample data). Set false once a page is wired to the API. */
export function PageHeader({ title, subtitle, back, actions, children, preview = true }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-1.5 inline-flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-brand">
            <ChevronLeft className="size-4" /> {back.label}
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {preview && <PreviewBadge />}
        </div>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Marks pages that show sample data and are not connected to the backend yet. */
export const PreviewBadge = () => (
  <span title="Layout only – sample data, not connected to the backend yet" className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
    Design preview
  </span>
)

export function Card({ className, children, title, actions, padded = true }) {
  return (
    <div className={cx('min-w-0 rounded-2xl border border-line bg-white shadow-sm shadow-ink/5', padded && 'p-5', className)}>
      {(title || actions) && (
        <div className={cx('flex flex-wrap items-center justify-between gap-3', padded ? 'mb-4' : 'border-b border-line px-5 py-4')}>
          {title && <h2 className="text-base font-bold">{title}</h2>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  )
}

export const SectionTitle = ({ children, className }) => (
  <h3 className={cx('mb-3 text-sm font-bold tracking-wide text-ink-2 uppercase', className)}>{children}</h3>
)

/* ---------- buttons ---------- */

const btnBase =
  'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-60'
const btnVariants = {
  primary: 'bg-linear-135 from-brand-light via-brand to-brand-dark text-white shadow-md shadow-brand/25 hover:shadow-lg hover:shadow-brand/35',
  secondary: 'border border-line bg-white text-ink hover:border-brand/40 hover:text-brand',
  soft: 'bg-brand-soft text-brand hover:bg-brand/15',
  danger: 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
  ghost: 'text-ink-2 hover:bg-page hover:text-ink',
}

export function Button({ variant = 'primary', size, icon: Icon, children, className, to, ...rest }) {
  const cls = cx(btnBase, btnVariants[variant], size === 'sm' && 'h-8 rounded-lg px-3 text-[13px]', className)
  const inner = (
    <>
      {Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} />}
      {children}
    </>
  )
  if (to)
    return (
      <Link to={to} className={cls}>
        {inner}
      </Link>
    )
  return (
    <button type="button" className={cls} {...rest}>
      {inner}
    </button>
  )
}

export function IconButton({ icon: Icon, label, tone = 'default', ...rest }) {
  const tones = { default: 'text-ink-2 hover:bg-page hover:text-ink', danger: 'text-ink-2 hover:bg-red-50 hover:text-red-600', brand: 'text-ink-2 hover:bg-brand-soft hover:text-brand' }
  return (
    <button type="button" aria-label={label} title={label} className={cx('grid size-8 place-items-center rounded-lg transition disabled:pointer-events-none disabled:opacity-40', tones[tone])} {...rest}>
      <Icon className="size-4" />
    </button>
  )
}

/* ---------- badges & avatars ---------- */

const tones = {
  green: 'bg-green-50 text-green-700 ring-green-600/15',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  red: 'bg-red-50 text-red-700 ring-red-600/15',
  blue: 'bg-brand-soft text-brand ring-brand/15',
  gray: 'bg-page text-ink-2 ring-ink/10',
  purple: 'bg-purple-50 text-purple-700 ring-purple-600/15',
}

export const Badge = ({ tone = 'gray', children, dot }) => (
  <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset', tones[tone])}>
    {dot && <span className="size-1.5 rounded-full bg-current" />}
    {children}
  </span>
)

/** Common status words → badge colour */
export const StatusBadge = ({ status }) => {
  const map = {
    active: 'green', published: 'green', paid: 'green', completed: 'green', resolved: 'green', present: 'green', approved: 'green',
    draft: 'gray', inactive: 'gray', closed: 'gray', void: 'gray', hidden: 'gray',
    pending: 'amber', unpaid: 'amber', 'in progress': 'amber', open: 'blue', sent: 'blue', partial: 'amber', late: 'amber',
    overdue: 'red', absent: 'red', high: 'red', medium: 'amber', low: 'gray',
  }
  return (
    <Badge tone={map[String(status).toLowerCase()] || 'gray'} dot>
      {status}
    </Badge>
  )
}

const avatarColors = ['bg-blue-100 text-blue-700', 'bg-green-100 text-green-700', 'bg-amber-100 text-amber-700', 'bg-pink-100 text-pink-700', 'bg-purple-100 text-purple-700', 'bg-teal-100 text-teal-700']
export function Avatar({ name = '?', size = 'md' }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('')
  const color = avatarColors[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % avatarColors.length]
  return <span className={cx('grid shrink-0 place-items-center rounded-full font-bold', color, size === 'lg' ? 'size-16 text-xl' : size === 'sm' ? 'size-7 text-[11px]' : 'size-9 text-xs')}>{initials}</span>
}

export const Person = ({ name, sub }) => (
  <div className="flex min-w-0 items-center gap-3">
    <Avatar name={name} />
    <div className="min-w-0">
      <div className="truncate font-semibold text-ink">{name}</div>
      {sub && <div className="truncate text-xs text-ink-2">{sub}</div>}
    </div>
  </div>
)

/* ---------- forms ---------- */

const inputCls =
  'h-10 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none transition placeholder:text-ink-2/60 focus:border-brand focus:ring-4 focus:ring-brand/10'

export function Field({ label, hint, children, className, required }) {
  return (
    <label className={cx('grid gap-1.5', className)}>
      {label && (
        <span className="text-[13px] font-semibold text-ink">
          {label}
          {required && <span className="text-red-500"> *</span>}
        </span>
      )}
      {children}
      {hint && <span className="text-xs text-ink-2">{hint}</span>}
    </label>
  )
}

export const Input = ({ className, ...p }) => <input className={cx(inputCls, className)} {...p} />
export const Textarea = ({ className, rows = 4, ...p }) => <textarea rows={rows} className={cx(inputCls, 'h-auto py-2.5', className)} {...p} />
export const Select = ({ options = [], className, ...p }) => (
  <select className={cx(inputCls, 'cursor-pointer pr-8', className)} {...p}>
    {options.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
  </select>
)

/** Pass value/onChange (and any other input props) to make it controlled. */
export const SearchInput = ({ placeholder = 'Search…', className, ...p }) => (
  <div className={cx('relative min-w-0 flex-1 sm:max-w-xs', className)}>
    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-2" />
    <input type="search" placeholder={placeholder} aria-label={placeholder} className={cx(inputCls, 'pl-9')} {...p} />
  </div>
)

/** Inline message bar. tone: info | success | error */
export const Notice = ({ tone = 'info', children, onClose, className }) => {
  const t = { info: 'border-brand/20 bg-brand-soft text-brand', success: 'border-green-200 bg-green-50 text-green-800', error: 'border-red-200 bg-red-50 text-red-700' }
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm', t[tone], className)}>
      <div className="min-w-0 flex-1 whitespace-pre-line">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="-mr-1 grid size-6 shrink-0 place-items-center rounded-md opacity-70 hover:opacity-100">
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}

export function Toggle({ defaultChecked = false, label }) {
  const [on, setOn] = useState(defaultChecked)
  return (
    <button type="button" onClick={() => setOn(!on)} className="inline-flex items-center gap-2.5 text-sm" aria-pressed={on}>
      <span className={cx('relative h-6 w-11 rounded-full transition', on ? 'bg-brand' : 'bg-line')}>
        <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
      </span>
      {label}
    </button>
  )
}

export const Checkbox = ({ label, defaultChecked }) => (
  <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
    <input type="checkbox" defaultChecked={defaultChecked} className="size-4 cursor-pointer rounded accent-brand" />
    {label}
  </label>
)

/** Upload drop area (visual only). */
export const DropZone = ({ icon: Icon, title, hint }) => (
  <div className="grid place-items-center gap-1.5 rounded-2xl border-2 border-dashed border-line bg-page/60 px-4 py-8 text-center transition hover:border-brand/40 hover:bg-brand-soft/40">
    {Icon && <Icon className="size-8 text-brand" />}
    <div className="text-sm font-semibold">{title}</div>
    {hint && <div className="text-xs text-ink-2">{hint}</div>}
  </div>
)

/* ---------- toolbar, tabs, table ---------- */

export const Toolbar = ({ children }) => <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cx('-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 [scrollbar-width:none] sm:mx-0 sm:px-0', className)}>
      {tabs.map((t) => {
        const id = typeof t === 'string' ? t : t.id
        const label = typeof t === 'string' ? t : t.label
        const count = typeof t === 'string' ? null : t.count
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={cx(
              '-mb-px flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition',
              value === id ? 'border-brand text-brand' : 'border-transparent text-ink-2 hover:text-ink',
            )}
          >
            {label}
            {count != null && <span className={cx('rounded-full px-1.5 text-[11px]', value === id ? 'bg-brand-soft' : 'bg-page')}>{count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Pill-style segmented tabs */
export function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-xl bg-page p-1">
      {options.map((o) => (
        <button key={o} type="button" onClick={() => onChange(o)} className={cx('rounded-lg px-3.5 py-1.5 text-sm font-semibold transition', value === o ? 'bg-white text-ink shadow-sm' : 'text-ink-2 hover:text-ink')}>
          {o}
        </button>
      ))}
    </div>
  )
}

/**
 * columns: [{ key, label, render?(row), className?, align?, mobile? }]
 *
 * Desktop (md+): a normal table. Phones: each row becomes a card — the first column is the
 * card's title, action columns (label '' or 'Action') go top-right, the rest become
 * label/value pairs. Set `mobile: false` on a column to leave it out of the phone card.
 *
 * Optional, for API-backed tables:
 *   selected / onSelect  controlled selection: an array of row ids, and a setter
 *   pagination           { page, pageSize, total, onPage } for server-side paging
 *   loading              show a loading row instead of `empty`, and dim the current rows
 */
export function Table({ columns, rows, selectable, empty = 'Nothing here yet.', footer = true, selected, onSelect, pagination, loading }) {
  const isAction = (c) => c.label === '' || c.label === 'Action'
  const [primary, ...others] = columns.filter((c) => !isAction(c))
  const fields = others.filter((c) => c.mobile !== false && c.label !== '#')
  const actions = columns.filter(isAction)
  const cell = (c, r) => (c.render ? c.render(r) : r[c.key])

  const controlled = Array.isArray(selected) && typeof onSelect === 'function'
  const ids = rows.map((r) => r.id)
  const allOn = controlled && ids.length > 0 && ids.every((id) => selected.includes(id))
  const someOn = controlled && !allOn && ids.some((id) => selected.includes(id))
  const rowBox = (r, className) => (
    <input
      type="checkbox"
      className={className}
      aria-label="Select row"
      {...(controlled && {
        checked: selected.includes(r.id),
        onChange: (e) => onSelect(e.target.checked ? [...selected, r.id] : selected.filter((id) => id !== r.id)),
      })}
    />
  )
  const emptyText = loading ? 'Loading…' : empty

  return (
    <div className={cx('overflow-hidden rounded-2xl border border-line bg-white shadow-sm shadow-ink/5', loading && rows.length > 0 && '[&_tbody]:opacity-60 [&_ul]:opacity-60')} aria-busy={loading || undefined}>
      {/* phones: card list */}
      <ul className="divide-y divide-line md:hidden">
        {rows.length === 0 && <li className="px-4 py-12 text-center text-sm text-ink-2">{emptyText}</li>}
        {rows.map((r, i) => (
          <li key={r.id ?? i} className="grid grid-cols-[minmax(0,1fr)] gap-3 p-4">
            <div className="flex items-start gap-3">
              {selectable && rowBox(r, 'mt-2.5 size-4 shrink-0 rounded accent-brand')}
              <div className="min-w-0 flex-1 overflow-hidden text-sm font-semibold [&>a]:block">{primary && cell(primary, r)}</div>
              {actions.length > 0 && <div className="-mr-1.5 flex shrink-0 items-center">{actions.map((c) => <span key={c.key} className="contents">{cell(c, r)}</span>)}</div>}
            </div>
            {fields.length > 0 && (
              <dl className={cx('grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm', selectable && 'pl-7')}>
                {fields.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-[11px] font-semibold tracking-wide text-ink-2 uppercase">{c.label}</dt>
                    <dd className="mt-0.5 break-words">{cell(c, r) ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ul>

      {/* tablet & desktop: table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-page/70 text-xs font-semibold text-ink-2">
            <tr>
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    className="size-4 rounded accent-brand"
                    aria-label="Select all"
                    {...(controlled && {
                      checked: allOn,
                      ref: (el) => el && (el.indeterminate = someOn),
                      onChange: (e) => onSelect(e.target.checked ? [...new Set([...selected, ...ids])] : selected.filter((id) => !ids.includes(id))),
                    })}
                  />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={cx('px-4 py-3 whitespace-nowrap', c.align === 'right' && 'text-right', c.className)}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-4 py-12 text-center text-ink-2">
                  {emptyText}
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={r.id ?? i} className="transition hover:bg-page/50">
                {selectable && (
                  <td className="px-4 py-3">{rowBox(r, 'size-4 rounded accent-brand')}</td>
                )}
                {columns.map((c) => (
                  <td key={c.key} className={cx('px-4 py-3 align-middle', c.align === 'right' && 'text-right', c.className)}>
                    {c.render ? c.render(r) : r[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer && rows.length > 0 && (pagination ? <Pagination {...pagination} /> : <Pagination total={rows.length} />)}
    </div>
  )
}

/** Without page/pageSize/onPage it shows a single static page (sample-data pages). */
export function Pagination({ total, page = 1, pageSize, onPage }) {
  const size = pageSize || total || 1
  const pages = Math.max(1, Math.ceil(total / size))
  const from = total ? (page - 1) * size + 1 : 0
  const to = Math.min(page * size, total)
  const go = (p) => onPage && p >= 1 && p <= pages && p !== page && onPage(p)

  // A window of up to 5 page numbers around the current page.
  const start = Math.max(1, Math.min(page - 2, pages - 4))
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i)

  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-2">
      <span className="tabular-nums">
        Showing {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()}
      </span>
      <div className="flex items-center gap-1">
        <IconButton icon={ChevronLeft} label="Previous page" onClick={() => go(page - 1)} disabled={page <= 1} />
        {nums.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => go(n)}
            aria-current={n === page ? 'page' : undefined}
            className={cx('hidden size-8 place-items-center rounded-lg text-xs font-bold tabular-nums transition sm:grid', n === page ? 'grid bg-brand text-white' : 'hover:bg-page hover:text-ink')}
          >
            {n}
          </button>
        ))}
        <IconButton icon={ChevronRight} label="Next page" onClick={() => go(page + 1)} disabled={page >= pages} />
      </div>
    </div>
  )
}

/* ---------- stats, empty, modal ---------- */

export function StatCard({ icon: Icon, label, value, tone = 'blue', sub }) {
  const t = { blue: 'bg-blue-50 text-brand', green: 'bg-green-50 text-green-600', amber: 'bg-amber-50 text-amber-500', pink: 'bg-pink-50 text-pink-600', purple: 'bg-purple-50 text-purple-600', red: 'bg-red-50 text-red-600' }
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-white p-3 shadow-sm shadow-ink/5 sm:gap-3.5 sm:p-4">
      {Icon && (
        <div className={cx('grid size-9 shrink-0 place-items-center rounded-xl sm:size-11', t[tone])}>
          <Icon className="size-4 sm:size-5" />
        </div>
      )}
      <div className="min-w-0">
        <div className="truncate text-xs font-semibold text-ink-2">{label}</div>
        <div className="truncate text-base font-extrabold tracking-tight tabular-nums sm:text-xl">{value}</div>
        {sub && <div className="text-xs text-ink-2">{sub}</div>}
      </div>
    </div>
  )
}

export const StatGrid = ({ children }) => <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>

export const EmptyState = ({ icon: Icon, title, text, action }) => (
  <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
    {Icon && (
      <div className="mb-1 grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Icon className="size-7" />
      </div>
    )}
    <div className="text-base font-bold">{title}</div>
    {text && <p className="max-w-sm text-sm text-ink-2">{text}</p>}
    {action && <div className="mt-2">{action}</div>}
  </div>
)

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-end overflow-y-auto bg-ink/40 backdrop-blur-[2px] sm:place-items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={cx('w-full rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl', size === 'lg' ? 'max-w-3xl' : size === 'sm' ? 'max-w-md' : 'max-w-xl')}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5 sm:py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-4 sm:max-h-[70vh] sm:p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 [&>*]:flex-1 sm:[&>*]:flex-none">{footer}</div>}
      </div>
    </div>
  )
}

/** Small helper: `const [open, toggle] = useToggle()` */
// eslint-disable-next-line react-refresh/only-export-components -- tiny hook shared by every page
export function useToggle(initial = false) {
  const [v, setV] = useState(initial)
  return [v, (next) => setV(typeof next === 'boolean' ? next : !v)]
}

/** Two-column key/value list for detail pages */
export const InfoList = ({ items }) => (
  <dl className="grid gap-3 text-sm">
    {items.map(([k, v]) => (
      <div key={k} className="flex justify-between gap-4 border-b border-line pb-2.5 last:border-0 last:pb-0">
        <dt className="text-ink-2">{k}</dt>
        <dd className="text-right font-semibold">{v}</dd>
      </div>
    ))}
  </dl>
)
