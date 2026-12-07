// Packages, books, documents and categories.
// Backend: packageController.py (/api/admin/packages), ebookController.py (/api/admin/ebooks),
// miscController.py (/api/admin/misc: documents, category, courses, subjects).
import { BookOpen, CheckCircle2, ChevronLeft, Circle, ClipboardList, Eye, EyeOff, FileText, FolderOpen, Package, Pencil, Plus, Send, Settings, Tags, Trash2, Upload, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { openFile, request } from '../api/client'
import { useSession } from '../auth/auth'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, FileField, FormModal, LoadError, PageNotice, PickModal } from '../components/dialogs'
import RichText from '../components/RichText'
import {
  Badge,
  Button,
  Card,
  DropZone,
  EmptyState,
  Field,
  IconButton,
  Input,
  PageHeader,
  Pagination,
  Person,
  SearchInput,
  Segmented,
  Select,
  StatusBadge,
  Table,
  Tabs,
  Textarea,
  Toolbar,
  cx,
} from '../components/ui'
import { fmtDate, idOf, money, plural, truthyStatus, withIds } from '../lib/format'
import { useDebounced, usePage, useSelection } from '../lib/hooks'

const PKG = '/api/admin/packages/'
const CAT = '/api/admin/misc/category'
const COVER_GRADIENTS = ['from-blue-500 to-indigo-600', 'from-emerald-500 to-teal-600', 'from-purple-500 to-fuchsia-600', 'from-amber-500 to-orange-600', 'from-rose-500 to-pink-600', 'from-cyan-500 to-sky-600']
const gradientFor = (id) => COVER_GRADIENTS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COVER_GRADIENTS.length]
const pkgStatus = (p) => (p?.status === 'published' ? 'Published' : 'Draft')
const numOrNull = (v) => (v === '' || v == null ? null : Number(v))

/** Rows of one category_type (packages / documents / course / subjects…). */
function useCategories(type) {
  const res = useApi(`${CAT}/`, type ? { category_type: type } : undefined)
  return { res, rows: withIds(res.stale?.results) }
}

/** A <select> of a category type with a "+ New" button that creates one in place. */
function CategorySelect({ type, value, onChange, noneLabel = 'No category' }) {
  const { res, rows } = useCategories(type)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  async function add() {
    if (!name.trim()) return
    try {
      const r = await request(CAT, { method: 'POST', body: { title: name.trim(), category_type: type, status: '1' } })
      res.reload()
      onChange(idOf(r?.data?._id ?? r?.data?.id))
      setAdding(false)
      setName('')
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <div className="grid gap-1.5">
      {adding ? (
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" autoFocus onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
          <Button variant="secondary" onClick={add}>Add</Button>
          <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Select value={value || ''} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: noneLabel }, ...rows.filter((c) => truthyStatus(c.status) || c.id === value).map((c) => ({ value: c.id, label: c.title }))]} />
          <Button variant="secondary" icon={Plus} onClick={() => setAdding(true)}>New</Button>
        </div>
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  )
}

/* ================= Packages ================= */

function PackageFormModal({ pkg, onClose, onSaved }) {
  const editing = !!pkg
  const courses = useApi(editing ? '/api/admin/misc/courses/' : null)
  const subjects = useApi(editing ? '/api/admin/misc/subjects/' : null)
  const [f, setF] = useState(() => ({
    name: pkg?.name ?? '',
    description: pkg?.description ?? '',
    status: pkg?.status === 'published' ? 'published' : 'draft',
    price: pkg?.price ?? 0,
    mrp: pkg?.mrp ?? '',
    validityDays: pkg?.validity_days ?? '',
    categoryId: idOf(pkg?.category_id),
    courseId: idOf(pkg?.course_id),
    subjectId: idOf(pkg?.subject_id),
    highlights: (pkg?.highlights || []).join('\n'),
    cover_image: pkg?.cover_image ?? '',
  }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))

  async function submit() {
    if (!f.name.trim()) throw new Error('Enter a package name.')
    const body = {
      name: f.name.trim(),
      description: f.description,
      status: f.status,
      price: Number(f.price) || 0,
      mrp: numOrNull(f.mrp),
      validityDays: numOrNull(f.validityDays),
      categoryId: f.categoryId || null,
      highlights: f.highlights.split('\n').map((h) => h.trim()).filter(Boolean),
      cover_image: f.cover_image,
    }
    if (editing) {
      await request(`${PKG}${idOf(pkg._id)}`, { method: 'PUT', body: { ...body, courseId: f.courseId || null, subjectId: f.subjectId || null } })
      onSaved(idOf(pkg._id))
    } else {
      const r = await request(PKG, { method: 'POST', body })
      onSaved(idOf(r?.results?._id))
    }
  }

  const courseRows = withIds(courses.stale?.results)
  const subjectRows = withIds(subjects.stale?.results).filter((s) => !f.courseId || !s.course_id || idOf(s.course_id) === f.courseId)
  return (
    <FormModal title={editing ? 'Package settings' : 'Create package'} size="lg" submitLabel={editing ? 'Save' : 'Create package'} onSubmit={submit} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Package name" required className="sm:col-span-2"><Input value={f.name} onChange={set('name')} autoFocus /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={f.description} onChange={set('description')} /></Field>
        <Field label="Category"><CategorySelect type="packages" value={f.categoryId} onChange={(v) => setF((p) => ({ ...p, categoryId: v }))} /></Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')} options={[{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }]} /></Field>
        {editing && (
          <>
            <Field label="Course"><Select value={f.courseId} onChange={set('courseId')} options={[{ value: '', label: 'No course' }, ...courseRows.map((c) => ({ value: c.id, label: c.title }))]} /></Field>
            <Field label="Subject"><Select value={f.subjectId} onChange={set('subjectId')} options={[{ value: '', label: 'No subject' }, ...subjectRows.map((s) => ({ value: s.id, label: s.title }))]} /></Field>
          </>
        )}
        <Field label="Price (₹)" hint="0 = free"><Input type="number" min="0" value={f.price} onChange={set('price')} /></Field>
        <Field label="Original price (MRP)"><Input type="number" min="0" value={f.mrp} onChange={set('mrp')} placeholder="Optional" /></Field>
        <Field label="Validity (days)" hint="Leave blank for lifetime"><Input type="number" min="1" value={f.validityDays} onChange={set('validityDays')} placeholder="Lifetime" /></Field>
        <Field label="Cover image"><FileField endpoint={`${PKG}upload`} value={f.cover_image} onChange={(url) => setF((p) => ({ ...p, cover_image: url }))} /></Field>
        <Field label="Highlights" hint="One per line, shown on the package card" className="sm:col-span-2"><Textarea rows={3} value={f.highlights} onChange={set('highlights')} placeholder={'24 full mock tests\nDetailed solutions'} /></Field>
      </div>
    </FormModal>
  )
}

const PackageCover = ({ p, className }) =>
  p.cover_image ? <img src={p.cover_image} alt="" className={cx('object-cover', className)} /> : <div className={cx('bg-linear-135', gradientFor(idOf(p._id)), className)}><Package className="m-4 size-9 text-white/80" /></div>

export function PackagesPage() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [courseId, setCourseId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(JSON.stringify([search, status, courseId, categoryId]))
  const [creating, setCreating] = useState(false)
  const courses = withIds(useApi('/api/admin/misc/courses/').stale?.results)
  const { rows: cats } = useCategories('packages')
  const res = useApi(PKG, { page, size: 12, search, status, course_id: courseId, category_id: categoryId })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.data)

  return (
    <>
      <PageHeader preview={false} title="Packages" subtitle="Bundle tests, documents and books for students to buy or join." actions={<Button icon={Plus} onClick={() => setCreating(true)}>Create package</Button>} />
      <LoadError res={res} what="packages" />
      <Toolbar>
        <SearchInput placeholder="Search packages" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-40" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }]} />
        <Select className="sm:w-44" value={courseId} onChange={(e) => setCourseId(e.target.value)} options={[{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} />
        <Select className="sm:w-44" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} options={[{ value: '', label: 'All categories' }, { value: 'none', label: 'No category' }, ...cats.map((c) => ({ value: c.id, label: c.title }))]} />
      </Toolbar>
      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading packages…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={Package} title="No packages found" text="Create a package and add tests, documents and books to it." action={<Button icon={Plus} onClick={() => setCreating(true)}>Create package</Button>} />
      ) : (
        <>
          <div className={cx('grid gap-4 sm:grid-cols-2 xl:grid-cols-4', res.loading && 'opacity-60')}>
            {rows.map((p) => (
              <Link key={p.id} to={`/packages/${p.id}`} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm shadow-ink/5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="relative h-32">
                  <PackageCover p={p} className="size-full" />
                  <div className="absolute top-3 right-3"><StatusBadge status={pkgStatus(p)} /></div>
                </div>
                <div className="grid gap-2 p-4">
                  <div className="font-bold group-hover:text-brand">{p.name || 'Untitled package'}</div>
                  <div className="text-xs text-ink-2">{[p.course_title, p.category_title, p.validity_days ? `${p.validity_days} days` : 'Lifetime'].filter(Boolean).join(' · ')}</div>
                  <div className="flex items-baseline gap-2">
                    {Number(p.price) ? <><b className="text-lg">{money(p.price)}</b>{p.mrp > p.price && <s className="text-xs text-ink-2">{money(p.mrp)}</s>}</> : <b className="text-lg text-green-600">Free</b>}
                  </div>
                  <div className="flex gap-3 border-t border-line pt-2 text-xs text-ink-2"><span>{plural(p.test_count ?? 0, 'test')}</span><span>{plural((p.documents || []).length, 'document')}</span></div>
                </div>
              </Link>
            ))}
          </div>
          {(shown?.total ?? 0) > 12 && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={12} total={shown.total} onPage={setPage} /></div>}
        </>
      )}
      {creating && <PackageFormModal onClose={() => setCreating(false)} onSaved={(id) => navigate(`/packages/${id}`)} />}
    </>
  )
}

function PackageStudents({ pkgId, onNotice }) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [selected, setSelected] = useSelection(`${search}|${page}`)
  const [enrolling, setEnrolling] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const res = useApi(`${PKG}${pkgId}/students`, { page, size: 20, search })
  const shown = res.data ?? res.stale
  return (
    <>
      <Toolbar>
        <SearchInput placeholder="Search students…" value={text} onChange={(e) => setText(e.target.value)} />
        {selected.length > 0 && <Button variant="danger" icon={Trash2} onClick={() => setConfirm(selected)}>Remove {selected.length}</Button>}
        <Button icon={UserPlus} onClick={() => setEnrolling(true)}>Enroll students</Button>
      </Toolbar>
      <LoadError res={res} what="enrolled students" />
      <Table
        selectable
        selected={selected}
        onSelect={setSelected}
        loading={res.loading}
        rows={withIds(shown?.data)}
        empty="No students enrolled yet."
        pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'name', label: 'Student', render: (r) => <Link to={`/students/${r.id}`}><Person name={[r.firstname, r.lastname].filter(Boolean).join(' ') || r.email || 'Unnamed'} sub={r.email} /></Link> },
          { key: 'mobile', label: 'Mobile', render: (r) => r.mobile || '—' },
          { key: 'join', label: 'Enrolled', render: (r) => fmtDate(r.join_date) },
          { key: 'a', label: '', align: 'right', render: (r) => <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => setConfirm([r.id])} /> },
        ]}
      />
      {enrolling && (
        <PickModal
          title="Enroll students"
          path="/api/admin/students/"
          query={(p, q) => ({ page: p, limit: 10, search: q, for_package: pkgId })}
          rows={(d) => withIds(d.results)}
          total={(d) => d.total}
          searchPlaceholder="Search by name, email or mobile"
          submitLabel="Enroll"
          columns={[{ key: 'name', label: 'Student', render: (r) => <Person name={[r.firstname, r.lastname].filter(Boolean).join(' ') || r.email} sub={r.email} /> }]}
          onSubmit={async (ids) => {
            const r = await request(`${PKG}${pkgId}/students/bulk-enroll`, { method: 'POST', body: { student_ids: ids } })
            setEnrolling(false)
            const added = r?.results?.enrolled ?? r?.results?.added ?? ids.length
            onNotice({ tone: 'success', text: `${plural(added, 'student')} enrolled.` })
            res.reload()
          }}
          onClose={() => setEnrolling(false)}
        />
      )}
      {confirm && (
        <ConfirmModal
          title="Remove from package?"
          message={`${plural(confirm.length, 'student')} will lose access to this package.`}
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${PKG}${pkgId}/students/bulk-remove`, { method: 'POST', body: { student_ids: confirm } })
            setConfirm(null)
            setSelected([])
            onNotice({ tone: 'success', text: `${plural(confirm.length, 'student')} removed.` })
            res.reload()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}

/** What the "Add …" button of each content tab picks from, and how it is attached. */
const CONTENT = {
  tests: {
    label: 'Tests',
    noun: 'test',
    path: '/api/admin/tests/',
    query: (page, search) => ({ page, size: 10, search }),
    rows: (d) => withIds(d.data),
    total: (d) => d.total,
    body: (ids) => ({ test_ids: ids }),
    columns: [
      { key: 'test_name', label: 'Test', render: (r) => <b>{r.test_name || 'Untitled test'}</b> },
      { key: 'q', label: 'Questions', render: (r) => r.total_qs ?? 0 },
      { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status === 'published' ? 'Published' : 'Draft'} /> },
    ],
  },
  documents: {
    label: 'Documents',
    noun: 'document',
    path: '/api/admin/misc/documents/',
    query: () => undefined,
    rows: (d) => withIds(d.results),
    body: (ids) => ({ document_ids: ids }),
    columns: [{ key: 'title', label: 'Document', render: (r) => <b>{r.title}</b> }, { key: 'cat', label: 'Category', render: (r) => r.category_title || '—' }],
  },
  books: {
    label: 'Books',
    noun: 'book',
    path: '/api/admin/ebooks/',
    query: (page, search) => ({ page, limit: 10, search }),
    rows: (d) => withIds(d.results),
    total: (d) => d.total,
    body: (ids) => ({ book_ids: ids }),
    columns: [{ key: 'title', label: 'Book', render: (r) => <b>{r.title}</b> }, { key: 'author', label: 'Author', render: (r) => r.author || '—' }],
  },
}

/** One row in the package's content list. */
function ContentRow({ icon: Icon, tone, title, to, href, meta, badge, onRemove }) {
  const Title = to ? Link : href ? 'a' : 'span'
  const linkProps = to ? { to } : href ? { href, target: '_blank', rel: 'noreferrer' } : {}
  return (
    <li className="group flex items-center gap-3 px-4 py-3 transition hover:bg-page/60 sm:px-5">
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', tone)}><Icon className="size-[18px]" /></span>
      <div className="min-w-0 flex-1">
        <Title {...linkProps} className={cx('block truncate font-semibold', (to || href) && 'hover:text-brand')}>{title}</Title>
        {meta && <div className="truncate text-xs text-ink-2">{meta}</div>}
      </div>
      {badge}
      <IconButton icon={Trash2} label="Remove from package" tone="danger" onClick={onRemove} />
    </li>
  )
}

export function PackageDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const res = useApi(`${PKG}${id}`)
  const enrolled = useApi(`${PKG}${id}/students`, { size: 1 })
  const [tab, setTab] = useState('tests')
  const [modal, setModal] = useState(null) // settings | delete | pick | {remove: {kind, item}}
  const [notice, setNotice] = useState(null)
  const [publishing, setPublishing] = useState(false)
  const p = res.data?.results ?? res.stale?.results
  if (!p) return <DetailState res={res} back={{ to: '/packages', label: 'Packages' }} what="this package" icon={Package} />

  const studentsTotal = enrolled.stale?.total
  const published = p.status === 'published'
  const price = Number(p.price) || 0
  const discount = p.mrp > price && price > 0 ? Math.round((1 - price / p.mrp) * 100) : 0
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    res.reload()
  }
  const missing = p.missing || {}
  const missingCount = (missing.tests?.length || 0) + (missing.documents?.length || 0) + (missing.books?.length || 0)
  const contentRows = (kind) => withIds(p[kind])
  const counts = { tests: (p.tests || []).length, documents: (p.documents || []).length, books: (p.books || []).length }
  const totalQuestions = (p.tests || []).reduce((a, t) => a + (Number(t.total_qs) || 0), 0)

  async function togglePublish() {
    setPublishing(true)
    try {
      await request(`${PKG}${id}`, { method: 'PUT', body: { status: published ? 'draft' : 'published' } })
      done(published ? 'Package moved back to drafts. Students can no longer find it.' : 'Package published. Students can now find and join it.')
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setPublishing(false)
    }
  }

  // What still needs doing before the package is worth selling.
  const checklist = [
    ['Cover image', !!p.cover_image],
    ['Description', !!(p.description || '').trim()],
    ['At least one test, document or book', counts.tests + counts.documents + counts.books > 0],
    ['Highlights for the package card', (p.highlights || []).length > 0],
    ['Published', published],
  ]
  const ready = checklist.filter(([, ok]) => ok).length

  const NAV = [
    { id: 'tests', label: 'Tests', icon: ClipboardList, count: counts.tests, tone: 'bg-brand-soft text-brand' },
    { id: 'documents', label: 'Documents', icon: FileText, count: counts.documents, tone: 'bg-red-50 text-red-600' },
    { id: 'books', label: 'Books', icon: BookOpen, count: counts.books, tone: 'bg-amber-50 text-amber-600' },
    { id: 'students', label: 'Students', icon: Users, count: studentsTotal ?? '…', tone: 'bg-green-50 text-green-600' },
  ]

  return (
    <>
      {/* ---------- hero ---------- */}
      <section className="relative mb-5 overflow-hidden rounded-[22px] text-white shadow-xl shadow-ink/10">
        <div className="absolute inset-0">
          {p.cover_image ? <img src={p.cover_image} alt="" className="size-full object-cover" /> : <div className={cx('size-full bg-linear-135', gradientFor(id))} />}
          <div className="absolute inset-0 bg-linear-to-r from-ink/90 via-ink/70 to-ink/30" />
        </div>
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="min-w-0">
            <Link to="/packages" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-white/75 hover:text-white"><ChevronLeft className="size-4" /> Packages</Link>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold', published ? 'bg-green-400/20 text-green-200 ring-1 ring-green-300/40' : 'bg-white/15 text-white/85 ring-1 ring-white/25')}>
                <span className="size-1.5 rounded-full bg-current" />{published ? 'Published' : 'Draft'}
              </span>
              {p.category_title && <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/25">{p.category_title}</span>}
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/25">{p.validity_days ? `${p.validity_days}-day access` : 'Lifetime access'}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{p.name || 'Untitled package'}</h1>
            <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-white/80">{p.description || 'No description yet — add one so students know what they get.'}</p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex items-baseline gap-2">
              {price ? <span className="text-3xl font-extrabold">{money(price)}</span> : <span className="text-3xl font-extrabold text-green-300">Free</span>}
              {p.mrp > price && <s className="text-white/60">{money(p.mrp)}</s>}
              {discount > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-ink">{discount}% off</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={togglePublish} disabled={publishing} className={cx('inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold transition disabled:opacity-60', published ? 'bg-white/15 text-white ring-1 ring-white/30 hover:bg-white/25' : 'bg-accent text-ink hover:brightness-105')}>
                {published ? <EyeOff className="size-4" /> : <Send className="size-4" />}
                {publishing ? 'Saving…' : published ? 'Unpublish' : 'Publish'}
              </button>
              <button type="button" onClick={() => setModal('settings')} className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-ink transition hover:bg-white/90">
                <Settings className="size-4" /> Edit package
              </button>
              <button type="button" onClick={() => setModal('delete')} aria-label="Delete package" title="Delete package" className="grid size-10 place-items-center rounded-xl bg-white/10 text-white/80 ring-1 ring-white/25 transition hover:bg-red-500 hover:text-white">
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      {missingCount > 0 && <PageNotice notice={{ tone: 'info', text: `${plural(missingCount, 'item')} in this package no longer exist${missingCount === 1 ? 's' : ''} (deleted elsewhere). They are hidden from students.` }} />}

      {/* ---------- section tiles (act as tabs) ---------- */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4" role="tablist" aria-label="Package contents">
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            role="tab"
            aria-selected={tab === n.id}
            onClick={() => setTab(n.id)}
            className={cx('flex items-center gap-3 rounded-2xl border bg-white p-3 text-left shadow-sm shadow-ink/5 transition sm:p-4', tab === n.id ? 'border-brand ring-2 ring-brand/15' : 'border-line hover:border-brand/40')}
          >
            <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl sm:size-11', n.tone)}><n.icon className="size-5" /></span>
            <span className="min-w-0">
              <span className="block text-xl font-extrabold tabular-nums">{n.count}</span>
              <span className="block truncate text-xs font-semibold text-ink-2">{n.label}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        {/* ---------- main panel ---------- */}
        <div className="min-w-0">
          {tab === 'students' ? (
            <Card title="Enrolled students">
              <PackageStudents pkgId={id} onNotice={(n) => { setNotice(n); enrolled.reload() }} />
            </Card>
          ) : (
            <Card
              padded={false}
              title={`${CONTENT[tab].label}${tab === 'tests' && totalQuestions ? ` · ${plural(totalQuestions, 'question')}` : ''}`}
              actions={<Button size="sm" icon={Plus} onClick={() => setModal('pick')}>Add {CONTENT[tab].label.toLowerCase()}</Button>}
            >
              {contentRows(tab).length === 0 ? (
                <div className="grid place-items-center gap-2 px-6 py-14 text-center">
                  <span className={cx('grid size-14 place-items-center rounded-2xl', NAV.find((n) => n.id === tab).tone)}>{(() => { const I = NAV.find((n) => n.id === tab).icon; return <I className="size-7" /> })()}</span>
                  <b>No {CONTENT[tab].label.toLowerCase()} yet</b>
                  <p className="max-w-sm text-sm text-ink-2">{tab === 'tests' ? 'Add tests from your test library. Students who join get every test in the package.' : tab === 'documents' ? 'Add PDF notes or papers from your documents.' : 'Add e-books from your library or the store.'}</p>
                  <Button className="mt-2" icon={Plus} onClick={() => setModal('pick')}>Add {CONTENT[tab].label.toLowerCase()}</Button>
                </div>
              ) : tab === 'books' ? (
                <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:p-5 lg:grid-cols-4">
                  {contentRows('books').map((b) => (
                    <div key={b.id} className="group relative">
                      <div className={cx('relative grid aspect-[3/4] place-items-center overflow-hidden rounded-xl p-3 text-center shadow-md', !b.cover_image && `bg-linear-135 ${gradientFor(b.id)}`)}>
                        {b.cover_image ? <img src={b.cover_image} alt="" className="absolute inset-0 size-full object-cover" /> : <span className="text-sm font-bold text-white drop-shadow">{b.title}</span>}
                        <span className="absolute top-2 right-2 rounded-lg bg-white/95 opacity-0 shadow transition group-hover:opacity-100 focus-within:opacity-100"><IconButton icon={Trash2} label="Remove from package" tone="danger" onClick={() => setModal({ remove: { kind: 'books', item: b } })} /></span>
                      </div>
                      <div className="mt-2 truncate text-sm font-semibold">{b.title || 'Untitled'}</div>
                      <div className="flex items-center gap-1.5 truncate text-xs text-ink-2">{b.author || '—'}{b.shared && <Badge tone="purple">Store</Badge>}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {tab === 'tests'
                    ? contentRows('tests').map((t) => (
                        <ContentRow
                          key={t.id}
                          icon={ClipboardList}
                          tone="bg-brand-soft text-brand"
                          title={t.test_name || 'Untitled test'}
                          to={`/tests/${t.id}`}
                          meta={[plural(t.total_qs ?? 0, 'question'), t.time_limit ? `${t.time_limit} min` : null].filter(Boolean).join(' · ')}
                          badge={<StatusBadge status={t.status === 'published' ? 'Published' : 'Draft'} />}
                          onRemove={() => setModal({ remove: { kind: 'tests', item: t } })}
                        />
                      ))
                    : contentRows('documents').map((d) => (
                        <ContentRow
                          key={d.id}
                          icon={FileText}
                          tone="bg-red-50 text-red-600"
                          title={d.title || 'Untitled'}
                          href={d.file_url}
                          meta={d.file_url ? 'PDF · opens in a new tab' : 'No file'}
                          onRemove={() => setModal({ remove: { kind: 'documents', item: d } })}
                        />
                      ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        {/* ---------- sidebar ---------- */}
        <aside className="grid content-start gap-4">
          <Card title="Pricing & access" actions={<IconButton icon={Pencil} label="Edit price & validity" tone="brand" onClick={() => setModal('settings')} />}>
            <dl className="grid gap-2.5 text-sm">
              {[
                ['Price', price ? money(price) : 'Free'],
                ['Original price', p.mrp ? money(p.mrp) : '—'],
                ['Access', p.validity_days ? `${p.validity_days} days from joining` : 'Lifetime'],
                ['Enrolled students', studentsTotal ?? '…'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0"><dt className="text-ink-2">{k}</dt><dd className="font-semibold">{v}</dd></div>
              ))}
            </dl>
          </Card>

          <Card title="Highlights" actions={<IconButton icon={Pencil} label="Edit highlights" tone="brand" onClick={() => setModal('settings')} />}>
            {(p.highlights || []).length ? (
              <ul className="grid gap-2 text-sm">
                {p.highlights.map((h) => <li key={h} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" />{h}</li>)}
              </ul>
            ) : (
              <p className="text-sm text-ink-2">Short selling points shown on the package card, eg. “24 full mock tests”. <button type="button" className="font-semibold text-brand hover:underline" onClick={() => setModal('settings')}>Add highlights</button></p>
            )}
          </Card>

          <Card title="Ready to sell" actions={<span className="text-xs font-bold text-ink-2 tabular-nums">{ready}/{checklist.length}</span>}>
            <div className="mb-3 h-2 overflow-hidden rounded-full bg-page"><div className={cx('h-full rounded-full transition-all', ready === checklist.length ? 'bg-green-500' : 'bg-brand')} style={{ width: `${(ready / checklist.length) * 100}%` }} /></div>
            <ul className="grid gap-2 text-sm">
              {checklist.map(([label, ok]) => (
                <li key={label} className={cx('flex items-center gap-2', ok ? 'text-ink' : 'text-ink-2')}>
                  {ok ? <CheckCircle2 className="size-4 shrink-0 text-green-600" /> : <Circle className="size-4 shrink-0 text-line" />}
                  <span className={cx(ok && 'line-through decoration-ink-2/40')}>{label}</span>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>

      {modal === 'settings' && <PackageFormModal pkg={p} onClose={() => setModal(null)} onSaved={() => done('Package saved.')} />}
      {modal === 'delete' && (
        <ConfirmModal
          title="Delete package?"
          message="The package is deleted and enrolled students lose access to it. Its tests, documents and books are not deleted."
          onConfirm={async () => {
            await request(`${PKG}${id}`, { method: 'DELETE' })
            navigate('/packages', { replace: true })
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'pick' && (
        <PickModal
          title={`Add ${CONTENT[tab].label.toLowerCase()}`}
          {...CONTENT[tab]}
          taken={new Set(contentRows(tab).map((r) => r.id))}
          onSubmit={async (ids) => {
            await request(`${PKG}${id}/${tab}`, { method: 'POST', body: CONTENT[tab].body(ids) })
            done(`${plural(ids.length, CONTENT[tab].noun)} added.`)
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.remove && (
        <ConfirmModal
          title={`Remove ${CONTENT[modal.remove.kind].noun}?`}
          message={`"${modal.remove.item.test_name || modal.remove.item.title || 'This item'}" will be removed from this package. It is not deleted.`}
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${PKG}${id}/${modal.remove.kind}/${modal.remove.item.id}`, { method: 'DELETE' })
            done(`${cap(CONTENT[modal.remove.kind].noun)} removed.`)
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/* ================= Books ================= */
const BOOKS = '/api/admin/ebooks/'

function BookFormModal({ book, categories, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    title: book?.title ?? '',
    author: book?.author ?? '',
    category: book?.category ?? '',
    status: book?.status === 'published' ? 'published' : 'draft',
    slug: book?.slug ?? '',
    description: book?.description ?? '',
    cover_image: book?.cover_image ?? '',
    file_url: book?.file_url ?? '',
  }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <FormModal
      title={book ? 'Edit book' : 'Add book'}
      size="lg"
      onClose={onClose}
      onSubmit={async () => {
        if (!f.title.trim()) throw new Error('Enter a title.')
        if (!f.file_url) throw new Error('Upload the book file.')
        const body = { ...f, title: f.title.trim(), category: f.category.trim() || 'Other' }
        if (book) await request(`${BOOKS}${idOf(book._id)}`, { method: 'PUT', body })
        else await request(BOOKS, { method: 'POST', body })
        onSaved(book ? 'Book saved.' : 'Book added.')
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Book file" required hint=".pdf, .txt or .md, up to 50 MB"><FileField endpoint={`${BOOKS}upload`} accept=".pdf,.txt,.md" image={false} value={f.file_url} onChange={(url) => setF((p) => ({ ...p, file_url: url }))} label="Upload file" /></Field>
        <Field label="Cover image" hint="JPG or PNG, 3:4"><FileField endpoint={`${BOOKS}upload`} value={f.cover_image} onChange={(url) => setF((p) => ({ ...p, cover_image: url }))} /></Field>
        <Field label="Title" required><Input value={f.title} onChange={set('title')} /></Field>
        <Field label="Author"><Input value={f.author} onChange={set('author')} placeholder="e.g. Jane Doe" /></Field>
        <Field label="Category">
          <Input list="book-categories" value={f.category} onChange={set('category')} placeholder="e.g. Physics" />
          <datalist id="book-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')} options={[{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }]} /></Field>
        <Field label="Slug" hint="Auto-generated if left blank" className="sm:col-span-2"><Input value={f.slug} onChange={set('slug')} placeholder="my-book-title" /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea rows={3} value={f.description} onChange={set('description')} placeholder="Short description shown on the library card" /></Field>
      </div>
    </FormModal>
  )
}

export function EbooksPage() {
  const [src, setSrc] = useState('My books')
  const source = src === 'My books' ? 'mine' : 'shared'
  const [text, setText] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(JSON.stringify([source, search, category, status]))
  const [modal, setModal] = useState(null) // {edit: book|null} | {del: book}
  const [notice, setNotice] = useState(null)
  const categories = useApi(`${BOOKS}categories`, { source }).stale?.categories ?? []
  const res = useApi(BOOKS, { page, limit: 20, search, category, status, source })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results)

  async function open(b) {
    try {
      await openFile(`${BOOKS}${b.id}/stream`)
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }

  return (
    <>
      <PageHeader preview={false} title="Books" subtitle="E-books students can read in the app." actions={<Button icon={Plus} onClick={() => setModal({ edit: null })}>Add book</Button>} />
      <div className="mb-4"><Segmented options={['My books', 'Store books']} value={src} onChange={(v) => { setSrc(v); setCategory('') }} /></div>
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="books" />
      <Toolbar>
        <SearchInput placeholder="Search by title or author…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-44" value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
        {source === 'mine' && <Select className="sm:w-36" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }]} />}
      </Toolbar>
      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading books…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={BookOpen} title="No books found" text={source === 'mine' ? 'Upload a PDF or text book for your students.' : 'No store books match.'} action={source === 'mine' && <Button icon={Plus} onClick={() => setModal({ edit: null })}>Add book</Button>} />
      ) : (
        <>
          <div className={cx('grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5', res.loading && 'opacity-60')}>
            {rows.map((b) => (
              <div key={b.id} className="group">
                <div className={cx('relative grid aspect-[3/4] place-items-center overflow-hidden rounded-xl p-3 text-center shadow-md transition group-hover:-translate-y-1 group-hover:shadow-xl', !b.cover_image && `bg-linear-135 ${gradientFor(b.id)}`)}>
                  {b.cover_image ? <img src={b.cover_image} alt="" className="absolute inset-0 size-full object-cover" /> : <><BookOpen className="absolute top-3 left-3 size-5 text-white/70" /><span className="text-sm font-bold text-white drop-shadow">{b.title}</span></>}
                  <div className="absolute inset-x-2 bottom-2 flex justify-center gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    <span className="rounded-lg bg-white/90"><IconButton icon={Eye} label="Open" onClick={() => open(b)} /></span>
                    {source === 'mine' && <span className="rounded-lg bg-white/90"><IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => request(`${BOOKS}${b.id}`).then((r) => setModal({ edit: r.results || b }), (err) => setNotice({ tone: 'error', text: err.message }))} /></span>}
                    {source === 'mine' && <span className="rounded-lg bg-white/90"><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: b })} /></span>}
                  </div>
                </div>
                <div className="mt-2 truncate text-sm font-semibold">{b.title}</div>
                <div className="flex items-center justify-between gap-2 text-xs text-ink-2"><span className="truncate">{b.author || b.category}</span>{source === 'mine' && <StatusBadge status={b.status === 'published' ? 'Published' : 'Draft'} />}</div>
              </div>
            ))}
          </div>
          {(shown?.total ?? 0) > 20 && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={20} total={shown.total} onPage={setPage} /></div>}
        </>
      )}
      {modal && 'edit' in modal && (
        <BookFormModal
          book={modal.edit}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={(text) => {
            setModal(null)
            setNotice({ tone: 'success', text })
            res.reload()
          }}
        />
      )}
      {modal?.del && (
        <ConfirmModal
          title="Delete book?"
          message={`"${modal.del.title}" will be deleted and removed from any package it is in.`}
          onConfirm={async () => {
            await request(`${BOOKS}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Book deleted.' })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Documents ================= */
const DOCS = '/api/admin/misc/documents/'

function UploadDocumentModal({ onClose, onSaved }) {
  const [title, setTitle] = useState('')
  const [pdf, setPdf] = useState(null)
  const [cover, setCover] = useState(null)
  const [categoryId, setCategoryId] = useState('')
  return (
    <FormModal
      title="Upload document"
      submitLabel="Upload"
      onClose={onClose}
      onSubmit={async () => {
        if (!title.trim()) throw new Error('Enter a document title.')
        if (!pdf) throw new Error('Choose the PDF file.')
        const body = new FormData()
        body.append('title', title.trim())
        body.append('pdf', pdf)
        if (cover) body.append('cover', cover)
        if (categoryId) body.append('category_id', categoryId)
        await request(`${DOCS}upload`, { method: 'POST', body })
        onSaved()
      }}
    >
      <Field label="Document title" required><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter document title" autoFocus /></Field>
      <label className="block cursor-pointer">
        <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { setPdf(e.target.files?.[0] || null); e.target.value = '' }} />
        <DropZone icon={FileText} title={pdf ? pdf.name : 'PDF file'} hint={pdf ? `${(pdf.size / 1048576).toFixed(1)} MB · click to change` : 'Up to 50 MB'} />
      </label>
      <Field label="Cover photo (optional)"><Input type="file" accept="image/*" className="pt-2" onChange={(e) => setCover(e.target.files?.[0] || null)} /></Field>
      <Field label="Category"><CategorySelect type="documents" value={categoryId} onChange={setCategoryId} noneLabel="— No category —" /></Field>
    </FormModal>
  )
}

export function DocumentsPage() {
  const [text, setText] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const q = useDebounced(text.trim().toLowerCase())
  const [page, setPage] = usePage(`${q}|${categoryId}`)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const res = useApi(DOCS)
  const { rows: cats } = useCategories('documents')
  const all = withIds(res.stale?.results).filter((d) => (!q || (d.title || '').toLowerCase().includes(q)) && (!categoryId || d.category_id === categoryId))
  const rows = all.slice((page - 1) * 20, page * 20)

  async function toggle(d) {
    try {
      await request(`${DOCS.replace(/\/$/, '')}/${d.id}/status`, { method: 'PUT', body: { status: d.status === 'inactive' ? 'active' : 'inactive' } })
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }

  return (
    <>
      <PageHeader preview={false} title="Documents" subtitle="PDF notes and files for students." actions={<Button icon={Upload} onClick={() => setModal('upload')}>Upload file</Button>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="documents" />
      <Toolbar>
        <SearchInput placeholder="Search documents…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-48" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} options={[{ value: '', label: 'All categories' }, ...cats.map((c) => ({ value: c.id, label: c.title }))]} />
      </Toolbar>
      <Table
        loading={res.loading && !res.stale}
        rows={rows}
        empty={q || categoryId ? 'No documents match.' : 'No documents yet. Upload a PDF.'}
        pagination={{ page, pageSize: 20, total: all.length, onPage: setPage }}
        columns={[
          {
            key: 'title',
            label: 'Title',
            render: (r) => (
              <div className="flex items-center gap-3">
                {r.cover_image ? <img src={r.cover_image} alt="" className="size-9 rounded-lg object-cover" /> : <div className="grid size-9 place-items-center rounded-lg bg-red-50 text-red-600"><FileText className="size-4" /></div>}
                <span className="font-semibold">{r.title}</span>
              </div>
            ),
          },
          { key: 'cat', label: 'Category', render: (r) => r.category_title || '—' },
          { key: 'date', label: 'Added', render: (r) => fmtDate(r.created_at) },
          { key: 'status', label: 'Status', render: (r) => <button type="button" onClick={() => toggle(r)} title="Click to switch"><StatusBadge status={r.status === 'inactive' ? 'Inactive' : 'Active'} /></button> },
          {
            key: 'a',
            label: 'Action',
            align: 'right',
            render: (r) => (
              <div className="flex justify-end">
                <a href={r.file_url} target="_blank" rel="noreferrer" aria-label="Open" title="Open" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"><Eye className="size-4" /></a>
                <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} />
              </div>
            ),
          },
        ]}
      />
      {modal === 'upload' && <UploadDocumentModal onClose={() => setModal(null)} onSaved={() => { setModal(null); setNotice({ tone: 'success', text: 'Document uploaded.' }); res.reload() }} />}
      {modal?.del && (
        <ConfirmModal
          title="Delete document?"
          message={`"${modal.del.title}" will be deleted and removed from any package it is in.`}
          onConfirm={async () => {
            await request(`${DOCS}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Document deleted.' })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Categories & subjects ================= */
const OTHER_TYPES = [
  { id: 'packages', label: 'Package categories', singular: 'category' },
  { id: 'documents', label: 'Document categories', singular: 'category' },
  { id: 'news', label: 'News', singular: 'news item' },
]
/*
 * Topics (/misc/topics) tag questions; instructions (/misc/instructions) are shown before a test starts.
 * Their PUT routes take the row id as a `rowId` query parameter, and the body model requires
 * `created_by` (which the backend writes as sent), so it is sent as the signed-in institute's id.
 */
function MiscListPanel({ kind }) {
  const user = useSession()
  const isTopic = kind === 'topics'
  const base = `/api/admin/misc/${kind}/`
  const res = useApi(base)
  const rows = (Array.isArray(res.stale) ? res.stale : []).map((r) => ({ ...r, id: idOf(r._id ?? r.id) }))
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const title = (r) => (isTopic ? r.topic : r.title) || 'Untitled'
  return (
    <Card title={isTopic ? 'Topics' : 'Test instructions'} actions={<Button size="sm" icon={Plus} onClick={() => setModal({ edit: null })}>{isTopic ? 'Add topic' : 'Add instructions'}</Button>}>
      <p className="mb-4 text-sm text-ink-2">{isTopic ? 'Tag questions with a topic to filter the question bank and the "Attach questions" picker by it.' : 'Instructions students read before a test starts. Pick one in a test\'s settings.'}</p>
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what={kind} />
      {!res.stale ? (
        <p className="py-6 text-center text-sm text-ink-2">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-2">Nothing here yet.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start justify-between gap-2 rounded-xl border border-line px-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{title(r)}</div>
                {!isTopic && r.code && <div className="line-clamp-2 text-xs text-ink-2">{r.code.replace(/<[^>]*>/g, ' ')}</div>}
              </div>
              <div className="flex shrink-0"><IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => setModal({ edit: r })} /><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} /></div>
            </div>
          ))}
        </div>
      )}
      {modal && 'edit' in modal && (
        <MiscItemModal
          isTopic={isTopic}
          row={modal.edit}
          onClose={() => setModal(null)}
          onSubmit={async (v) => {
            if (modal.edit) {
              await request(`${base}${modal.edit.id}`, { method: 'PUT', query: { rowId: modal.edit.id }, body: { ...v, created_by: user?.id || '' } })
            } else if (isTopic) {
              await request(base, { method: 'POST', body: { ...v, created_by: user?.id || '' } })
            } else {
              await request(base, { method: 'POST', body: v })
            }
            setModal(null)
            setNotice({ tone: 'success', text: 'Saved.' })
            res.reload()
          }}
        />
      )}
      {modal?.del && (
        <ConfirmModal
          title="Delete?"
          message={`"${title(modal.del)}" will be deleted.${isTopic ? ' Questions tagged with it lose the tag.' : ' Tests using it stop showing these instructions.'}`}
          onConfirm={async () => {
            await request(`${base}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </Card>
  )
}

function MiscItemModal({ isTopic, row, onClose, onSubmit }) {
  const [v, setV] = useState(() => (isTopic ? { topic: row?.topic || '' } : { title: row?.title || '', code: row?.code || '' }))
  return (
    <FormModal
      title={`${row ? 'Edit' : 'Add'} ${isTopic ? 'topic' : 'instructions'}`}
      size={isTopic ? 'sm' : 'lg'}
      onClose={onClose}
      onSubmit={async () => {
        if (!(isTopic ? v.topic : v.title).trim()) throw new Error('Enter a name.')
        await onSubmit(isTopic ? { topic: v.topic.trim() } : { title: v.title.trim(), code: v.code })
      }}
    >
      {isTopic ? (
        <Field label="Topic" required><Input value={v.topic} onChange={(e) => setV({ topic: e.target.value })} autoFocus placeholder="e.g. Kinematics" /></Field>
      ) : (
        <>
          <Field label="Title" required><Input value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} autoFocus placeholder="e.g. JEE Main instructions" /></Field>
          <Field label="Instructions"><RichText resetKey={row?.id || 'new'} value={v.code} onChange={(html) => setV((p) => ({ ...p, code: html }))} minRows={8} placeholder="1. The test has 90 questions…" /></Field>
        </>
      )}
    </FormModal>
  )
}

const SORTS = { new: 'Newest first', old: 'Oldest first', az: 'A → Z', za: 'Z → A' }
const sortRows = (rows, sort) =>
  [...rows].sort((a, b) =>
    sort === 'az' ? a.title.localeCompare(b.title) : sort === 'za' ? b.title.localeCompare(a.title) : sort === 'old' ? String(a.id).localeCompare(String(b.id)) : String(b.id).localeCompare(String(a.id)),
  )

/** Add-in-place input row. */
function AddRow({ placeholder, onAdd }) {
  const [v, setV] = useState('')
  const [busy, setBusy] = useState(false)
  async function go() {
    if (!v.trim()) return
    setBusy(true)
    try {
      await onAdd(v.trim())
      setV('')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go() }}>
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
      <Button icon={Plus} type="submit" disabled={busy || !v.trim()}>Add</Button>
    </form>
  )
}

/** One category row with rename / on-off / delete. */
function CategoryItem({ row, onChanged, onError, onDelete, icon: Icon = FolderOpen, extra }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(row.title)
  const active = truthyStatus(row.status)
  const put = async (body) => {
    try {
      await request(`${CAT}/${row.id}`, { method: 'PUT', body })
      onChanged()
    } catch (err) {
      onError(err.message)
    }
  }
  return (
    <div className={cx('flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2', !active && 'opacity-60')}>
      {editing ? (
        <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); setEditing(false); if (title.trim() && title.trim() !== row.title) put({ title: title.trim() }) }}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus className="h-8" />
          <Button size="sm" type="submit">Save</Button>
        </form>
      ) : (
        <span className="flex min-w-0 items-center gap-2.5 text-sm font-semibold"><Icon className="size-4 shrink-0 text-brand" /><span className="truncate">{row.title}</span>{!active && <Badge>Off</Badge>}</span>
      )}
      <div className="flex shrink-0 items-center">
        {extra}
        <button type="button" onClick={() => put({ status: active ? '0' : '1' })} className="rounded-md px-1.5 text-xs font-semibold text-ink-2 hover:text-brand">{active ? 'Turn off' : 'Turn on'}</button>
        {!editing && <IconButton icon={Pencil} label="Rename" tone="brand" onClick={() => setEditing(true)} />}
        <IconButton icon={Trash2} label="Delete" tone="danger" onClick={onDelete} />
      </div>
    </div>
  )
}

export function CategoriesPage() {
  const res = useApi(`${CAT}/`)
  const all = withIds(res.stale?.results)
  const [tab, setTab] = useState('course')
  const [sel, setSel] = useState('')
  const [filter, setFilter] = useState('All')
  const [sort, setSort] = useState('az')
  const [notice, setNotice] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const ofType = (t) => all.filter((r) => r.category_type === t)
  const courses = sortRows(ofType('course'), sort).filter((c) => filter === 'All' || (filter === 'Active') === truthyStatus(c.status))
  const subjects = ofType('subjects')
  const current = courses.find((c) => c.id === sel) || courses[0]
  const courseSubjects = sortRows(subjects.filter((s) => current && idOf(s.course_id) === current.id), sort)
  const unlinked = sortRows(subjects.filter((s) => !s.course_id || !ofType('course').some((c) => c.id === idOf(s.course_id))), sort)
  const fail = (text) => setNotice({ tone: 'error', text })
  const add = (title, category_type, extra = {}) =>
    request(CAT, { method: 'POST', body: { title, category_type, status: '1', ...extra } }).then(res.reload, (err) => fail(err.message))
  const del = (row, what) => setConfirm({ row, what })

  return (
    <>
      <PageHeader preview={false} title="Categories & subjects" subtitle="Courses and their subjects, used by tests, questions, books and documents." />
      <Tabs tabs={[{ id: 'course', label: 'Courses & subjects' }, { id: 'topics', label: 'Topics' }, { id: 'instructions', label: 'Instructions' }, ...OTHER_TYPES.map((t) => ({ id: t.id, label: t.label, count: ofType(t.id).length }))]} value={tab} onChange={setTab} className="mb-4" />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="categories" />
      {tab === 'course' ? (
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <Card title="Courses">
            <div className="mb-3"><AddRow placeholder="Add a course…" onAdd={(t) => add(t, 'course')} /></div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <Segmented options={['All', 'Active', 'Inactive']} value={filter} onChange={setFilter} />
              <Select className="h-9 w-32 text-xs" value={sort} onChange={(e) => setSort(e.target.value)} options={Object.entries(SORTS).map(([value, label]) => ({ value, label }))} />
            </div>
            {!res.stale ? (
              <div className="py-8 text-center text-sm text-ink-2">Loading…</div>
            ) : courses.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink-2">No courses yet.</div>
            ) : (
              <ul className="grid gap-1">
                {courses.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => setSel(c.id)} className={cx('flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition', current?.id === c.id ? 'bg-brand-soft font-semibold text-brand' : 'hover:bg-page')}>
                      <span className="flex items-center gap-2.5"><Tags className="size-4" />{c.title}</span>
                      {truthyStatus(c.status) ? <Badge tone="blue">{subjects.filter((s) => idOf(s.course_id) === c.id).length}</Badge> : <Badge>Inactive</Badge>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <div className="grid content-start gap-5">
            {current && (
              <Card title={`${current.title} — subjects`}>
                <div className="mb-3"><CategoryItem row={current} icon={Tags} onChanged={res.reload} onError={fail} onDelete={() => del(current, 'course')} /></div>
                <div className="mb-4"><AddRow placeholder="Add a subject to this course…" onAdd={(t) => add(t, 'subjects', { course_id: current.id })} /></div>
                {courseSubjects.length === 0 ? (
                  <p className="py-4 text-center text-sm text-ink-2">No subjects in this course yet.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">{courseSubjects.map((s) => <CategoryItem key={s.id} row={s} onChanged={res.reload} onError={fail} onDelete={() => del(s, 'subject')} />)}</div>
                )}
              </Card>
            )}
            <Card title="Subjects not in a course">
              <div className="mb-4"><AddRow placeholder="Add a subject…" onAdd={(t) => add(t, 'subjects')} /></div>
              {unlinked.length === 0 ? (
                <p className="py-2 text-center text-sm text-ink-2">Every subject belongs to a course.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {unlinked.map((s) => (
                    <CategoryItem
                      key={s.id}
                      row={s}
                      onChanged={res.reload}
                      onError={fail}
                      onDelete={() => del(s, 'subject')}
                      extra={
                        courses.length > 0 && (
                          <select aria-label="Move to course" className="mr-1 h-7 rounded-md border border-line bg-white px-1 text-xs" value="" onChange={(e) => e.target.value && request(`${CAT}/${s.id}`, { method: 'PUT', body: { course_id: e.target.value } }).then(res.reload, (err) => fail(err.message))}>
                            <option value="">Move to…</option>
                            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                          </select>
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : tab === 'topics' || tab === 'instructions' ? (
        <MiscListPanel key={tab} kind={tab} />
      ) : (
        <Card title={OTHER_TYPES.find((t) => t.id === tab).label}>
          <div className="mb-4 max-w-md"><AddRow placeholder={`Add a ${OTHER_TYPES.find((t) => t.id === tab).singular}…`} onAdd={(t) => add(t, tab)} /></div>
          {ofType(tab).length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-2">Nothing here yet.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{sortRows(ofType(tab), sort).map((r) => <CategoryItem key={r.id} row={r} onChanged={res.reload} onError={fail} onDelete={() => del(r, OTHER_TYPES.find((t) => t.id === tab).singular)} />)}</div>
          )}
        </Card>
      )}
      {confirm && (
        <ConfirmModal
          title={`Delete ${confirm.what}?`}
          message={`"${confirm.row.title}" will be deleted. Tests, questions and files that use it keep working but lose the label. To hide it from pick lists without deleting, turn it off instead.`}
          onConfirm={async () => {
            await request(`${CAT}/${confirm.row.id}`, { method: 'DELETE' })
            setConfirm(null)
            res.reload()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}
