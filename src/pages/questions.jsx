// Question bank, question editor, imports, passages and the AI generator.
// Backend: controllers/admin/questionsController.py (/api/admin/questions), passagesController.py,
// geminiController.py (/api/admin/gemini), testsController.py (subjects, attach).
import { BarChart3, Check, CircleCheck, CircleX, Copy, FileStack, FileText, FileUp, Pencil, Plus, Save, Sparkles, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { apiUrl, getToken, request } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, FormModal, LoadError, PageNotice } from '../components/dialogs'
import RichText, { Html } from '../components/RichText'
import {
  Badge,
  Button,
  Card,
  DropZone,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  Notice,
  PageHeader,
  Pagination,
  SearchInput,
  Segmented,
  Select,
  StatCard,
  StatGrid,
  StatusBadge,
  Table,
  Tabs,
  Textarea,
  Toolbar,
  cx,
} from '../components/ui'
import { idOf, plainText, plural, withIds } from '../lib/format'
import { useDebounced, usePage, useSelection } from '../lib/hooks'
import { cap, contentOf, correctIndexes, DIFF_TONE, DIFFICULTIES, LANGS, marksOf, Q_TYPES, subjectRows, TYPE_TONE, typeOf } from '../lib/questions'

const QAPI = '/api/admin/questions/'
const PAGE_SIZE = 20

const DifficultyBadge = ({ value }) => (value ? <Badge tone={DIFF_TONE[String(value).toLowerCase()] || 'gray'}>{cap(String(value).toLowerCase())}</Badge> : null)
const useSubjects = () => subjectRows(useApi('/api/admin/tests/getsubjects').stale)
/** Topics (Library → Categories → Topics); GET /misc/topics/ answers a bare list of {_id, topic}. */
const useTopics = () => {
  const d = useApi('/api/admin/misc/topics/').stale
  return (Array.isArray(d) ? d : []).map((t) => ({ id: idOf(t._id ?? t.id), title: t.topic || 'Untitled' }))
}

/* ================= Question bank ================= */

/** Attach the selected questions to an existing test, under one of its subjects. */
function AddToTestModal({ ids, onClose, onDone }) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const tests = useApi('/api/admin/tests/', { page: 1, size: 50, search })
  const [testId, setTestId] = useState('')
  const detail = useApi(testId ? `/api/admin/tests/getTestDetail/${testId}` : null)
  const subjects = detail.data?.results?.subjects ?? []
  const [subjectId, setSubjectId] = useState('')
  const sid = subjects.some((s) => s.subject_id === subjectId) ? subjectId : subjects[0]?.subject_id || ''
  return (
    <FormModal
      title="Add questions to a test"
      submitLabel={`Add ${plural(ids.length, 'question')}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!testId) throw new Error('Choose a test.')
        if (!sid) throw new Error('That test has no subjects yet. Open it and add a subject first.')
        await request(`/api/admin/tests/attachquestion/${testId}`, { method: 'POST', body: { subject_id: sid, question_ids: ids } })
        onDone(testId)
      }}
    >
      <Field label="Find a test"><SearchInput placeholder="Search tests…" value={text} onChange={(e) => setText(e.target.value)} className="sm:max-w-none" /></Field>
      <Field label="Test" required>
        <Select value={testId} onChange={(e) => setTestId(e.target.value)} options={[{ value: '', label: tests.stale ? 'Choose a test…' : 'Loading…' }, ...withIds(tests.stale?.data).map((t) => ({ value: t.id, label: t.test_name || 'Untitled test' }))]} />
      </Field>
      {testId && (
        <Field label="Subject (section)" required hint={detail.loading ? 'Loading…' : !subjects.length ? 'This test has no subjects yet.' : undefined}>
          <Select value={sid} onChange={(e) => setSubjectId(e.target.value)} options={subjects.map((s) => ({ value: s.subject_id, label: s.subject_name || 'Untitled' }))} />
        </Field>
      )}
      <p className="text-xs text-ink-2">Only approved questions can be added to a test. <Link to="/tests" className="text-brand underline">Create a new test</Link> first if you need one.</p>
    </FormModal>
  )
}

function Bars({ rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold">{label}</h3>
      <div className="grid gap-1.5">
        {rows.map((r) => (
          <div key={r.name} className="grid grid-cols-[120px_1fr_44px] items-center gap-2 text-sm">
            <span className="truncate text-ink-2">{r.name}</span>
            <span className="h-2 overflow-hidden rounded-full bg-page"><span className="block h-full rounded-full bg-brand" style={{ width: `${(r.count / max) * 100}%` }} /></span>
            <span className="text-right tabular-nums">{r.count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function OverviewModal({ onClose }) {
  const res = useApi(`${QAPI}stats`)
  const s = res.data?.results
  return (
    <Modal open onClose={onClose} title="Question bank overview" size="lg">
      <LoadError res={res} what="the overview" />
      {!s ? (
        <div className="grid min-h-32 place-items-center text-sm text-ink-2">Loading…</div>
      ) : (
        <div className="grid gap-6">
          <StatGrid>
            <StatCard icon={FileStack} label="Questions" value={s.total.toLocaleString()} />
            <StatCard icon={CircleX} label="Unapproved" value={s.unapproved.toLocaleString()} tone="amber" />
          </StatGrid>
          <div className="grid gap-6 md:grid-cols-2">
            <Bars label="By subject" rows={s.subjects.map((r) => ({ name: r.name, count: r.count }))} />
            <div className="grid content-start gap-6">
              <Bars label="By type" rows={s.types.map((r) => ({ name: typeOf({ type: r.type }).label, count: r.count }))} />
              <Bars label="By difficulty" rows={s.difficulty.map((r) => ({ name: cap(r.difficulty) || 'Not set', count: r.count }))} />
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

export function QuestionsPage() {
  const navigate = useNavigate()
  const [source, setSource] = useState('My questions')
  const mine = source === 'My questions'
  const [showOptions, setShowOptions] = useState(true)
  const [text, setText] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [qType, setQType] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [approval, setApproval] = useState('')
  const [topicId, setTopicId] = useState('')
  const topics = useTopics()
  const search = useDebounced(text.trim())
  const key = JSON.stringify([source, search, subjectId, qType, difficulty, approval, topicId])
  const [page, setPage] = usePage(key)
  const [selected, setSelected] = useSelection(key)
  const [modal, setModal] = useState(null) // 'toTest' | 'overview' | {del: ids}
  const [notice, setNotice] = useState(null)

  const mySubjects = useSubjects()
  const shared = useApi(mine ? null : '/api/admin/tests/shared-subjects')
  const sharedInfo = shared.stale?.results
  const subjects = mine ? mySubjects : (sharedInfo?.subjects ?? []).map((s) => ({ id: s._id, title: `${s.title} (${s.count})` }))
  const subjectName = Object.fromEntries([...mySubjects, ...subjects].map((s) => [s.id, s.title]))

  const res = useApi(QAPI, { page, size: PAGE_SIZE, search, subject_id: subjectId, q_type: qType, difficulty, approval: mine ? approval : '', topic_id: topicId, source: mine ? 'mine' : 'shared' })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results)
  const total = shown?.total ?? 0

  async function setApproved(approved) {
    try {
      const r = await request(`${QAPI}approval`, { method: 'POST', body: { ids: selected, approved } })
      const blocked = r?.blocked?.length ?? 0
      const changed = r?.updated ?? r?.modified ?? selected.length - blocked
      setNotice({
        tone: blocked ? 'error' : 'success',
        text: `${approved ? 'Approved' : 'Unapproved'} ${plural(changed, 'question')}.${blocked ? ` ${plural(blocked, 'question')} could not be approved because ${blocked === 1 ? 'it is' : 'they are'} incomplete (open and finish ${blocked === 1 ? 'it' : 'them'} first).` : ''}`,
      })
      setSelected([])
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }

  async function duplicate(q) {
    try {
      const r = await request(`${QAPI}${q.id}/duplicate`, { method: 'POST' })
      navigate(`/questions/${idOf(r?.data?._id)}/edit`)
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }

  return (
    <>
      <PageHeader
        preview={false}
        title="Question bank"
        subtitle="Your questions and the shared QBank."
        actions={
          <>
            <Button variant="secondary" icon={BarChart3} onClick={() => setModal('overview')}>Overview</Button>
            <Button variant="secondary" icon={FileUp} to="/questions/import">Import</Button>
            <Button icon={Plus} to="/questions/new">Add question</Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented options={['My questions', 'QBank']} value={source} onChange={(v) => { setSource(v); setSubjectId('') }} />
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={showOptions} onChange={(e) => setShowOptions(e.target.checked)} /> Show options
        </label>
      </div>
      {!mine && sharedInfo && !sharedInfo.available && <Notice tone="info" className="mb-4">The shared QBank isn't available for your institute yet.</Notice>}
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="questions" />
      <Toolbar>
        <SearchInput placeholder="Search question text" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-44" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} options={[{ value: '', label: 'All subjects' }, ...subjects.map((s) => ({ value: s.id, label: s.title }))]} />
        <Select className="sm:w-40" value={qType} onChange={(e) => setQType(e.target.value)} options={[{ value: '', label: 'All types' }, ...Q_TYPES.map((t) => ({ value: t.value, label: t.label }))]} />
        <Select className="sm:w-36" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} options={[{ value: '', label: 'Any difficulty' }, ...DIFFICULTIES.map((d) => ({ value: d, label: cap(d) }))]} />
        {topics.length > 0 && <Select className="sm:w-40" value={topicId} onChange={(e) => setTopicId(e.target.value)} options={[{ value: '', label: 'All topics' }, ...topics.map((t) => ({ value: t.id, label: t.title }))]} />}
        {mine && <Select className="sm:w-40" value={approval} onChange={(e) => setApproval(e.target.value)} options={[{ value: '', label: 'Approved or not' }, { value: 'approved', label: 'Approved' }, { value: 'unapproved', label: 'Unapproved' }]} />}
      </Toolbar>

      {selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-brand-soft/60 px-3 py-2 text-sm">
          <b className="text-brand">{selected.length} selected</b>
          <Button size="sm" onClick={() => setModal('toTest')}>Add to a test</Button>
          {mine && (
            <>
              <Button size="sm" variant="secondary" icon={CircleCheck} onClick={() => setApproved(true)}>Approve</Button>
              <Button size="sm" variant="secondary" icon={CircleX} onClick={() => setApproved(false)}>Unapprove</Button>
              <Button size="sm" variant="danger" icon={Trash2} onClick={() => setModal({ del: selected })}>Delete</Button>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
        </div>
      )}

      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading questions…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={FileStack} title="No questions found" text={mine ? 'Add a question, import a file, or use the AI generator.' : 'Nothing in the QBank matches these filters.'} action={mine && <Button icon={Plus} to="/questions/new">Add question</Button>} />
      ) : (
        <>
          <div className="mb-2 flex items-center gap-2 px-1 text-sm text-ink-2">
            <input
              type="checkbox"
              className="size-4 accent-brand"
              aria-label="Select all on this page"
              checked={rows.every((r) => selected.includes(r.id))}
              onChange={(e) => setSelected(e.target.checked ? [...new Set([...selected, ...rows.map((r) => r.id)])] : selected.filter((id) => !rows.some((r) => r.id === id)))}
            />
            Select page · {plural(total, 'question')}
          </div>
          <div className={cx('grid gap-3', res.loading && 'opacity-60')}>
            {rows.map((q) => {
              const c = contentOf(q)
              const t = typeOf(q)
              const [pos, neg] = marksOf(q)
              const correct = correctIndexes(q)
              const on = selected.includes(q.id)
              return (
                <Card key={q.id} className={cx('flex gap-3', on && 'border-brand/40 ring-2 ring-brand/10')}>
                  <input type="checkbox" checked={on} onChange={(e) => setSelected(e.target.checked ? [...selected, q.id] : selected.filter((x) => x !== q.id))} className="mt-1 size-4 shrink-0 accent-brand" aria-label="Select" />
                  <div className="min-w-0 flex-1">
                    {c.passage && <div className="mb-2 line-clamp-2 rounded-lg bg-page px-3 py-2 text-xs text-ink-2">{plainText(c.passage)}</div>}
                    <Html html={c.question} className="text-sm font-medium" />
                    {showOptions && c.options.length > 0 && (
                      <div className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
                        {c.options.map((o, j) => (
                          <div key={j} className={cx('rounded-lg border px-3 py-1.5', correct.includes(j) ? 'border-green-300 bg-green-50 text-green-800' : 'border-line')}>
                            <b className="mr-1">{String.fromCharCode(65 + j)}.</b><Html as="span" html={o} className="[&_p]:inline" />
                          </div>
                        ))}
                      </div>
                    )}
                    {showOptions && q.answer?.value != null && <div className="mt-2 text-sm"><b>Answer:</b> {String(q.answer.value)}</div>}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <Badge tone={TYPE_TONE[t.doc]}>{t.label}</Badge>
                      {q.subject_id && <Badge>{subjectName[idOf(q.subject_id)] || 'Subject'}</Badge>}
                      <DifficultyBadge value={q.difficulty} />
                      <Badge>+{pos} / −{neg}</Badge>
                      {mine && (q.approved === false ? <Badge tone="amber" dot>Unapproved</Badge> : <Badge tone="green" dot>Approved</Badge>)}
                    </div>
                  </div>
                  {mine && (
                    <div className="flex shrink-0 flex-col sm:flex-row">
                      <IconButton icon={Copy} label="Duplicate" onClick={() => duplicate(q)} />
                      <Link to={`/questions/${q.id}/edit`} aria-label="Edit" title="Edit" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"><Pencil className="size-4" /></Link>
                      <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: [q.id] })} />
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
          {total > PAGE_SIZE && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} /></div>}
        </>
      )}

      {modal === 'overview' && <OverviewModal onClose={() => setModal(null)} />}
      {modal === 'toTest' && (
        <AddToTestModal
          ids={selected}
          onClose={() => setModal(null)}
          onDone={(testId) => {
            setModal(null)
            setSelected([])
            setNotice({ tone: 'success', text: <>Questions added. <Link className="font-semibold underline" to={`/tests/${testId}`}>Open the test</Link></> })
          }}
        />
      )}
      {modal?.del && (
        <ConfirmModal
          title={modal.del.length === 1 ? 'Delete question?' : `Delete ${modal.del.length} questions?`}
          message="Deleted questions are also removed from the tests they were in. This can't be undone."
          onConfirm={async () => {
            if (modal.del.length === 1) await request(`${QAPI}${modal.del[0]}`, { method: 'DELETE' })
            else await request(`${QAPI}bulk-delete`, { method: 'POST', body: { ids: modal.del } })
            setModal(null)
            setSelected((s) => s.filter((id) => !modal.del.includes(id)))
            setNotice({ tone: 'success', text: `${plural(modal.del.length, 'question')} deleted.` })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Question editor ================= */

const KEYS = 'ABCDEFGHIJ'
const blankOptions = (n) => Array.from({ length: n }, () => '')

/** Form state from a stored question (or a blank one). */
function formFrom(doc) {
  const c = contentOf(doc || {})
  const t = typeOf(doc || {})
  const [pos, neg] = marksOf(doc || {})
  return {
    type: doc ? t.value : 'MCQ',
    difficulty: String(doc?.difficulty || 'medium').toLowerCase(),
    subject_id: idOf(doc?.subject_id),
    topic_id: idOf(doc?.topic_id),
    lang: c.lang || 'en',
    question: c.question || '',
    options: t.value === 'TrueFalse' && !c.options.length ? ['True', 'False'] : c.options.length ? c.options : blankOptions(4),
    correct: correctIndexes(doc),
    natValue: doc?.answer?.value ?? '',
    subjectiveText: doc?.answer?.text ?? '',
    solution: c.solution || '',
    instruction: c.instruction || '',
    passageMode: doc?.passage_id ? 'existing' : c.passage ? 'new' : 'none',
    passage_id: idOf(doc?.passage_id),
    passage: c.passage || '',
    positive: pos,
    negative: neg,
  }
}

const hasContent = (html) => /<(img|iframe|video|audio|math|svg|table)\b/i.test(html || '') || plainText(html) !== ''

export function QuestionEditorPage({ mode = 'new' }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const editing = mode === 'edit'
  const doc = useApi(editing ? `${QAPI}${id}` : null)
  const subjects = useSubjects()
  const topics = useTopics()
  const passages = useApi('/api/admin/passages/', { page: 1, size: 100 })
  // Opened from a test ("Write a new question"): save it straight into that test's section.
  const [params] = useSearchParams()
  const intoTest = !editing ? params.get('test') : null
  const intoSubject = params.get('subject') || ''
  const loaded = editing ? doc.data?.data ?? doc.stale?.data : null
  // Form state starts from the loaded question; `loadedFor` resets it when another question loads.
  const [state, setState] = useState({ loadedFor: null, form: formFrom(null), v: 0 })
  const loadKey = editing ? idOf(loaded?._id) || null : 'new'
  const f = state.loadedFor === loadKey ? state.form : { ...formFrom(loaded), ...(intoSubject && !editing ? { subject_id: intoSubject } : {}) }
  const setF = (patch) => setState((st) => ({ ...st, loadedFor: loadKey, form: { ...f, ...(typeof patch === 'function' ? patch(f) : patch) } }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  if (editing && !loaded) return <DetailState res={doc} back={{ to: '/questions', label: 'Question bank' }} what="this question" icon={FileStack} />

  const isChoice = !['NAT', 'SUBJECTIVE'].includes(f.type)
  const multi = ['MAQ', 'VMAQ'].includes(f.type)
  const resetKey = `${loadKey}|${f.lang}|${state.v}`

  function setType(type) {
    setF((p) => {
      let options = p.options
      if (type === 'TrueFalse') options = ['True', 'False']
      else if (type === 'VMAQ' && options.length < 5) options = [...options, ...blankOptions(5 - options.length)]
      else if (p.type === 'TrueFalse') options = blankOptions(4)
      const correct = ['MAQ', 'VMAQ'].includes(type) ? p.correct : p.correct.slice(0, 1)
      return { type, options, correct }
    })
  }
  const toggleCorrect = (i) => setF((p) => ({ correct: multi ? (p.correct.includes(i) ? p.correct.filter((x) => x !== i) : [...p.correct, i].sort()) : [i] }))

  async function save(another) {
    const L = f.lang
    const problem = !f.subject_id
      ? 'Choose a subject.'
      : !hasContent(f.question)
        ? 'Enter the question text.'
        : isChoice && f.options.findIndex((o) => !hasContent(o)) >= 0
          ? `Option ${KEYS[f.options.findIndex((o) => !hasContent(o))]} is empty.`
          : isChoice && !f.correct.length
            ? 'Mark the correct answer.'
            : f.type === 'NAT' && (f.natValue === '' || isNaN(Number(f.natValue)))
              ? 'Enter the numerical answer.'
              : f.passageMode === 'existing' && !f.passage_id
                ? 'Choose a passage, or switch to New passage.'
                : ''
    if (problem) return setError(problem)

    const payload = {
      q_type: f.type,
      difficulty: f.difficulty,
      subject_id: f.subject_id,
      ...(f.topic_id ? { topic_id: f.topic_id } : {}),
      question: { [L]: f.question },
      options: [],
      answers: {},
      marks: { positive: Number(f.positive) || 0, negative: Number(f.negative) || 0 },
    }
    if (hasContent(f.solution)) payload.solution = { [L]: f.solution }
    if (f.instruction.trim()) payload.instruction = { [L]: f.instruction }
    if (f.type === 'SUBJECTIVE') payload.answers = { type: 'text', value: { [L]: f.subjectiveText } }
    else if (f.type === 'NAT') payload.answers = { type: 'number', value: Number(f.natValue) }
    else {
      payload.options = f.options.map((text, i) => ({ key: KEYS[i], text: { [L]: text } }))
      payload.answers = { type: 'option', value: f.correct.map((i) => KEYS[i]) }
    }

    setBusy(true)
    setError('')
    setSaved('')
    try {
      if (f.passageMode === 'existing') {
        const p = withIds(passages.stale?.data).find((x) => x.id === f.passage_id)
        payload.passage = { [L]: p?.texts?.[L] ?? Object.values(p?.texts || {})[0] ?? '' }
        payload.passage_id = f.passage_id
      } else if (f.passageMode === 'new' && hasContent(f.passage)) {
        const r = await request('/api/admin/passages/', { method: 'POST', body: { title: plainText(f.passage).slice(0, 60) || 'Passage', status: 'published', texts: { [L]: f.passage } } })
        payload.passage = { [L]: f.passage }
        payload.passage_id = idOf(r?.results?._id)
      }
      if (editing) await request(`${QAPI}${id}`, { method: 'PUT', body: payload })
      else if (intoTest) await request(`/api/admin/tests/addquestion/${intoTest}`, { method: 'POST', body: payload })
      else await request(`${QAPI}add`, { method: 'POST', body: payload })
      if (another) {
        setState((st) => ({ loadedFor: loadKey, v: st.v + 1, form: { ...formFrom(null), subject_id: f.subject_id, topic_id: f.topic_id, difficulty: f.difficulty, lang: f.lang, positive: f.positive, negative: f.negative } }))
        setSaved('Question saved. Add the next one.')
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else navigate(intoTest ? `/tests/${intoTest}` : '/questions')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        preview={false}
        title={editing ? 'Edit question' : 'Add question'}
        back={intoTest ? { to: `/tests/${intoTest}`, label: 'Test' } : { to: '/questions', label: 'Question bank' }}
        subtitle={intoTest ? 'The question is saved to your question bank and added to the test.' : undefined}
        actions={
          <>
            {!editing && <Button variant="secondary" onClick={() => save(true)} disabled={busy}>Save & add another</Button>}
            <Button icon={Save} onClick={() => save(false)} disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save question'}</Button>
          </>
        }
      />
      {error && <Notice tone="error" className="mb-4" onClose={() => setError('')}>{error}</Notice>}
      {saved && <Notice tone="success" className="mb-4" onClose={() => setSaved('')}>{saved}</Notice>}
      {editing && loaded?.approved === false && <Notice tone="info" className="mb-4">This question is unapproved. Saving it complete will make it ready to approve.</Notice>}

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="grid min-w-0 content-start gap-4">
          <Card title="Passage (optional)">
            <Segmented options={['None', 'From library', 'Write new']} value={{ none: 'None', existing: 'From library', new: 'Write new' }[f.passageMode]} onChange={(v) => setF({ passageMode: { None: 'none', 'From library': 'existing', 'Write new': 'new' }[v] })} />
            {f.passageMode === 'existing' && (
              <Select className="mt-3" value={f.passage_id} onChange={(e) => setF({ passage_id: e.target.value })} options={[{ value: '', label: 'Select a passage…' }, ...withIds(passages.stale?.data).map((p) => ({ value: p.id, label: p.title || 'Untitled' }))]} />
            )}
            {f.passageMode === 'new' && <RichText className="mt-3" resetKey={`${resetKey}|p`} value={f.passage} onChange={(v) => setF({ passage: v })} placeholder="Passage text — it is also saved to your passage library" minRows={4} />}
          </Card>
          <Card title="Instruction (optional)"><Input value={f.instruction} onChange={(e) => setF({ instruction: e.target.value })} placeholder="e.g. Answer based on the passage above" /></Card>
          <Card title="Question"><RichText resetKey={`${resetKey}|q`} value={f.question} onChange={(v) => setF({ question: v })} placeholder="Type the question…" /></Card>

          {isChoice && (
            <Card title="Options & answer" actions={<span className="text-xs text-ink-2">{multi ? 'Tick every correct option' : 'Tick the correct option'}</span>}>
              <div className="grid gap-2.5">
                {f.options.map((o, i) => {
                  const on = f.correct.includes(i)
                  return (
                    <div key={i} className={cx('flex items-start gap-3 rounded-xl border p-2 pl-3', on ? 'border-green-300 bg-green-50' : 'border-line')}>
                      <button type="button" onClick={() => toggleCorrect(i)} aria-pressed={on} aria-label={`Mark option ${KEYS[i]} correct`} className={cx('mt-2 grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold', on ? 'bg-green-500 text-white' : 'bg-page text-ink-2 hover:bg-green-100')}>
                        {on ? <Check className="size-4" /> : KEYS[i]}
                      </button>
                      {f.type === 'TrueFalse' ? (
                        <div className="py-2.5 text-sm font-semibold">{o}</div>
                      ) : (
                        <RichText compact className="flex-1" minRows={1} resetKey={`${resetKey}|o${i}|${f.options.length}`} value={o} onChange={(v) => setF((p) => ({ options: p.options.map((x, j) => (j === i ? v : x)) }))} placeholder={`Option ${KEYS[i]}`} />
                      )}
                      {f.type !== 'TrueFalse' && f.options.length > 2 && (
                        <IconButton icon={Trash2} label="Remove option" tone="danger" onClick={() => setF((p) => ({ options: p.options.filter((_, j) => j !== i), correct: p.correct.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)) }))} />
                      )}
                    </div>
                  )
                })}
                {f.type !== 'TrueFalse' && f.options.length < KEYS.length && (
                  <Button variant="soft" size="sm" icon={Plus} className="justify-self-start" onClick={() => setF((p) => ({ options: [...p.options, ''] }))}>Add option</Button>
                )}
              </div>
            </Card>
          )}
          {f.type === 'NAT' && (
            <Card title="Answer"><Field label="Correct numerical answer" required><Input type="number" step="any" value={f.natValue} onChange={(e) => setF({ natValue: e.target.value })} className="sm:w-56" /></Field></Card>
          )}
          {f.type === 'SUBJECTIVE' && (
            <Card title="Model answer"><Textarea rows={4} value={f.subjectiveText} onChange={(e) => setF({ subjectiveText: e.target.value })} placeholder="What a good answer should contain (optional)" /></Card>
          )}
          <Card title="Solution (optional)"><RichText resetKey={`${resetKey}|s`} value={f.solution} onChange={(v) => setF({ solution: v })} placeholder="Explain how to reach the correct answer" /></Card>
        </div>

        <div className="grid content-start gap-4">
          <Card title="Question settings">
            <div className="grid gap-4">
              <Field label="Type">
                <div className="grid grid-cols-2 gap-2">
                  {Q_TYPES.map((t) => <Button key={t.value} size="sm" variant={f.type === t.value ? 'soft' : 'secondary'} onClick={() => setType(t.value)}>{t.label}</Button>)}
                </div>
              </Field>
              <Field label="Difficulty">
                <div className="grid grid-cols-3 gap-2">{DIFFICULTIES.map((d) => <Button key={d} size="sm" variant={f.difficulty === d ? 'soft' : 'secondary'} onClick={() => setF({ difficulty: d })}>{cap(d)}</Button>)}</div>
              </Field>
              <Field label="Subject" required hint={subjects.length ? undefined : 'No subjects yet — add one under Library → Categories & subjects.'}>
                <Select value={f.subject_id} onChange={(e) => setF({ subject_id: e.target.value })} options={[{ value: '', label: 'Choose a subject…' }, ...subjects.map((s) => ({ value: s.id, label: s.title }))]} />
              </Field>
              {topics.length > 0 && <Field label="Topic (optional)"><Select value={f.topic_id} onChange={(e) => setF({ topic_id: e.target.value })} options={[{ value: '', label: 'No topic' }, ...topics.map((t) => ({ value: t.id, label: t.title }))]} /></Field>}
              <Field label="Language"><Select value={f.lang} onChange={(e) => setF({ lang: e.target.value })} options={LANGS} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Marks"><Input type="number" step="any" value={f.positive} onChange={(e) => setF({ positive: e.target.value })} /></Field>
                <Field label="Negative"><Input type="number" step="any" value={f.negative} onChange={(e) => setF({ negative: e.target.value })} /></Field>
              </div>
            </div>
          </Card>
          <Card title="Student preview">
            {hasContent(f.question) ? (
              <div className="grid gap-2 text-sm">
                {f.instruction && <i className="text-ink-2">{f.instruction}</i>}
                <Html html={f.question} />
                {isChoice && <ol className="grid gap-1">{f.options.map((o, i) => <li key={i} className="rounded-lg border border-line px-2.5 py-1.5"><b className="mr-1">{KEYS[i]}.</b>{plainText(o)}</li>)}</ol>}
              </div>
            ) : (
              <p className="text-sm text-ink-2">Your question will appear here.</p>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}

/* ================= Import questions ================= */
const IMPORT_KINDS = {
  'DOCX import': { ext: '.doc,.docx', label: 'Question document (.docx)', path: 'import_qs', field: 'docfile' },
  'PDF import': { ext: '.pdf', label: 'Question PDF (.pdf)', path: 'import_pdf', field: 'pdffile' },
  'Excel import': { ext: '.xlsx', label: 'Question sheet (.xlsx)', path: 'import_xlsx', field: 'xlsxfile' },
  'JSON import': { ext: '.json', label: 'Question file (.json)', path: 'import_json', field: 'jsonfile' },
}

export function ImportQuestionsPage() {
  const [tab, setTab] = useState('DOCX import')
  const kind = IMPORT_KINDS[tab]
  const subjects = useSubjects()
  const [file, setFile] = useState(null)
  const [subjectId, setSubjectId] = useState('')
  const [lang, setLang] = useState('en')
  const [saveToDb, setSaveToDb] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [view, setView] = useState('Cards')

  async function run() {
    if (!file) return setError('Choose a file first.')
    const body = new FormData()
    body.append(kind.field, file)
    body.append('lang', lang)
    if (subjectId) body.append('subject_id', subjectId)
    if (kind.path === 'import_pdf') body.append('save_to_db', saveToDb ? 'true' : 'false')
    setBusy(true)
    setError('')
    setResult(null)
    try {
      setResult(await request(`${QAPI}${kind.path}`, { method: 'POST', body }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const list = result?.data ?? result?.questions ?? []
  const message = result ? result.message || (result.saved != null ? `Found ${result.total ?? list.length} questions, saved ${result.saved}.` : `Found ${list.length} questions.`) : ''

  return (
    <>
      <PageHeader preview={false} title="Import questions" back={{ to: '/questions', label: 'Question bank' }} />
      <Tabs tabs={Object.keys(IMPORT_KINDS)} value={tab} onChange={(t) => { setTab(t); setFile(null); setResult(null); setError('') }} className="mb-5" />
      <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
        <Card title={`Upload ${kind.label.toLowerCase()}`}>
          <div className="grid gap-4">
            <label className="block cursor-pointer">
              <input type="file" accept={kind.ext} className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = '' }} />
              <DropZone icon={FileUp} title={file ? file.name : kind.label} hint={file ? 'Click to choose another file' : 'Click to choose the file'} />
            </label>
            <Field label="Subject (optional)" hint="Imported questions are filed under this subject.">
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} options={[{ value: '', label: '—' }, ...subjects.map((s) => ({ value: s.id, label: s.title }))]} />
            </Field>
            <Field label="Language"><Select value={lang} onChange={(e) => setLang(e.target.value)} options={LANGS} /></Field>
            {kind.path === 'import_pdf' && (
              <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={saveToDb} onChange={(e) => setSaveToDb(e.target.checked)} />Save questions to the question bank</label>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <Button icon={Upload} onClick={run} disabled={busy || !file}>{busy ? 'Importing…' : 'Import questions'}</Button>
            <p className="text-xs text-ink-2">Imported questions without an answer key are saved unapproved, so you can finish them before using them in a test.</p>
          </div>
        </Card>
        <Card title="Imported questions" actions={list.length > 0 && <Segmented options={['Cards', 'JSON']} value={view} onChange={setView} />}>
          {message && <Notice tone="success" className="mb-3">{message} <Link to="/questions" className="font-semibold underline">Open the question bank</Link></Notice>}
          {!list.length ? (
            <div className="grid min-h-60 place-items-center text-center text-sm text-ink-2">{busy ? 'Reading the file…' : 'Imported questions will appear here.'}</div>
          ) : view === 'JSON' ? (
            <pre className="max-h-[60vh] overflow-auto rounded-xl bg-page p-3 text-xs">{JSON.stringify(list, null, 2)}</pre>
          ) : (
            <div className="grid gap-2.5">
              {list.map((q, i) => {
                const c = contentOf(q)
                const options = c.options.length ? c.options : Object.values(q.options || {})
                return (
                  <div key={i} className="rounded-xl border border-line p-3 text-sm">
                    <div className="flex gap-2"><b className="text-ink-2">Q{q.number || i + 1}.</b><Html html={c.question || q.question} /></div>
                    {options.length > 0 && <ol className="mt-2 grid gap-1 text-xs sm:grid-cols-2">{options.map((o, j) => <li key={j} className={cx('rounded-md px-2 py-1', correctIndexes(q).includes(j) ? 'bg-green-50 text-green-800' : 'bg-page/60')}><b className="mr-1">{KEYS[j]}.</b>{plainText(o)}</li>)}</ol>}
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>
    </>
  )
}

/* ================= Passages ================= */
const PAPI = '/api/admin/passages/'

function PassageForm({ value, onChange, resetKey }) {
  const [lang, setLang] = useState(Object.keys(value.texts || {})[0] || 'en')
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field label="Title" required><Input value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} /></Field>
        <Field label="Status"><Select value={value.status} onChange={(e) => onChange({ ...value, status: e.target.value })} options={[{ value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' }]} /></Field>
      </div>
      <Field label="Passage text">
        <Segmented options={LANGS.map((l) => l.label)} value={LANGS.find((l) => l.value === lang)?.label} onChange={(v) => setLang(LANGS.find((l) => l.label === v).value)} />
        <RichText key={lang} resetKey={`${resetKey}|${lang}`} value={value.texts?.[lang] || ''} onChange={(html) => onChange({ ...value, texts: { ...value.texts, [lang]: html } })} placeholder={`Passage text in ${LANGS.find((l) => l.value === lang)?.label}…`} minRows={8} />
      </Field>
    </div>
  )
}

const cleanTexts = (texts) => Object.fromEntries(Object.entries(texts || {}).filter(([, v]) => hasContent(v)))

export function PassagesPage() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [modal, setModal] = useState(null)
  const [draft, setDraft] = useState({ title: '', status: 'draft', texts: {} })
  const [notice, setNotice] = useState(null)
  const res = useApi(PAPI, { page, size: PAGE_SIZE, search })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.data)

  return (
    <>
      <PageHeader preview={false} title="Passages" subtitle="Shared reading passages for comprehension questions." actions={<Button icon={Plus} onClick={() => { setDraft({ title: '', status: 'draft', texts: {} }); setModal('create') }}>Create passage</Button>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="passages" />
      <Toolbar><SearchInput placeholder="Search by title…" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
      <Table
        loading={res.loading}
        rows={rows}
        empty={search ? 'No passages match your search.' : 'No passages yet.'}
        pagination={{ page, pageSize: PAGE_SIZE, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'i', label: '#', render: (r) => (page - 1) * PAGE_SIZE + rows.indexOf(r) + 1 },
          { key: 'title', label: 'Title', render: (r) => <Link to={`/passages/${r.id}`} className="font-semibold hover:text-brand">{r.title || 'Untitled'}</Link> },
          { key: 'preview', label: 'Preview', mobile: false, render: (r) => <span className="line-clamp-1 max-w-sm text-ink-2">{plainText(Object.values(r.texts || {})[0]) || '—'}</span> },
          { key: 'langs', label: 'Languages', render: (r) => Object.keys(cleanTexts(r.texts)).map((k) => LANGS.find((l) => l.value === k)?.label || k.toUpperCase()).join(', ') || '—' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status === 'published' ? 'Published' : 'Draft'} /> },
          {
            key: 'a',
            label: 'Action',
            align: 'right',
            render: (r) => (
              <div className="flex justify-end">
                <IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => navigate(`/passages/${r.id}`)} />
                <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} />
              </div>
            ),
          },
        ]}
      />
      {modal === 'create' && (
        <FormModal
          title="Create passage"
          size="lg"
          submitLabel="Create passage"
          onClose={() => setModal(null)}
          onSubmit={async () => {
            if (!draft.title.trim()) throw new Error('Enter a title.')
            await request(PAPI, { method: 'POST', body: { ...draft, title: draft.title.trim(), texts: cleanTexts(draft.texts) } })
            setModal(null)
            setNotice({ tone: 'success', text: 'Passage created.' })
            res.reload()
          }}
        >
          <PassageForm value={draft} onChange={setDraft} resetKey="new" />
        </FormModal>
      )}
      {modal?.del && (
        <ConfirmModal
          title="Delete passage?"
          message={`"${modal.del.title || 'Untitled'}" will be deleted. Questions that use it keep their own copy of the text.`}
          onConfirm={async () => {
            await request(`${PAPI}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Passage deleted.' })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

export function PassageDetailPage() {
  const { id } = useParams()
  const res = useApi(`${PAPI}${id}`)
  const loaded = res.data?.results ?? res.stale?.results
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  if (!loaded) return <DetailState res={res} back={{ to: '/passages', label: 'Passages' }} what="this passage" icon={FileText} />
  const value = edit ?? { title: loaded.title || '', status: loaded.status || 'draft', texts: loaded.texts || {} }

  async function save() {
    if (!value.title.trim()) return setNotice({ tone: 'error', text: 'Enter a title.' })
    setBusy(true)
    try {
      await request(`${PAPI}${id}`, { method: 'PUT', body: { ...value, title: value.title.trim(), texts: cleanTexts(value.texts) } })
      setNotice({ tone: 'success', text: 'Passage saved.' })
      setEdit(null)
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <PageHeader preview={false} title={loaded.title || 'Untitled passage'} back={{ to: '/passages', label: 'Passages' }} actions={<Button icon={Save} onClick={save} disabled={busy || !edit}>{busy ? 'Saving…' : 'Save changes'}</Button>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <Card><PassageForm value={value} onChange={setEdit} resetKey={idOf(loaded._id)} /></Card>
    </>
  )
}

/* ================= AI question generator ================= */
const GAPI = '/api/admin/gemini/'

/** AI answers come as {question, options[], correct_answer | answer, type, solutions}; normalise them. */
function normalise(q) {
  const options = Array.isArray(q.options) ? q.options.map((o) => String(typeof o === 'object' && o ? (o.option ?? o.text ?? '') : o)) : []
  const ans = String(q.answer ?? q.correct_answer ?? '').trim()
  let correctSet = []
  if (options.length) {
    const byText = options.findIndex((o) => o.trim() === ans)
    if (byText >= 0) correctSet = [byText]
    else if (/^([A-Za-z]|[A-Z]{2,})$/.test(ans)) correctSet = [...new Set(ans.toUpperCase().split('').map((c) => c.charCodeAt(0) - 65))]
    else if (/^\d+$/.test(ans) && Number(ans) < options.length) correctSet = [Number(ans)]
    correctSet = correctSet.filter((i) => i >= 0 && i < options.length).sort((a, b) => a - b)
  }
  const type = options.length ? (q.type === 'maq' || correctSet.length > 1 ? 'maq' : 'mcq') : q.type === 'nat' ? 'nat' : q.type === 'subjective' ? 'subjective' : 'mcq'
  return { question: q.question || '', type, options, correctSet, correct: correctSet.length === 1 ? correctSet[0] : -1, answer: options.length ? '' : ans, solution: q.solutions || q.solution || '', category: q.category || '' }
}

/** pdfextract streams NDJSON: progress lines, then one result (or error) line. */
async function readStream(res, onProgress) {
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let result = null
  const handle = (line) => {
    if (!line.trim()) return
    const ev = JSON.parse(line)
    if (ev.type === 'progress') onProgress(ev)
    else if (ev.type === 'error') throw new Error(ev.detail || 'Could not read this PDF.')
    else if (ev.type === 'result') result = ev
  }
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop()
    lines.forEach(handle)
  }
  handle(buf)
  if (!result) throw new Error('The connection closed before the PDF was read. Please try again.')
  return result
}

export function AiGeneratorPage() {
  const cats = useApi(`${GAPI}categories`)
  const courses = withIds(cats.stale?.courses)
  const allSubjects = withIds(cats.stale?.subjects)
  const [file, setFile] = useState(null)
  const [mode, setMode] = useState('Generate questions')
  const extract = mode === 'Extract questions'
  const [s, setS] = useState({ course: '', subject: '', count: 10, difficulty: 'medium', q_type: 'mcq', language: 'en', positive: 4, negative: 1, pages: '', instructions: '', missing: 'blank', solutions: true })
  const set = (k) => (e) => setS((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))
  const subjects = allSubjects.filter((x) => !s.course || x.course_id === s.course)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [warn, setWarn] = useState('')
  const [questions, setQuestions] = useState([])
  const [selected, setSelected] = useState([])
  const [saving, setSaving] = useState(false)
  const [saveNote, setSaveNote] = useState(null)
  const [newCat, setNewCat] = useState(null) // 'course' | 'subject'

  async function run() {
    if (!file) return setError('Choose a PDF first.')
    const fd = new FormData()
    fd.append('file', file)
    Object.entries({ missing_answers: s.missing, subject_id: s.subject, count: s.count, difficulty: s.difficulty, q_type: s.q_type, language: s.language, pages: s.pages.trim(), instructions: s.instructions.trim(), with_solutions: s.solutions ? '1' : '0' }).forEach(([k, v]) => fd.append(k, v))
    setBusy(true)
    setError('')
    setWarn('')
    setSaveNote(null)
    setProgress(null)
    try {
      let data
      if (extract) {
        const token = getToken()
        let res
        try {
          res = await fetch(apiUrl(`${GAPI}pdfextract`), { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: fd })
        } catch {
          throw new Error('Cannot reach the server.')
        }
        if (!res.ok) {
          const d = await res.json().catch(() => null)
          throw new Error((d && (typeof d.detail === 'string' ? d.detail : d.error)) || `Request failed (${res.status})`)
        }
        data = await readStream(res, setProgress)
      } else {
        data = await request(`${GAPI}pdfupload`, { method: 'POST', body: fd })
      }
      const list = (Array.isArray(data?.result) ? data.result : []).map(normalise)
      if (!list.length) throw new Error(extract ? 'No questions were found in this PDF. Check the page range, or use Generate for chapters and notes.' : "The AI didn't return any questions for this PDF. Try another file or different settings.")
      const notes = []
      if (data.failed_pages?.length) notes.push(`Pages ${data.failed_pages.join(', ')} couldn't be read this time. Enter them under Pages and extract again.`)
      if (data.truncated) notes.push('Some pages had more text than the AI could return at once, so a few questions may be missing.')
      setWarn(notes.join('\n'))
      setQuestions(list)
      setSelected(list.map((_, i) => i))
    } catch (err) {
      setError(err.message || 'Could not generate questions.')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  async function save() {
    if (!s.subject) return setSaveNote({ tone: 'error', text: 'Choose a course and subject on the left (or create them with +), then save again.' })
    const idxs = [...selected].sort((a, b) => a - b)
    setSaving(true)
    setSaveNote(null)
    let saved = 0
    let unapproved = 0
    const skipped = []
    try {
      for (let i = 0; i < idxs.length; i += 100) {
        const batch = idxs.slice(i, i + 100)
        const r = await request(`${GAPI}save-to-qbank`, {
          method: 'POST',
          body: {
            subject_id: s.subject,
            difficulty: s.difficulty,
            language: s.language,
            positive_marks: Number(s.positive) || 0,
            negative_marks: Number(s.negative) || 0,
            questions: batch.map((j) => ({ question: questions[j].question, type: questions[j].type, options: questions[j].options, correct: questions[j].correct, correct_indexes: questions[j].correctSet, answer: questions[j].answer, solution: questions[j].solution })),
          },
        })
        saved += r.saved || 0
        unapproved += Array.isArray(r.unapproved) ? r.unapproved.length : r.unapproved || 0
        if (Array.isArray(r.skipped)) skipped.push(...r.skipped)
      }
      setQuestions((qs) => qs.map((q, j) => (idxs.includes(j) ? { ...q, saved: true } : q)))
      setSelected([])
      setSaveNote({ tone: 'success', text: `Saved ${plural(saved, 'question')} to your question bank.${unapproved ? ` ${unapproved} saved unapproved (no answer yet) — finish them in the question bank.` : ''}${skipped.length ? ` ${skipped.length} skipped.` : ''}` })
    } catch (err) {
      setSaveNote({ tone: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader preview={false} title="AI question generator" subtitle="Upload a PDF and let AI write new questions or extract the ones printed in it." />
      <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
        <Card>
          <div className="grid gap-4">
            <label className="block cursor-pointer">
              <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = '' }} />
              <DropZone icon={FileUp} title={file ? file.name : 'Upload a PDF'} hint={file ? `${(file.size / 1048576).toFixed(1)} MB · click to choose another` : 'Chapters, notes or past papers'} />
            </label>
            <Segmented options={['Generate questions', 'Extract questions']} value={mode} onChange={setMode} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Course">
                <div className="flex gap-2">
                  <Select value={s.course} onChange={(e) => setS((p) => ({ ...p, course: e.target.value, subject: '' }))} options={[{ value: '', label: 'Choose…' }, ...courses.map((c) => ({ value: c.id, label: c.name }))]} />
                  <IconButton icon={Plus} label="New course" tone="brand" onClick={() => setNewCat('course')} />
                </div>
              </Field>
              <Field label="Subject">
                <div className="flex gap-2">
                  <Select value={s.subject} onChange={set('subject')} options={[{ value: '', label: 'Choose…' }, ...subjects.map((c) => ({ value: c.id, label: c.name }))]} />
                  <IconButton icon={Plus} label="New subject" tone="brand" onClick={() => (s.course ? setNewCat('subject') : setError('Choose a course first, then add a subject to it.'))} />
                </div>
              </Field>
              {!extract && <Field label="Number of questions"><Select value={s.count} onChange={set('count')} options={[5, 10, 15, 20, 30].map((n) => ({ value: n, label: String(n) }))} /></Field>}
              <Field label="Difficulty"><Select value={s.difficulty} onChange={set('difficulty')} options={[...DIFFICULTIES, 'mixed'].map((d) => ({ value: d, label: cap(d) }))} /></Field>
              {!extract && <Field label="Question type"><Select value={s.q_type} onChange={set('q_type')} options={[{ value: 'mcq', label: 'MCQ – single correct' }, { value: 'maq', label: 'MCQ – multiple correct' }, { value: 'truefalse', label: 'True / False' }, { value: 'nat', label: 'Numerical' }]} /></Field>}
              <Field label="Language"><Select value={s.language} onChange={set('language')} options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi' }, { value: 'bilingual', label: 'English + Hindi' }]} /></Field>
              <Field label="Marks if correct"><Input type="number" step="any" value={s.positive} onChange={set('positive')} /></Field>
              <Field label="Negative marks"><Input type="number" step="any" value={s.negative} onChange={set('negative')} /></Field>
              {extract && (
                <Field label="Missing answers" className="sm:col-span-2">
                  <Select value={s.missing} onChange={set('missing')} options={[{ value: 'blank', label: 'Leave blank (save unapproved)' }, { value: 'solve', label: 'Let the AI solve them' }]} />
                </Field>
              )}
            </div>
            <Field label="Pages (optional)"><Input value={s.pages} onChange={set('pages')} placeholder="e.g. 1-5, 8" /></Field>
            <Field label="Extra instructions (optional)"><Textarea rows={2} value={s.instructions} onChange={set('instructions')} placeholder="e.g. focus on numericals from the kinematics section" /></Field>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={s.solutions} onChange={set('solutions')} />Include solutions</label>
            {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}
            <Button icon={Sparkles} onClick={run} disabled={busy || !file}>{busy ? (extract ? 'Extracting…' : 'Generating…') : extract ? 'Extract questions' : 'Generate questions'}</Button>
            {busy && progress?.total > 1 && (
              <div className="grid gap-1 text-xs text-ink-2">
                <div className="h-2 overflow-hidden rounded-full bg-page"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} /></div>
                Read {progress.done} of {progress.total} parts of the PDF
              </div>
            )}
          </div>
        </Card>
        <Card
          title={questions.length ? `Questions (${questions.length})` : 'Generated questions'}
          actions={
            questions.length > 0 && (
              <>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-brand" checked={selected.length > 0 && selected.length === questions.filter((q) => !q.saved).length} onChange={(e) => setSelected(e.target.checked ? questions.map((q, i) => (q.saved ? -1 : i)).filter((i) => i >= 0) : [])} />
                  Select all
                </label>
                <Button size="sm" icon={Save} onClick={save} disabled={saving || !selected.length}>{saving ? 'Saving…' : `Save to question bank (${selected.length})`}</Button>
              </>
            )
          }
        >
          {warn && <Notice tone="info" className="mb-3">{warn}</Notice>}
          {saveNote && <Notice tone={saveNote.tone} className="mb-3" onClose={() => setSaveNote(null)}>{saveNote.text}</Notice>}
          {!questions.length ? (
            <div className="grid min-h-80 place-items-center text-center">
              <div>
                <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Sparkles className="size-7" /></div>
                <b>{busy ? 'The AI is reading your PDF…' : 'Your questions will appear here'}</b>
                <p className="mt-1 text-sm text-ink-2">{busy ? 'This can take a minute for long files.' : 'Upload a PDF and press Generate.'}</p>
              </div>
            </div>
          ) : (
            <div className="grid gap-3">
              {questions.map((q, i) => (
                <div key={i} className={cx('flex gap-3 rounded-xl border p-3', selected.includes(i) ? 'border-brand/40 bg-brand-soft/30' : 'border-line', q.saved && 'opacity-60')}>
                  <input type="checkbox" className="mt-1 size-4 shrink-0 accent-brand" disabled={q.saved} checked={selected.includes(i)} onChange={(e) => setSelected(e.target.checked ? [...selected, i] : selected.filter((x) => x !== i))} aria-label={`Select question ${i + 1}`} />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="whitespace-pre-line"><b className="mr-1 text-ink-2">Q{i + 1}.</b>{q.question}</div>
                    {q.options.length > 0 && (
                      <ol className="mt-2 grid gap-1 sm:grid-cols-2">{q.options.map((o, j) => <li key={j} className={cx('rounded-md px-2 py-1', q.correctSet.includes(j) ? 'bg-green-50 text-green-800' : 'bg-page/60')}><b className="mr-1">{KEYS[j]}.</b>{o}</li>)}</ol>
                    )}
                    {q.answer && <div className="mt-1.5"><b>Answer:</b> {q.answer}</div>}
                    {q.solution && <details className="mt-1.5 text-xs text-ink-2"><summary className="cursor-pointer font-semibold">Solution</summary><div className="mt-1 whitespace-pre-line">{q.solution}</div></details>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone={TYPE_TONE[q.type]}>{typeOf({ type: q.type }).label}</Badge>
                      {q.category && <Badge>{q.category}</Badge>}
                      {q.options.length > 0 && !q.correctSet.length && <Badge tone="amber">No answer — saved unapproved</Badge>}
                      {q.saved && <Badge tone="green">Saved</Badge>}
                    </div>
                  </div>
                  {!q.saved && <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => { setQuestions((qs) => qs.filter((_, j) => j !== i)); setSelected((sel) => sel.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x))) }} />}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {newCat && (
        <NewCategoryModal
          type={newCat}
          courseId={s.course}
          onClose={() => setNewCat(null)}
          onCreated={(row) => {
            setNewCat(null)
            cats.reload()
            setS((p) => (newCat === 'course' ? { ...p, course: row._id, subject: '' } : { ...p, subject: row._id }))
          }}
        />
      )}
    </>
  )
}

function NewCategoryModal({ type, courseId, onClose, onCreated }) {
  const [name, setName] = useState('')
  return (
    <FormModal
      title={type === 'course' ? 'New course' : 'New subject'}
      size="sm"
      submitLabel="Create"
      onClose={onClose}
      onSubmit={async () => {
        if (!name.trim()) throw new Error('Enter a name.')
        const r = await request(`${GAPI}categories`, { method: 'POST', body: { type, name: name.trim(), course_id: type === 'subject' ? courseId : undefined } })
        onCreated(r.data)
      }}
    >
      <Field label="Name" required><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder={type === 'course' ? 'e.g. JEE 2027' : 'e.g. Physics'} /></Field>
    </FormModal>
  )
}

