import {
  BookOpen,
  ClipboardList,
  Download,
  Eye,
  FileUp,
  GraduationCap,
  Package,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { download, request } from '../api/client'
import ScoreBar from '../components/ScoreBar'
import { useApi } from '../api/useApi'
import { ConfirmModal } from '../components/dialogs'
import { accessText, createdAt, fmtDate, idOf, plural, toDate } from '../lib/format'
import {
  Avatar,
  Badge,
  Button,
  Card,
  DropZone,
  EmptyState,
  Field,
  IconButton,
  InfoList,
  Input,
  Modal,
  Notice,
  PageHeader,
  Person,
  SearchInput,
  Select,
  StatCard,
  StatGrid,
  StatusBadge,
  Table,
  Tabs,
  Toolbar,
  useToggle,
} from '../components/ui'


/* ================= Students: API helpers =================
 * Backend: backend/app/controllers/admin/studentController.py (mounted at /api/admin/students)
 *   GET    /                    ?page&limit&search&class_id  → {results, total}
 *   POST   /                    create        PUT /{id} update      DELETE /{id}
 *   POST   /delete-multiple     {ids}         GET /{id} detail (with my_test_package / my_tests)
 *   GET    /export              xlsx          POST /import  multipart "file" (.csv / .xlsx)
 *   POST   /{id}/packages {package_id}        DELETE /{id}/packages/{package_id}
 *   POST   /{id}/tests    {test_id}           DELETE /{id}/tests/{test_id}
 * Courses / subjects for the class + subject pickers: /api/admin/misc/courses/, /api/admin/misc/subjects/
 */
const STUDENTS_API = '/api/admin/students/'
const PAGE_SIZE = 20

const fullName = (s) => [s?.firstname, s?.lastname].filter(Boolean).join(' ').trim() || s?.email || 'Unnamed student'
const isActive = (s) => String(s?.status ?? 1) !== '0'

/** The institute's courses ("classes") and subjects, for filters and the student form. */
function useCatalog() {
  const courses = useApi('/api/admin/misc/courses/')
  const subjects = useApi('/api/admin/misc/subjects/')
  return useMemo(() => {
    const rows = (res) =>
      (res.stale?.results ?? []).map((c) => ({ id: idOf(c._id ?? c.id), title: c.title || c.name || 'Untitled', courseId: idOf(c.course_id) }))
    const courseList = rows(courses)
    const subjectList = rows(subjects)
    const titles = Object.fromEntries([...courseList, ...subjectList].map((c) => [c.id, c.title]))
    return { courses: courseList, subjects: subjectList, title: (id) => (id ? titles[idOf(id)] : undefined) }
  }, [courses, subjects])
}

/* ================= Shared dialogs ================= */

/** Add / edit a student. `student` is null for a new one. Mount it only while open so its fields start fresh. */
function StudentFormModal({ student, catalog, onClose, onSaved }) {
  const editing = !!student
  const [form, setForm] = useState(() => ({
    firstname: student?.firstname ?? '',
    lastname: student?.lastname ?? '',
    email: student?.email ?? '',
    mobile: student?.mobile ?? '',
    password: '',
    status: isActive(student) ? '1' : '0',
    class_id: idOf(student?.class_id),
    subject_id: idOf(student?.subject_id),
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // Subjects of the chosen course, plus ones not tied to any course.
  const subjects = catalog.subjects.filter((s) => !s.courseId || !form.class_id || s.courseId === form.class_id || s.id === form.subject_id)

  async function save(e) {
    e.preventDefault()
    const firstname = form.firstname.trim()
    const email = form.email.trim()
    const mobile = String(form.mobile).trim()
    if (!firstname || !email || !mobile) return setError('First name, email and mobile are required.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.')
    if (form.password && form.password.length < 6) return setError('Password must be at least 6 characters.')

    const body = {
      firstname,
      lastname: form.lastname.trim(),
      email,
      mobile,
      status: Number(form.status),
      class_id: form.class_id || '',
      subject_id: form.subject_id || '',
    }
    if (form.password) body.password = form.password

    setBusy(true)
    setError('')
    try {
      if (editing) await request(`${STUDENTS_API}${idOf(student._id)}`, { method: 'PUT', body })
      else await request(STUDENTS_API, { method: 'POST', body })
      onSaved(editing ? 'Student updated.' : `${firstname} was added.`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title={editing ? 'Edit student' : 'Add student'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button icon={Save} type="submit" form="student-form" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      }
    >
      <form id="student-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
        {error && <Notice tone="error" className="sm:col-span-2">{error}</Notice>}
        <Field label="First name" required><Input value={form.firstname} onChange={set('firstname')} placeholder="Priya" autoFocus /></Field>
        <Field label="Last name"><Input value={form.lastname} onChange={set('lastname')} placeholder="Sharma" /></Field>
        <Field label="Email" required><Input type="email" value={form.email} onChange={set('email')} placeholder="student@example.com" autoComplete="off" /></Field>
        <Field label="Mobile" required><Input type="tel" value={form.mobile} onChange={set('mobile')} placeholder="98765 43210" /></Field>
        <Field
          label={editing ? 'New password' : 'Password'}
          hint={editing ? 'Leave blank to keep the current password.' : "Optional. The student can't log in until a password is set."}
        >
          <Input type="password" value={form.password} onChange={set('password')} placeholder="At least 6 characters" autoComplete="new-password" />
        </Field>
        <Field label="Status">
          <Select value={form.status} onChange={set('status')} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]} />
        </Field>
        <Field label="Course">
          <Select
            value={form.class_id}
            onChange={(e) => setForm((f) => ({ ...f, class_id: e.target.value }))}
            options={[{ value: '', label: 'No course' }, ...catalog.courses.map((c) => ({ value: c.id, label: c.title }))]}
          />
        </Field>
        <Field label="Subject">
          <Select value={form.subject_id} onChange={set('subject_id')} options={[{ value: '', label: 'No subject' }, ...subjects.map((s) => ({ value: s.id, label: s.title }))]} />
        </Field>
      </form>
    </Modal>
  )
}

const SAMPLE_CSV =
  'firstname,lastname,email,mobile,course,subject,status\nAarav,Sharma,aarav@example.com,9876543210,Class 10,Maths,active\nPriya,Verma,priya@example.com,9123456780,,,inactive\n'

function ImportModal({ onClose, onImported }) {
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  function sample() {
    const href = URL.createObjectURL(new Blob([SAMPLE_CSV], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = href
    a.download = 'students-sample.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }

  async function upload() {
    if (!file) return setError('Choose a .csv or .xlsx file first.')
    const body = new FormData()
    body.append('file', file)
    setBusy(true)
    setError('')
    try {
      const res = await request(`${STUDENTS_API}import`, { method: 'POST', body })
      setResult(res)
      setFile(null)
      if (res?.inserted) onImported()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title="Import from CSV / Excel"
      size="lg"
      footer={
        <>
          <Button variant="secondary" icon={Download} onClick={sample}>Download sample CSV</Button>
          <Button icon={Upload} onClick={upload} disabled={busy || !file}>{busy ? 'Importing…' : 'Import'}</Button>
        </>
      }
    >
      {error && <Notice tone="error" className="mb-4">{error}</Notice>}
      {result && (
        <Notice tone={result.errors?.length && !result.inserted ? 'error' : 'success'} className="mb-4" onClose={() => setResult(null)}>
          {[
            `Imported ${plural(result.inserted || 0, 'student')}.`,
            result.skipped ? `Skipped ${result.skipped}.` : '',
            result.created?.length ? `\nAdded to your catalogue: ${result.created.join(', ')}.` : '',
            result.errors?.length ? `\n${result.errors.slice(0, 8).join('\n')}${result.errors.length > 8 ? `\n…and ${result.errors.length - 8} more` : ''}` : '',
          ].join(' ')}
        </Notice>
      )}
      <label className="block cursor-pointer">
        <input
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          onChange={(e) => {
            setFile(e.target.files?.[0] || null)
            setError('')
            e.target.value = ''
          }}
        />
        <DropZone icon={FileUp} title={file ? file.name : 'Choose a .csv or .xlsx file'} hint={file ? `${(file.size / 1024).toFixed(1)} KB · click to choose another` : 'Click to browse.'} />
      </label>
      <h3 className="mt-5 mb-2 text-sm font-bold">Columns</h3>
      <Table
        footer={false}
        rows={[
          { id: 1, c: 'firstname', r: 'Yes', w: 'First name' },
          { id: 2, c: 'lastname', r: 'Yes (may be empty)', w: 'Last name' },
          { id: 3, c: 'email', r: 'Yes', w: 'Login email, must be unique' },
          { id: 4, c: 'mobile', r: 'Yes', w: 'Mobile number' },
          { id: 5, c: 'course', r: 'No', w: 'Course name, created if missing' },
          { id: 6, c: 'subject', r: 'No', w: 'Subject name, created if missing' },
          { id: 7, c: 'status', r: 'No', w: 'active or inactive' },
        ]}
        columns={[
          { key: 'c', label: 'Column', render: (r) => <code className="rounded bg-page px-1.5 py-0.5 text-xs">{r.c}</code> },
          { key: 'r', label: 'Required' },
          { key: 'w', label: 'What goes in it' },
        ]}
      />
    </Modal>
  )
}

/* ================= Students list ================= */
export function StudentsPage() {
  const catalog = useCatalog()
  const [page, setPage] = useState(1)
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [classId, setClassId] = useState('')
  const [selected, setSelected] = useState([])
  const [form, setForm] = useState(null) // null = closed, { student } = open (student null for new)
  const [confirm, setConfirm] = useState(null) // { ids, name }
  const [importOpen, setImport] = useToggle()
  const [notice, setNotice] = useState(null) // { tone, text }
  const [exporting, setExporting] = useState(false)

  // Search as you type, after a short pause.
  useEffect(() => {
    const q = searchText.trim()
    if (q === search) return undefined
    const t = setTimeout(() => {
      setSearch(q)
      setPage(1)
      setSelected([])
    }, 300)
    return () => clearTimeout(t)
  }, [searchText, search])

  const list = useApi(STUDENTS_API, { page, limit: PAGE_SIZE, search, class_id: classId })
  const overall = useApi(STUDENTS_API, { limit: 1 }) // whole-institute total for the stat card
  const shown = list.data ?? list.stale
  const total = shown?.total ?? 0
  const rows = (shown?.results ?? []).map((s) => ({ ...s, id: idOf(s._id) }))
  const filtered = !!(search || classId)

  const reloadAll = () => {
    list.reload()
    overall.reload()
  }

  async function doDelete(ids) {
    if (ids.length === 1) await request(`${STUDENTS_API}${ids[0]}`, { method: 'DELETE' })
    else await request(`${STUDENTS_API}delete-multiple`, { method: 'POST', body: { ids } })
    setConfirm(null)
    setSelected((sel) => sel.filter((id) => !ids.includes(id)))
    setNotice({ tone: 'success', text: ids.length === 1 ? 'Student deleted.' : `${plural(ids.length, 'student')} deleted.` })
    // Deleted the whole last page → step back one page.
    if (page > 1 && rows.every((r) => ids.includes(r.id))) setPage(page - 1)
    reloadAll()
  }

  async function doExport() {
    setExporting(true)
    try {
      await download(`${STUDENTS_API}export`, { query: { search }, filename: 'students.xlsx' })
    } catch (err) {
      setNotice({ tone: 'error', text: err.message || 'Could not export students.' })
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        preview={false}
        title="Students"
        subtitle="Everyone enrolled at your institute."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={doExport} disabled={exporting}>{exporting ? 'Exporting…' : 'Export'}</Button>
            <Button variant="secondary" icon={FileUp} onClick={() => setImport(true)}>Import</Button>
            <Button icon={UserPlus} onClick={() => setForm({ student: null })}>Add student</Button>
          </>
        }
      />
      <StatGrid>
        <StatCard icon={Users} label="Total students" value={overall.stale ? (overall.stale.total ?? 0).toLocaleString() : '…'} />
        <StatCard icon={Users} label={filtered ? 'Matching filters' : 'On this page'} value={shown ? (filtered ? total : rows.length).toLocaleString() : '…'} tone="green" />
        <StatCard icon={GraduationCap} label="Courses" value={catalog.courses.length.toLocaleString()} tone="purple" />
        <StatCard icon={BookOpen} label="Subjects" value={catalog.subjects.length.toLocaleString()} tone="amber" />
      </StatGrid>

      {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)} className="mb-4">{notice.text}</Notice>}
      {list.error && (
        <Notice tone="error" className="mb-4">
          {accessText(list.error, 'students')}{' '}
          {list.error.status !== 403 && <button type="button" className="font-semibold underline" onClick={list.reload}>Try again</button>}
        </Notice>
      )}

      <Toolbar>
        <SearchInput placeholder="Search by name, email or mobile" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        <Select
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value)
            setPage(1)
            setSelected([])
          }}
          options={[{ value: '', label: 'All courses' }, ...catalog.courses.map((c) => ({ value: c.id, label: c.title }))]}
          className="sm:w-52"
        />
        {filtered && (
          <Button variant="ghost" onClick={() => { setSearchText(''); setSearch(''); setClassId(''); setPage(1); setSelected([]) }}>Reset</Button>
        )}
        {selected.length > 0 && (
          <div className="flex items-center gap-2 sm:ml-auto">
            <span className="text-sm font-semibold text-ink-2">{selected.length} selected</span>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirm({ ids: selected })}>Delete selected</Button>
          </div>
        )}
      </Toolbar>

      <Table
        selectable
        selected={selected}
        onSelect={setSelected}
        loading={list.loading}
        rows={rows}
        empty={filtered ? 'No students match your search.' : 'No students yet. Add one, or import a CSV / Excel file.'}
        pagination={{ page, pageSize: PAGE_SIZE, total, onPage: setPage }}
        columns={[
          { key: 'name', label: 'Student', render: (r) => <Link to={`/students/${r.id}`}><Person name={fullName(r)} sub={r.email} /></Link> },
          { key: 'mobile', label: 'Mobile', render: (r) => r.mobile || '—' },
          { key: 'course', label: 'Course', render: (r) => catalog.title(r.class_id) || '—' },
          { key: 'packages', label: 'Packages', render: (r) => <Badge tone={r.package_count ? 'blue' : 'gray'}>{r.package_count ?? 0}</Badge> },
          { key: 'joined', label: 'Joined', render: (r) => fmtDate(createdAt(r.id)) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={isActive(r) ? 'Active' : 'Inactive'} /> },
          {
            key: 'a',
            label: '',
            align: 'right',
            render: (r) => (
              <div className="flex justify-end">
                <Link to={`/students/${r.id}`} aria-label="View" title="View" className="grid size-8 place-items-center rounded-lg text-ink-2 transition hover:bg-brand-soft hover:text-brand"><Eye className="size-4" /></Link>
                <IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => setForm({ student: r })} />
                <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setConfirm({ ids: [r.id], name: fullName(r) })} />
              </div>
            ),
          },
        ]}
      />

      {form && (
        <StudentFormModal
          student={form.student}
          catalog={catalog}
          onClose={() => setForm(null)}
          onSaved={(text) => {
            setForm(null)
            setNotice({ tone: 'success', text })
            if (!form.student) setPage(1) // newest students are listed first
            reloadAll()
          }}
        />
      )}
      {confirm && (
        <ConfirmModal
          title={confirm.ids.length === 1 ? 'Delete student?' : `Delete ${confirm.ids.length} students?`}
          message={`${confirm.name || plural(confirm.ids.length, 'student')} will be removed permanently, along with their package and test access. This can't be undone.`}
          onConfirm={() => doDelete(confirm.ids)}
          onClose={() => setConfirm(null)}
        />
      )}
      {importOpen && <ImportModal onClose={() => setImport(false)} onImported={() => { setPage(1); reloadAll() }} />}
    </>
  )
}

/* ================= Student detail ================= */

/** Search-and-assign picker for packages (kind "package") or tests (kind "test"). */
function AssignModal({ kind, studentId, assignedIds, onAssigned, onClose }) {
  const isPkg = kind === 'package'
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const q = text.trim()
    if (q === search) return undefined
    const t = setTimeout(() => {
      setSearch(q)
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [text, search])

  const res = useApi(isPkg ? '/api/admin/packages/' : '/api/admin/tests/', { page, size: 10, search })
  const shown = res.data ?? res.stale
  const items = shown?.data ?? []
  const total = shown?.total ?? 0

  async function assign(id) {
    setBusyId(id)
    setError('')
    try {
      await request(`${STUDENTS_API}${studentId}/${isPkg ? 'packages' : 'tests'}`, { method: 'POST', body: isPkg ? { package_id: id } : { test_id: id } })
      onAssigned()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Modal open onClose={onClose} title={isPkg ? 'Assign package' : 'Assign test'} size="lg">
      <Toolbar>
        <SearchInput placeholder={isPkg ? 'Search packages…' : 'Search tests…'} value={text} onChange={(e) => setText(e.target.value)} className="sm:max-w-none" autoFocus />
      </Toolbar>
      {error && <Notice tone="error" className="mb-3">{error}</Notice>}
      {res.error && <Notice tone="error" className="mb-3">{accessText(res.error, isPkg ? 'packages' : 'tests')}</Notice>}
      <Table
        loading={res.loading}
        rows={items.map((it) => ({ ...it, id: idOf(it._id) }))}
        empty={`No ${kind}s found.`}
        pagination={{ page, pageSize: 10, total, onPage: setPage }}
        columns={[
          { key: 'name', label: isPkg ? 'Package' : 'Test', render: (r) => <span className="font-semibold">{(isPkg ? r.name : r.test_name) || 'Untitled'}</span> },
          isPkg
            ? { key: 'facts', label: 'Details', render: (r) => [Number(r.price) ? `₹${Number(r.price).toLocaleString()}` : 'Free', plural((r.tests || []).length || r.test_count || 0, 'test'), r.validity_days ? `${r.validity_days} days` : ''].filter(Boolean).join(' · ') }
            : { key: 'facts', label: 'Details', render: (r) => [plural(r.total_qs ?? (r.questions || []).length, 'question'), r.time_limit ? `${r.time_limit} min` : ''].filter(Boolean).join(' · ') },
          { key: 'st', label: 'Status', render: (r) => (r.status === 'draft' ? <Badge tone="gray">Draft</Badge> : <Badge tone="green">Published</Badge>) },
          {
            key: 'a',
            label: 'Action',
            align: 'right',
            render: (r) =>
              assignedIds.has(r.id) ? (
                <Badge tone="green">Assigned</Badge>
              ) : (
                <Button size="sm" onClick={() => assign(r.id)} disabled={!!busyId}>{busyId === r.id ? 'Assigning…' : 'Assign'}</Button>
              ),
          },
        ]}
      />
    </Modal>
  )
}

export function StudentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const catalog = useCatalog()
  const st = useApi(`${STUDENTS_API}${id}`)
  const reports = useApi('/api/admin/reports/', { student_id: id, size: 100 })
  const attendance = useApi(`/api/admin/attendance/students/${id}`)
  const [tab, setTab] = useState('packages')
  const [modal, setModal] = useState(null) // 'edit' | 'delete' | 'package' | 'test'
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)

  const latest = st.data?.results ?? st.stale?.results
  const s = latest && idOf(latest._id) === id ? latest : null

  if (!s) {
    if (st.error)
      return (
        <>
          <PageHeader preview={false} title="Student" back={{ to: '/students', label: 'Students' }} />
          <EmptyState
            icon={Users}
            title={st.error.status === 404 ? 'Student not found' : 'Could not load this student'}
            text={st.error.status === 404 ? 'They may have been deleted.' : accessText(st.error, 'this student')}
            action={st.error.status === 404 ? <Button to="/students">Back to students</Button> : <Button onClick={st.reload}>Try again</Button>}
          />
        </>
      )
    return (
      <>
        <PageHeader preview={false} title="Loading…" back={{ to: '/students', label: 'Students' }} />
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading student…</div></Card>
      </>
    )
  }

  const name = fullName(s)
  const active = isActive(s)
  const packages = s.my_test_package || []
  const directTests = s.my_tests || []
  const reportsHidden = reports.error?.status === 403
  const attempts = reports.data?.data ?? reports.stale?.data ?? []
  const attemptsTotal = reports.data?.total ?? reports.stale?.total ?? attempts.length
  const att = attendance.data ?? attendance.stale
  const attendanceHidden = attendance.error?.status === 403
  const currentTab = (reportsHidden && tab === 'reports') || (attendanceHidden && tab === 'attendance') ? 'packages' : tab

  const ok = (text) => {
    setNotice({ tone: 'success', text })
    st.reload()
  }
  const fail = (err) => setNotice({ tone: 'error', text: err.message })

  async function toggleStatus() {
    setBusy(true)
    try {
      await request(`${STUDENTS_API}${id}`, { method: 'PUT', body: { status: active ? 0 : 1 } })
      ok(active ? `${name} was deactivated.` : `${name} was activated.`)
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  async function removeAccess(kind, itemId) {
    try {
      await request(`${STUDENTS_API}${id}/${kind === 'package' ? 'packages' : 'tests'}/${itemId}`, { method: 'DELETE' })
      ok(kind === 'package' ? 'Package removed.' : 'Test removed.')
    } catch (err) {
      fail(err)
    }
  }

  return (
    <>
      <PageHeader
        preview={false}
        title={name}
        back={{ to: '/students', label: 'Students' }}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setModal('edit')}>Edit</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setModal('delete')}>Delete student</Button>
          </>
        }
      />
      {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)} className="mb-4">{notice.text}</Notice>}
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <Card>
          <div className="mb-5 flex flex-col items-center text-center">
            <Avatar name={name} size="lg" />
            <div className="mt-3 text-lg font-bold">{name}</div>
            <div className="text-sm break-all text-ink-2">{s.email || '—'}</div>
            <div className="mt-2"><StatusBadge status={active ? 'Active' : 'Inactive'} /></div>
          </div>
          <InfoList
            items={[
              ['Mobile', s.mobile || '—'],
              ['Course', catalog.title(s.class_id) || '—'],
              ['Subject', catalog.title(s.subject_id) || '—'],
              ['Joined', fmtDate(toDate(s.created_at) || createdAt(id))],
              ...(reportsHidden ? [] : [['Tests taken', reports.stale ? attemptsTotal.toLocaleString() : '…']]),
            ]}
          />
          <Button variant="secondary" className="mt-5 w-full" onClick={toggleStatus} disabled={busy}>
            {busy ? 'Saving…' : active ? 'Deactivate' : 'Activate'}
          </Button>
        </Card>

        <div className="min-w-0">
          <Tabs
            tabs={[
              { id: 'packages', label: 'Packages', count: packages.length },
              { id: 'tests', label: 'Direct tests', count: directTests.length },
              ...(reportsHidden ? [] : [{ id: 'reports', label: 'Reports', count: reports.stale ? attemptsTotal : null }]),
              ...(attendanceHidden ? [] : [{ id: 'attendance', label: 'Attendance', count: att ? (att.percentage != null ? `${att.percentage}%` : att.marked_total) : null }]),
            ]}
            value={currentTab}
            onChange={setTab}
            className="mb-4"
          />

          {currentTab === 'packages' && (
            <Card title="Enrolled packages" actions={<Button size="sm" icon={Plus} onClick={() => setModal('package')}>Assign package</Button>}>
              {packages.length === 0 ? (
                <EmptyState icon={Package} title="No packages yet" text="Assign a package to give this student access to its tests." />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {packages.map((p) => {
                    const pid = idOf(p.test_package_id)
                    const joined = toDate(p.join_date)
                    const until = joined && p.validity_days ? new Date(joined.getTime() + Number(p.validity_days) * 86400000) : null
                    return (
                      <div key={pid} className="flex items-center gap-3 rounded-xl border border-line p-3">
                        {p.cover_image ? (
                          <img src={p.cover_image} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <div className="size-12 shrink-0 rounded-lg bg-linear-135 from-brand-light via-brand to-brand-dark" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">{p.exists === false ? 'Deleted package' : p.name || 'Untitled package'}</div>
                          <div className="text-xs text-ink-2">
                            {p.exists === false
                              ? 'This package no longer exists.'
                              : [p.test_count != null && plural(p.test_count, 'test'), until ? `${until < new Date() ? 'Expired' : 'Valid till'} ${fmtDate(until)}` : `Since ${fmtDate(joined)}`].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => removeAccess('package', pid)} />
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          )}

          {currentTab === 'tests' && (
            <Card title="Directly assigned tests" padded={false} actions={<Button size="sm" icon={Plus} onClick={() => setModal('test')}>Assign test</Button>}>
              {directTests.length === 0 ? (
                <div className="p-5"><EmptyState icon={ClipboardList} title="No direct tests" text="Tests assigned here are available to the student outside any package." /></div>
              ) : (
                <div className="p-3">
                  <Table
                    footer={false}
                    rows={directTests.map((t) => ({ ...t, id: idOf(t.test_id) }))}
                    columns={[
                      { key: 'name', label: 'Test', render: (r) => <span className="font-semibold">{r.exists === false ? 'Deleted test' : r.name || 'Untitled test'}</span> },
                      { key: 'time', label: 'Duration', render: (r) => (r.time_limit ? `${r.time_limit} min` : '—') },
                      { key: 'join', label: 'Assigned', render: (r) => fmtDate(toDate(r.join_date)) },
                      { key: 'a', label: '', align: 'right', render: (r) => <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => removeAccess('test', r.id)} /> },
                    ]}
                  />
                </div>
              )}
            </Card>
          )}

          {currentTab === 'attendance' && (
            <>
              {attendance.error && <Notice tone="error" className="mb-3">{accessText(attendance.error, 'attendance')}</Notice>}
              {att && (
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[['Present', att.counts?.present ?? 0, 'text-green-600'], ['Late', att.counts?.late ?? 0, 'text-amber-600'], ['Absent', att.counts?.absent ?? 0, 'text-red-600'], ['Attendance', att.percentage != null ? `${att.percentage}%` : '—', 'text-ink']].map(([k, v, c]) => (
                    <div key={k} className="rounded-xl border border-line bg-white p-3 text-center"><div className={`text-lg font-bold ${c}`}>{v}</div><div className="text-xs text-ink-2">{k}</div></div>
                  ))}
                </div>
              )}
              <Table
                footer={false}
                loading={attendance.loading && !att}
                empty="No attendance marked for this student yet."
                rows={(att?.history || []).map((h) => ({ ...h, id: h.session_id }))}
                columns={[
                  { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
                  { key: 'title', label: 'Batch / session', render: (r) => <Link to={`/attendance/${r.session_id}`} className="font-semibold hover:text-brand">{r.title || 'Session'}</Link> },
                  { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'present' ? 'green' : r.status === 'late' ? 'amber' : 'red'}>{r.status ? r.status[0].toUpperCase() + r.status.slice(1) : '—'}</Badge> },
                ]}
              />
              <p className="mt-2 text-xs text-ink-2">Late counts as present in the attendance %.</p>
            </>
          )}
          {currentTab === 'reports' && (
            <>
              {reports.error && <Notice tone="error" className="mb-3">{accessText(reports.error, 'test reports')}</Notice>}
              <Table
                footer={false}
                loading={reports.loading && !reports.stale}
                empty="No tests taken yet. Attempts show up here once the student starts a test."
                rows={attempts.map((a) => ({ ...a, id: idOf(a._id) }))}
                columns={[
                  { key: 'name', label: 'Test', render: (r) => <Link to={`/reports/${r.id}`} className="font-semibold hover:text-brand">{r.test_name || 'Untitled test'}</Link> },
                  {
                    key: 'score',
                    label: 'Score',
                    render: (r) =>
                      r.status === 'submitted' && r.max_score ? <ScoreBar pct={Math.max(0, Math.min(100, Math.round((r.score / r.max_score) * 100)))} /> : <span className="text-ink-2">—</span>,
                  },
                  { key: 'cws', label: 'Correct / wrong / skipped', render: (r) => (r.status === 'submitted' ? `${r.correct ?? 0} / ${r.wrong ?? 0} / ${r.skipped ?? 0}` : '—') },
                  { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'submitted' ? 'green' : 'amber'}>{r.status === 'submitted' ? 'Submitted' : 'In progress'}</Badge> },
                  { key: 'date', label: 'Date', render: (r) => fmtDate(toDate(r.submitted_at || r.started_at)) },
                ]}
              />
              {attemptsTotal > attempts.length && <p className="mt-2 text-right text-xs text-ink-2">Latest {attempts.length} of {attemptsTotal} shown.</p>}
            </>
          )}
        </div>
      </div>

      {modal === 'edit' && (
        <StudentFormModal
          student={s}
          catalog={catalog}
          onClose={() => setModal(null)}
          onSaved={(text) => {
            setModal(null)
            ok(text)
          }}
        />
      )}
      {modal === 'delete' && (
        <ConfirmModal
          title="Delete student?"
          message={`${name} will be removed permanently, along with their package and test access. This can't be undone.`}
          onConfirm={async () => {
            await request(`${STUDENTS_API}${id}`, { method: 'DELETE' })
            navigate('/students', { replace: true })
          }}
          onClose={() => setModal(null)}
        />
      )}
      {(modal === 'package' || modal === 'test') && (
        <AssignModal
          kind={modal}
          studentId={id}
          assignedIds={new Set(modal === 'package' ? packages.map((p) => idOf(p.test_package_id)) : directTests.map((t) => idOf(t.test_id)))}
          onAssigned={() => ok(modal === 'package' ? 'Package assigned.' : 'Test assigned.')}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

export { default as ScoreBar } from '../components/ScoreBar'
export {
  CertificateDesignerPage,
  CertificatesPage,
  IdCardDesignerPage,
  IdCardsPage,
  MarksEntryPage,
  OfflineExamsPage,
  OfflineReportPage,
} from './studentTools'
