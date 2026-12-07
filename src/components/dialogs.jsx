// Dialogs and states shared by the API-backed pages.
import { Save, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { useApi } from '../api/useApi'
import { useDebounced, usePage } from '../lib/hooks'

import { upload } from '../api/client'
import { accessText } from '../lib/format'
import { Badge, Button, Card, EmptyState, Modal, Notice, PageHeader, SearchInput, Table, Toolbar } from './ui'

/** "Are you sure?" dialog that awaits `onConfirm` and shows its error, if any. */
export function ConfirmModal({ title, message, confirmLabel = 'Delete', tone = 'danger', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function go() {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      size="sm"
      onClose={busy ? () => {} : onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} icon={tone === 'danger' ? Trash2 : undefined} onClick={go} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-ink-2">{message}</div>
      {error && <Notice tone="error" className="mt-3">{error}</Notice>}
    </Modal>
  )
}

/**
 * A modal wrapping a <form>: `onSubmit` is awaited; a thrown error is shown in the dialog.
 * Mount it only while open, so its state starts fresh each time.
 */
export function FormModal({ title, size, submitLabel = 'Save', onSubmit, onClose, children, extraFooter }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const formId = `form-${title.replace(/\W+/g, '-').toLowerCase()}`
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      size={size}
      onClose={busy ? () => {} : onClose}
      title={title}
      footer={
        <>
          {extraFooter}
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button icon={Save} type="submit" form={formId} disabled={busy}>{busy ? 'Saving…' : submitLabel}</Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="grid gap-4">
        {error && <Notice tone="error">{error}</Notice>}
        {children}
      </form>
    </Modal>
  )
}

/** Error bar for a failed `useApi` load, with a retry link (no retry for 403s). */
export function LoadError({ res, what, className = 'mb-4' }) {
  if (!res?.error) return null
  return (
    <Notice tone="error" className={className}>
      {accessText(res.error, what)}{' '}
      {res.error.status !== 403 && (
        <button type="button" className="font-semibold underline" onClick={res.reload}>Try again</button>
      )}
    </Notice>
  )
}

/** Whole-page loading / not-found / error state for detail pages. */
export function DetailState({ res, title = 'Loading…', back, what = 'this page', icon }) {
  if (res?.error)
    return (
      <>
        <PageHeader preview={false} title={res.error.status === 404 ? 'Not found' : title} back={back} />
        <EmptyState
          icon={icon}
          title={res.error.status === 404 ? 'Not found' : `Could not load ${what}`}
          text={res.error.status === 404 ? 'It may have been deleted.' : accessText(res.error, what)}
          action={res.error.status === 404 ? back && <Button to={back.to}>Back to {back.label.toLowerCase()}</Button> : <Button onClick={res.reload}>Try again</Button>}
        />
      </>
    )
  return (
    <>
      <PageHeader preview={false} title={title} back={back} />
      <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading…</div></Card>
    </>
  )
}

/** A success/error message shown at the top of a page:  const [notice, note] = useState(null) */
export const PageNotice = ({ notice, onClose }) =>
  notice ? <Notice tone={notice.tone} onClose={onClose} className="mb-4">{notice.text}</Notice> : null

/**
 * Picks a file and uploads it straight away to `endpoint` (answer: {file: url}).
 * value: the current URL; onChange(url) gets the uploaded file's URL ('' when cleared).
 */
export function FileField({ endpoint, value, onChange, accept = 'image/*', image = true, fields, label = 'Choose file' }) {
  const [busy, setBusy] = useState(false)
  const [library, setLibrary] = useState(false)
  const [error, setError] = useState('')
  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const res = await upload(endpoint, file, fields)
      const url = res?.file || res?.url || res?.data?.url
      if (!url) throw new Error(res?.error || 'Upload failed.')
      onChange(url)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {value && image && <img src={value} alt="" className="size-14 rounded-lg border border-line object-cover" />}
        {value && !image && (
          <a href={value} target="_blank" rel="noreferrer" className="max-w-56 truncate text-sm font-semibold text-brand underline">{value.split('/').pop()}</a>
        )}
        <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-line bg-white px-3 text-[13px] font-semibold hover:border-brand/40 hover:text-brand">
          <input type="file" accept={accept} className="sr-only" onChange={pick} disabled={busy} />
          {busy ? 'Uploading…' : value ? 'Replace' : label}
        </label>
        {image && !busy && (
          <button type="button" className="text-[13px] font-semibold text-brand hover:underline" onClick={() => setLibrary(true)}>From library</button>
        )}
        {value && !busy && (
          <button type="button" className="text-[13px] font-semibold text-red-600 hover:underline" onClick={() => onChange('')}>Remove</button>
        )}
      </div>
      {error && <span className="text-xs text-red-600">{error}</span>}
      {library && <MediaLibrary onPick={(url) => { onChange(url); setLibrary(false) }} onClose={() => setLibrary(false)} />}
    </div>
  )
}

/**
 * Search a list endpoint, tick rows and submit the ids (attach tests to a package, enroll students…).
 *   path: GET endpoint; query(page, search) → query object
 *   rows(data) → rows with `id`; total(data) → server total (omit to page in the browser)
 *   taken: Set of ids already attached (shown, not selectable); onSubmit(ids) is awaited.
 */
export function PickModal({ title, path, query, rows: getRows, total: getTotal, columns, taken = new Set(), onSubmit, onClose, submitLabel = 'Add', searchPlaceholder = 'Search…', pageSize = 10 }) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [selected, setSelected] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const res = useApi(path, query(page, search))
  const data = res.data ?? res.stale
  let rows = data ? getRows(data) : []
  let total = getTotal && data ? getTotal(data) : rows.length
  if (!getTotal) {
    const q = search.toLowerCase()
    rows = q ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q)) : rows
    total = rows.length
    rows = rows.slice((page - 1) * pageSize, page * pageSize)
  }
  async function submit() {
    setBusy(true)
    setError('')
    try {
      await onSubmit(selected)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      size="lg"
      title={title}
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !selected.length}>{busy ? 'Saving…' : `${submitLabel}${selected.length ? ` (${selected.length})` : ''}`}</Button>
        </>
      }
    >
      <Toolbar><SearchInput placeholder={searchPlaceholder} value={text} onChange={(e) => setText(e.target.value)} className="sm:max-w-none" /></Toolbar>
      {error && <Notice tone="error" className="mb-3">{error}</Notice>}
      <LoadError res={res} what="the list" className="mb-3" />
      <Table
        selectable
        selected={selected}
        onSelect={(ids) => setSelected(ids.filter((id) => !taken.has(id)))}
        loading={res.loading}
        rows={rows}
        empty="Nothing found."
        pagination={{ page, pageSize, total, onPage: setPage }}
        columns={[...columns, { key: 'taken', label: '', align: 'right', render: (r) => (taken.has(r.id) ? <Badge tone="green">Added</Badge> : null) }]}
      />
    </Modal>
  )
}

/** Images uploaded earlier through /media/upload (GET /media/get-media), to reuse one. */
function MediaLibrary({ onPick, onClose }) {
  const res = useApi('/api/admin/media/get-media')
  const items = (res.data?.data ?? []).filter((m) => /\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(m.url || '')).reverse()
  return (
    <Modal open size="lg" title="Media library" onClose={onClose}>
      <LoadError res={res} what="your media" className="mb-3" />
      {!res.data && !res.error ? (
        <div className="grid min-h-32 place-items-center text-sm text-ink-2">Loading…</div>
      ) : items.length === 0 ? (
        <div className="grid min-h-32 place-items-center text-sm text-ink-2">No uploaded images yet.</div>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {items.map((m) => (
            <button key={m._id || m.url} type="button" onClick={() => onPick(m.url)} className="aspect-square overflow-hidden rounded-xl border border-line hover:ring-2 hover:ring-brand" title={m.url.split('/').pop()}>
              <img src={m.url} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}
