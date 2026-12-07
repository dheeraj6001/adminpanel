// Attendance: batches, a day's register, and the report.
// Backend: controllers/admin/attendanceController.py (/api/admin/attendance)
import { BarChart3, CalendarCheck, Check, ChevronLeft, ChevronRight, Clock, Download, Pencil, Plus, QrCode, RefreshCw, Save, Trash2, UserPlus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { request, SITE_URL } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, FormModal, LoadError, PageNotice, PickModal } from '../components/dialogs'
import QrImage from '../components/QrImage'
import { Badge, Button, Card, EmptyState, Field, IconButton, Input, Modal, Notice, PageHeader, Pagination, Person, SearchInput, Select, StatCard, StatGrid, Table, Textarea, Toolbar, cx } from '../components/ui'
import { fmtDate, idOf, isoDay, plural, withIds } from '../lib/format'
import { useDebounced, usePage } from '../lib/hooks'

const API = '/api/admin/attendance/'

function useCoursesAndSubjects() {
  const courses = withIds(useApi('/api/admin/misc/courses/').stale?.results)
  const subjects = withIds(useApi('/api/admin/misc/subjects/').stale?.results)
  return { courses, subjects }
}

function BatchModal({ batch, onClose, onSaved }) {
  const { courses, subjects } = useCoursesAndSubjects()
  const [f, setF] = useState(() => ({ title: batch?.title || '', date: batch?.date || isoDay(), class_id: idOf(batch?.class_id), subject_id: idOf(batch?.subject_id), notes: batch?.notes || '' }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <FormModal
      title={batch ? 'Edit batch' : 'New batch'}
      submitLabel={batch ? 'Save' : 'Create batch'}
      onClose={onClose}
      onSubmit={async () => {
        if (!f.title.trim()) throw new Error('Enter a title.')
        const body = { ...f, title: f.title.trim(), class_id: f.class_id || null, subject_id: f.subject_id || null }
        if (batch) await request(`${API}${batch.id}`, { method: 'PUT', body })
        else await request(API, { method: 'POST', body })
        onSaved(batch ? 'Batch saved.' : 'Batch created.')
      }}
    >
      <Field label="Title" required><Input value={f.title} onChange={set('title')} placeholder="e.g. Batch 2026 Chemistry Morning" autoFocus /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" required><Input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Course" hint={batch ? undefined : "The course's students are added to the batch."}>
          <Select value={f.class_id} onChange={set('class_id')} options={[{ value: '', label: 'No course' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} />
        </Field>
        <Field label="Subject"><Select value={f.subject_id} onChange={set('subject_id')} options={[{ value: '', label: 'No subject' }, ...subjects.filter((s) => !f.class_id || !s.course_id || idOf(s.course_id) === f.class_id).map((s) => ({ value: s.id, label: s.title }))]} /></Field>
      </div>
      <Field label="Notes (optional)"><Textarea rows={3} value={f.notes} onChange={set('notes')} /></Field>
    </FormModal>
  )
}

export function AttendancePage() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const [opening, setOpening] = useState(null)
  const res = useApi(API, { batches: true, page, size: 12, search })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results)
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    res.reload()
  }
  async function openDay(b) {
    setOpening(b.id)
    try {
      const r = await request(`${API}daily`, { method: 'POST', body: { batch_id: b.id, date: isoDay() } })
      navigate(`/attendance/${r.session_id}`)
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
      setOpening(null)
    }
  }
  return (
    <>
      <PageHeader preview={false} title="Attendance" subtitle="Batches and their daily attendance." actions={<><Button variant="secondary" icon={BarChart3} to="/attendance/report">Report</Button><Button icon={Plus} onClick={() => setModal({ edit: null })}>New batch</Button></>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="attendance" />
      <Toolbar><SearchInput placeholder="Find a batch" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading batches…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={CalendarCheck} title={search ? 'No batches match' : 'No batches yet'} text="Create a batch, add its students, then take attendance each day." action={!search && <Button icon={Plus} onClick={() => setModal({ edit: null })}>New batch</Button>} />
      ) : (
        <>
          <div className={cx('grid gap-4 md:grid-cols-2 xl:grid-cols-3', res.loading && 'opacity-60')}>
            {rows.map((b) => (
              <Card key={b.id} className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><CalendarCheck className="size-5" /></div>
                  <div className="flex"><IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => setModal({ edit: b })} /><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: b })} /></div>
                </div>
                <div><div className="font-bold">{b.title}</div><div className="text-xs text-ink-2">Started {fmtDate(b.date)}</div></div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  {[['Students', b.students_total ?? 0], ['Days taken', b.days_taken ?? 0]].map(([k, v]) => <div key={k} className="rounded-xl bg-page py-2"><div className="font-bold">{v}</div><div className="text-[11px] text-ink-2">{k}</div></div>)}
                </div>
                <Button icon={Check} onClick={() => openDay(b)} disabled={opening === b.id}>{opening === b.id ? 'Opening…' : "Take today's attendance"}</Button>
              </Card>
            ))}
          </div>
          {(shown?.total ?? 0) > 12 && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={12} total={shown.total} onPage={setPage} /></div>}
        </>
      )}
      {modal && 'edit' in modal && <BatchModal batch={modal.edit} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.del && (
        <ConfirmModal
          title="Delete batch?"
          message={`"${modal.del.title}" and the attendance taken for it will be deleted.`}
          onConfirm={async () => {
            await request(`${API}${modal.del.id}`, { method: 'DELETE' })
            done('Batch deleted.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

const STATES = [
  { k: 'present', short: 'P', label: 'Present', on: 'bg-green-500 text-white' },
  { k: 'late', short: 'L', label: 'Late', on: 'bg-amber-400 text-white' },
  { k: 'absent', short: 'A', label: 'Absent', on: 'bg-red-500 text-white' },
]

function QrModal({ sessionId, onClose }) {
  const [tok, setTok] = useState(null)
  const [error, setError] = useState('')
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    let timer
    request(`${API}${sessionId}/qr-token`).then(
      (r) => {
        if (!live) return
        setTok(r)
        // Refresh a little before it expires.
        timer = setTimeout(() => setN((x) => x + 1), Math.max(10, (r.expires_in || 60) - 5) * 1000)
      },
      (err) => live && setError(err.message),
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [sessionId, n])
  const url = tok ? `${SITE_URL}/student/attendance/checkin?token=${encodeURIComponent(tok.token)}` : ''
  return (
    <Modal open onClose={onClose} title="Scan to check in" size="sm">
      <div className="grid place-items-center gap-3 py-2 text-center">
        {error ? <Notice tone="error">{error}</Notice> : <QrImage text={url} size={240} className="rounded-xl" />}
        <p className="text-sm text-ink-2">Students scan this code with their phone (signed in) to mark themselves present. It changes every {tok?.expires_in ? Math.round(tok.expires_in / 60) || 1 : '…'} minute(s).</p>
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setN((x) => x + 1)}>New code</Button>
      </div>
    </Modal>
  )
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const pad = (n) => String(n).padStart(2, '0')
const monthOf = (date) => String(date || isoDay()).slice(0, 7)
const shiftMonth = (month, by) => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
/** Attendance % of a day: late counts as present. */
const dayPct = (x) => {
  const marked = (x?.present || 0) + (x?.late || 0) + (x?.absent || 0)
  return marked ? Math.round((((x.present || 0) + (x.late || 0)) / marked) * 100) : null
}
const pctTone = (p) => (p == null ? 'bg-page' : p >= 75 ? 'bg-green-50 ring-green-200' : p >= 50 ? 'bg-amber-50 ring-amber-200' : 'bg-red-50 ring-red-200')

/**
 * One month of daily attendance (GET /attendance/calendar): each day shows its
 * present / late / absent counts; picking a day opens that day's register.
 */
function MonthCalendar({ month, onMonth, data, loading, error, selected, minDate, onPick, busyDate }) {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const daysIn = new Date(y, m, 0).getDate()
  const lead = (first.getDay() + 6) % 7 // Monday-first
  const today = isoDay()
  const days = data?.days || {}
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => `${month}-${pad(i + 1)}`)]
  while (cells.length % 7) cells.push(null)
  const taken = Object.values(days)
  const pcts = taken.map(dayPct).filter((p) => p != null)
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null
  const nextDisabled = month >= monthOf(today)

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <IconButton icon={ChevronLeft} label="Previous month" onClick={() => onMonth(shiftMonth(month, -1))} disabled={!!minDate && month <= monthOf(minDate)} />
        <button type="button" onClick={() => onMonth(monthOf(today))} className="text-sm font-bold hover:text-brand" title="Go to this month">
          {first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </button>
        <IconButton icon={ChevronRight} label="Next month" onClick={() => onMonth(shiftMonth(month, 1))} disabled={nextDisabled} />
      </div>
      <div className={cx('p-3', loading && 'opacity-60')}>
        <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-ink-2">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((date, i) => {
            if (!date) return <span key={`e${i}`} />
            const x = days[date]
            const p = dayPct(x)
            const off = date > today || (minDate && date < minDate)
            const isSel = date === selected
            return (
              <button
                key={date}
                type="button"
                disabled={off || busyDate === date}
                onClick={() => onPick(date)}
                title={x ? `${date}: ${x.present || 0} present, ${x.late || 0} late, ${x.absent || 0} absent` : off ? date : `${date}: not taken — click to take attendance`}
                className={cx(
                  'relative flex aspect-square flex-col items-center justify-center rounded-lg text-xs ring-1 ring-transparent transition',
                  x ? pctTone(p) : 'hover:bg-page',
                  isSel && 'ring-2! ring-brand',
                  off && 'cursor-not-allowed opacity-35',
                  date === today && !isSel && 'ring-brand/40',
                )}
              >
                <span className={cx('font-semibold tabular-nums', date === today && 'text-brand')}>{Number(date.slice(8))}</span>
                {x && <span className="text-[9px] leading-none font-bold text-ink-2 tabular-nums">{p != null ? `${p}%` : '—'}</span>}
                {busyDate === date && <span className="absolute inset-0 animate-pulse rounded-lg bg-brand/10" />}
              </button>
            )
          })}
        </div>
        {error && <p className="mt-2 text-xs text-red-600">{error.message}</p>}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[['Days taken', taken.length], ['Average', avg != null ? `${avg}%` : '—'], ['Students', data?.students_total ?? '—']].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-page py-1.5"><div className="text-sm font-bold">{v}</div><div className="text-[10px] text-ink-2">{k}</div></div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink-2">
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-green-200" />75%+</span>
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-amber-200" />50–74%</span>
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-red-200" />below 50%</span>
          <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm ring-1 ring-line" />not taken</span>
        </div>
      </div>
    </Card>
  )
}

export function AttendanceSessionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const res = useApi(`${API}${id}`)
  const d = res.data ?? res.stale
  const [marks, setMarks] = useState({ for: null, m: {} })
  const [text, setText] = useState('')
  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [monthSel, setMonthSel] = useState({ for: null, month: '' })
  const [opening, setOpening] = useState('')
  const sess = d && idOf(d.session?._id) === id ? d.session : null
  // The calendar belongs to the batch (or course + subject) this day's register is for.
  const calQuery = sess?.batch_id ? { batch_id: idOf(sess.batch_id) } : sess?.daily && sess?.class_id ? { class_id: idOf(sess.class_id), subject_id: idOf(sess.subject_id) || undefined } : null
  const month = monthSel.for === id ? monthSel.month : monthOf(sess?.date)
  const cal = useApi(calQuery ? `${API}calendar` : null, { month, ...calQuery })
  const calData = cal.data ?? cal.stale
  if (!d || idOf(d.session?._id) !== id) return <DetailState res={res} back={{ to: '/attendance', label: 'Attendance' }} what="this session" icon={CalendarCheck} />

  const s = d.session
  const roster = d.roster || []
  const saved = Object.fromEntries(roster.map((r) => [r.student_id, r.status]))
  const local = marks.for === id ? marks.m : {}
  const statusOf = (sid) => local[sid] ?? saved[sid]
  const setMark = (patch) => setMarks({ for: id, m: { ...local, ...patch } })
  const changed = Object.entries(local).filter(([sid, st]) => st && st !== saved[sid])
  const count = (k) => roster.filter((r) => statusOf(r.student_id) === k).length
  const q = text.trim().toLowerCase()
  const visible = q ? roster.filter((r) => `${r.name} ${r.email}`.toLowerCase().includes(q)) : roster

  async function save() {
    setBusy(true)
    setNotice(null)
    try {
      const r = await request(`${API}${id}/mark`, { method: 'PUT', body: { records: changed.map(([student_id, status]) => ({ student_id, status })) } })
      setMarks({ for: null, m: {} })
      setNotice({ tone: 'success', text: `Saved ${plural(r.marked ?? changed.length, 'mark')}.` })
      res.reload()
      cal.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  async function goToDay(date) {
    if (!date || !calQuery || date === s.date) return
    if (changed.length && !window.confirm(`You have ${plural(changed.length, 'unsaved mark')}. Leave this day without saving?`)) return
    const known = calData?.days?.[date]?.session_id
    if (known) return navigate(`/attendance/${known}`)
    setOpening(date)
    try {
      const r = await request(`${API}daily`, { method: 'POST', body: { ...calQuery, date } })
      navigate(`/attendance/${r.session_id}`)
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setOpening('')
    }
  }
  const minDate = calData?.batch?.start || undefined

  const day = new Date(`${s.date}T00:00:00`)
  return (
    <>
      <PageHeader
        preview={false}
        title={s.title}
        subtitle={`${s.daily ? 'Daily register' : 'Session'} · ${isNaN(day) ? s.date : day.toLocaleDateString(undefined, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })}`}
        back={{ to: '/attendance', label: 'Attendance' }}
        actions={
          <>
            <Button variant="secondary" icon={QrCode} onClick={() => setModal('qr')}>QR check-in</Button>
            <Button variant="secondary" icon={UserPlus} onClick={() => setModal('add')}>Add students</Button>
            <Button icon={Save} onClick={save} disabled={busy || !changed.length}>{busy ? 'Saving…' : `Save${changed.length ? ` (${changed.length})` : ''}`}</Button>
          </>
        }
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <div className={cx('grid gap-5', calQuery && 'xl:grid-cols-[340px_1fr]')}>
      {calQuery && (
        <div className="xl:sticky xl:top-20 xl:self-start">
          <MonthCalendar
            month={month}
            onMonth={(mo) => setMonthSel({ for: id, month: mo })}
            data={calData}
            loading={cal.loading}
            error={cal.error}
            selected={s.date}
            minDate={minDate}
            busyDate={opening}
            onPick={goToDay}
          />
        </div>
      )}
      <div className="min-w-0">
      <StatGrid>
        <StatCard label="Present" value={count('present')} tone="green" icon={Check} />
        <StatCard label="Late" value={count('late')} tone="amber" icon={Clock} />
        <StatCard label="Absent" value={count('absent')} tone="red" icon={X} />
        <StatCard label="Not marked" value={roster.filter((r) => !statusOf(r.student_id)).length} icon={CalendarCheck} />
      </StatGrid>
      <Toolbar>
        <SearchInput placeholder="Search by name or email" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="soft" onClick={() => setMark(Object.fromEntries(roster.map((r) => [r.student_id, 'present'])))}>Mark all present</Button>
          <Button size="sm" variant="secondary" onClick={() => setMark(Object.fromEntries(roster.filter((r) => !statusOf(r.student_id)).map((r) => [r.student_id, 'present'])))}>Mark the unmarked present</Button>
          <Button size="sm" variant="danger" onClick={() => setMark(Object.fromEntries(roster.map((r) => [r.student_id, 'absent'])))}>Mark all absent</Button>
        </div>
      </Toolbar>
      {roster.length === 0 ? (
        <EmptyState icon={UserPlus} title="No students in this register" text="Add the students who belong to this batch." action={<Button icon={UserPlus} onClick={() => setModal('add')}>Add students</Button>} />
      ) : (
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {visible.map((r) => {
              const st = statusOf(r.student_id)
              return (
                <li key={r.student_id} className={cx('flex items-center justify-between gap-3 px-4 py-3', local[r.student_id] && local[r.student_id] !== saved[r.student_id] && 'bg-brand-soft/40')}>
                  <Link to={`/students/${r.student_id}`} className="min-w-0"><Person name={r.name} sub={r.email} /></Link>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {STATES.map((x) => (
                      <button key={x.k} type="button" title={x.label} aria-pressed={st === x.k} onClick={() => setMark({ [r.student_id]: x.k })} className={cx('grid size-9 place-items-center rounded-xl text-sm font-bold transition', st === x.k ? x.on : 'bg-page text-ink-2 hover:bg-line')}>
                        {x.short}
                      </button>
                    ))}
                    <IconButton icon={Trash2} label="Remove from register" tone="danger" onClick={() => setModal({ remove: r })} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      </div>
      </div>
      {modal === 'qr' && <QrModal sessionId={id} onClose={() => { setModal(null); res.reload() }} />}
      {modal === 'add' && (
        <PickModal
          title="Add students"
          path={`${API}${id}/candidates`}
          query={(p, search) => ({ page: p, size: 10, search })}
          rows={(data) => (data.results || []).map((r) => ({ ...r, id: r.student_id }))}
          total={(data) => data.total}
          submitLabel="Add"
          searchPlaceholder="Search students not in this register"
          columns={[{ key: 'name', label: 'Student', render: (r) => <Person name={r.name} sub={r.email || r.mobile} /> }]}
          onSubmit={async (ids) => {
            const r = await request(`${API}${id}/students`, { method: 'POST', body: { student_ids: ids } })
            setModal(null)
            setNotice({ tone: 'success', text: `${plural(r.added ?? ids.length, 'student')} added.` })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.remove && (
        <ConfirmModal
          title="Remove from register?"
          message={`${modal.remove.name} will be removed from this register, along with their mark for it.`}
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${API}${id}/students/${modal.remove.student_id}`, { method: 'DELETE' })
            setModal(null)
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`

export function AttendanceReportPage() {
  const subjects = withIds(useApi('/api/admin/misc/subjects/').stale?.results)
  const [draft, setDraft] = useState({ subject_id: '', date_from: '', date_to: '' })
  const [filters, setFilters] = useState(draft)
  const [text, setText] = useState('')
  const q = useDebounced(text.trim().toLowerCase())
  const [page, setPage] = usePage(JSON.stringify([filters, q]))
  const res = useApi(`${API}report`, filters)
  const d = res.data ?? res.stale
  const rows = (d?.rows ?? []).map((r) => ({ ...r, id: r.student_id })).filter((r) => !q || `${r.name} ${r.email}`.toLowerCase().includes(q))

  function exportCsv() {
    const lines = [['Student', 'Email', 'Present', 'Late', 'Absent', 'Marked', 'Attendance %'].map(csvCell).join(',')]
    rows.forEach((r) => lines.push([r.name, r.email, r.present, r.late, r.absent, r.marked_total, r.percentage ?? ''].map(csvCell).join(',')))
    const href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = href
    a.download = `attendance-report${filters.date_from ? `-${filters.date_from}` : ''}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }

  return (
    <>
      <PageHeader preview={false} title="Attendance report" back={{ to: '/attendance', label: 'Attendance' }} actions={<Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!rows.length}>Export CSV</Button>} />
      <Card className="mb-5">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto] lg:items-end" onSubmit={(e) => { e.preventDefault(); setFilters(draft) }}>
          <Field label="Subject"><Select value={draft.subject_id} onChange={(e) => setDraft({ ...draft, subject_id: e.target.value })} options={[{ value: '', label: 'All subjects' }, ...subjects.map((s) => ({ value: s.id, label: s.title }))]} /></Field>
          <Field label="From"><Input type="date" value={draft.date_from} onChange={(e) => setDraft({ ...draft, date_from: e.target.value })} /></Field>
          <Field label="To"><Input type="date" value={draft.date_to} onChange={(e) => setDraft({ ...draft, date_to: e.target.value })} /></Field>
          <Button type="submit">Apply</Button>
          <Button variant="ghost" onClick={() => { const blank = { subject_id: '', date_from: '', date_to: '' }; setDraft(blank); setFilters(blank) }}>Reset</Button>
        </form>
      </Card>
      <LoadError res={res} what="the report" />
      <StatGrid>
        <StatCard icon={CalendarCheck} label="Days / sessions" value={d ? d.sessions_total : '…'} />
        <StatCard icon={UserPlus} label="Students" value={d ? d.students_total : '…'} tone="purple" />
        <StatCard icon={Check} label="Average attendance" value={d ? (d.average_percentage != null ? `${d.average_percentage}%` : '—') : '…'} tone="green" />
        <StatCard icon={X} label="Below 75%" value={d ? rows.filter((r) => r.percentage != null && r.percentage < 75).length : '…'} tone="red" />
      </StatGrid>
      <Toolbar><SearchInput placeholder="Search student…" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
      <Table
        loading={res.loading}
        rows={rows.slice((page - 1) * 25, page * 25)}
        empty="No students."
        pagination={{ page, pageSize: 25, total: rows.length, onPage: setPage }}
        columns={[
          { key: 'name', label: 'Student', render: (r) => <Link to={`/students/${r.id}`}><Person name={r.name} sub={r.email} /></Link> },
          { key: 'p', label: 'Present', render: (r) => <Badge tone="green">{r.present}</Badge> },
          { key: 'l', label: 'Late', render: (r) => <Badge tone="amber">{r.late}</Badge> },
          { key: 'a', label: 'Absent', render: (r) => <Badge tone="red">{r.absent}</Badge> },
          { key: 'm', label: 'Marked', render: (r) => r.marked_total },
          {
            key: 'pct',
            label: 'Attendance %',
            render: (r) =>
              r.percentage == null ? <span className="text-ink-2">—</span> : (
                <div className="flex items-center gap-2">
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-page"><div className={cx('h-full rounded-full', r.percentage >= 75 ? 'bg-green-500' : 'bg-red-500')} style={{ width: `${r.percentage}%` }} /></div>
                  <b className="text-xs tabular-nums">{r.percentage}%</b>
                </div>
              ),
          },
        ]}
      />
      <p className="mt-3 text-xs text-ink-2">Late counts as present in the attendance %.</p>
    </>
  )
}
