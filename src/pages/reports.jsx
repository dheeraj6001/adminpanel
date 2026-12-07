// Test attempt reports. Backend: controllers/admin/reportsController.py (/api/admin/reports)
import { BarChart3, CircleCheck, CircleX, Clock, Eye, Printer, Trash2, Trophy, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { request } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, LoadError, PageNotice } from '../components/dialogs'
import { Html } from '../components/RichText'
import { Badge, Button, Card, IconButton, Notice, PageHeader, Person, SearchInput, Segmented, Select, StatCard, StatGrid, Table, Toolbar, cx } from '../components/ui'
import { fmtDateTime, plainText, plural, withIds } from '../lib/format'
import { useDebounced, usePage, useSelection } from '../lib/hooks'
import { contentOf } from '../lib/questions'
import ScoreBar from '../components/ScoreBar'

const API = '/api/admin/reports/'
const PAGE_SIZE = 20
const pctOf = (a) => (a.status === 'submitted' && a.max_score ? Math.max(0, Math.min(100, Math.round((a.score / a.max_score) * 100))) : null)
const fmtMarks = (n) => (n == null ? '—' : Number.isInteger(Number(n)) ? String(n) : Number(n).toFixed(2).replace(/0+$/, ''))
const fmtDuration = (sec) => {
  const s = Math.round(Number(sec) || 0)
  if (!s) return '—'
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`
}

export function ReportsPage() {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const search = useDebounced(text.trim())
  const key = `${search}|${status}`
  const [page, setPage] = usePage(key)
  const [selected, setSelected] = useSelection(key)
  const [confirm, setConfirm] = useState(null)
  const [notice, setNotice] = useState(null)

  const res = useApi(API, { page, size: PAGE_SIZE, search, status })
  const all = useApi(API, { size: 1 })
  const submitted = useApi(API, { size: 1, status: 'submitted' })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.data)
  const total = all.stale?.total
  const done = submitted.stale?.total
  const reloadAll = () => [res, all, submitted].forEach((r) => r.reload())

  return (
    <>
      <PageHeader
        preview={false}
        title="Reports"
        subtitle="Every test attempt by your students."
        actions={selected.length > 0 && <Button variant="danger" icon={Trash2} onClick={() => setConfirm(selected)}>Delete {selected.length} selected</Button>}
      />
      <StatGrid>
        <StatCard icon={BarChart3} label="Attempts" value={total == null ? '…' : total.toLocaleString()} />
        <StatCard icon={CircleCheck} label="Submitted" value={done == null ? '…' : done.toLocaleString()} tone="green" />
        <StatCard icon={Clock} label="In progress" value={total == null || done == null ? '…' : (total - done).toLocaleString()} tone="amber" />
        <StatCard icon={Users} label={search || status ? 'Matching filters' : 'This page'} value={shown ? (search || status ? shown.total : rows.length).toLocaleString() : '…'} tone="purple" />
      </StatGrid>
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="reports" />
      <Toolbar>
        <SearchInput placeholder="Search by student or test name…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-44" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'submitted', label: 'Submitted' }, { value: 'in_progress', label: 'In progress' }]} />
        {(text || status) && <Button variant="ghost" onClick={() => { setText(''); setStatus('') }}>Clear</Button>}
      </Toolbar>
      <Table
        selectable
        selected={selected}
        onSelect={setSelected}
        loading={res.loading}
        rows={rows}
        empty={search || status ? 'No attempts match your filters.' : 'No test attempts yet.'}
        pagination={{ page, pageSize: PAGE_SIZE, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'student', label: 'Student', render: (r) => <Link to={`/students/${r.student_id}`}><Person name={r.student_name || 'Unknown'} /></Link> },
          { key: 'test', label: 'Test', render: (r) => <Link to={`/tests/${r.test_id}`} className="hover:text-brand">{r.test_name}</Link> },
          { key: 'score', label: 'Score', render: (r) => (pctOf(r) == null ? '—' : <div className="grid gap-1"><b className="tabular-nums">{fmtMarks(r.score)} / {fmtMarks(r.max_score)}</b><ScoreBar pct={pctOf(r)} /></div>) },
          { key: 'cws', label: 'Correct / wrong / skipped', mobile: false, render: (r) => (r.status === 'submitted' ? `${r.correct ?? 0} / ${r.wrong ?? 0} / ${r.skipped ?? 0}` : '—') },
          { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'submitted' ? 'green' : 'amber'} dot>{r.status === 'submitted' ? 'Submitted' : 'In progress'}</Badge> },
          { key: 'date', label: 'Date', render: (r) => fmtDateTime(r.submitted_at || r.started_at) },
          { key: 'a', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end"><Link to={`/reports/${r.id}`} aria-label="View" title="View" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-brand-soft hover:text-brand"><Eye className="size-4" /></Link><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setConfirm([r.id])} /></div> },
        ]}
      />
      {confirm && (
        <ConfirmModal
          title={confirm.length === 1 ? 'Delete attempt?' : `Delete ${confirm.length} attempts?`}
          message="The student's attempt and its score will be removed permanently."
          onConfirm={async () => {
            if (confirm.length === 1) await request(`${API}${confirm[0]}`, { method: 'DELETE' })
            else await request(`${API}delete-multiple`, { method: 'POST', body: { ids: confirm } })
            setSelected((s) => s.filter((id) => !confirm.includes(id)))
            setNotice({ tone: 'success', text: `${plural(confirm.length, 'attempt')} deleted.` })
            setConfirm(null)
            reloadAll()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}

const STATE_STYLE = { correct: 'bg-green-500 text-white', wrong: 'bg-red-500 text-white', skipped: 'bg-page text-ink-2 ring-1 ring-line' }
const stateOf = (q) => (q.student_answer == null || (Array.isArray(q.student_answer) && !q.student_answer.length) ? 'skipped' : q.is_correct ? 'correct' : 'wrong')
const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v])

export function ReportDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const result = useApi(`${API}${id}`)
  const solution = useApi(result.data ? `${API}${id}/solution` : null)
  const [filter, setFilter] = useState('All')
  const [confirm, setConfirm] = useState(false)
  const r = result.data?.result

  if (!r) {
    // An attempt still in progress has no result yet (400 "Test not yet submitted").
    if (result.error?.status === 400)
      return (
        <>
          <PageHeader preview={false} title="Attempt in progress" back={{ to: '/reports', label: 'Reports' }} />
          <Notice tone="info">{result.error.message}. The report appears once the student submits the test.</Notice>
        </>
      )
    return <DetailState res={result} back={{ to: '/reports', label: 'Reports' }} what="this report" icon={BarChart3} />
  }

  const questions = solution.data?.data?.questions ?? []
  const pct = Math.round(r.percentage ?? (r.max_score ? (r.score / r.max_score) * 100 : 0))
  const visible = questions.map((q, i) => ({ ...q, n: i + 1, state: stateOf(q) })).filter((q) => filter === 'All' || q.state === filter.toLowerCase())
  const sections = Object.entries(r.section_scores || {})

  return (
    <>
      <PageHeader
        preview={false}
        title={r.test_name || 'Test report'}
        subtitle={`${r.student_name} · ${fmtDateTime(r.submitted_at)}${r.attempt_number > 1 ? ` · attempt ${r.attempt_number}` : ''}`}
        back={{ to: '/reports', label: 'Reports' }}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Delete</Button>
          </>
        }
      />
      <div className="mb-5 grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="bg-linear-135 from-brand-light via-brand to-brand-dark text-white">
          <div className="text-sm opacity-80">Score</div>
          <div className="text-4xl font-extrabold">{fmtMarks(r.score)} <span className="text-xl opacity-70">/ {fmtMarks(r.max_score)}</span></div>
          <div className="mt-1 text-sm">{pct}% · Rank {r.rank} of {r.total_participants} · {r.percentile}th percentile</div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>
        </Card>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={CircleCheck} label="Correct" value={r.correct ?? 0} tone="green" />
          <StatCard icon={CircleX} label="Wrong" value={r.wrong ?? 0} tone="red" />
          <StatCard icon={Clock} label="Skipped" value={r.skipped ?? 0} tone="amber" />
          <StatCard icon={Trophy} label="Time taken" value={fmtDuration(r.time_spent)} sub={r.time_limit ? `of ${r.time_limit} min` : undefined} />
        </div>
      </div>
      {sections.length > 1 && (
        <Card title="By subject" className="mb-5">
          <Table
            footer={false}
            rows={sections.map(([sid, s]) => ({ id: sid, ...s }))}
            columns={[
              { key: 'subject_name', label: 'Subject', render: (s) => <b>{s.subject_name || 'Subject'}</b> },
              { key: 'score', label: 'Score', render: (s) => `${fmtMarks(s.score)}${s.max_score != null ? ` / ${fmtMarks(s.max_score)}` : ''}` },
              { key: 'cws', label: 'Correct / wrong / skipped', render: (s) => `${s.correct ?? 0} / ${s.wrong ?? 0} / ${s.skipped ?? 0}` },
            ]}
          />
        </Card>
      )}
      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <Card title="Solutions" actions={<Segmented options={['All', 'Correct', 'Wrong', 'Skipped']} value={filter} onChange={setFilter} />}>
          <LoadError res={solution} what="the solutions" />
          {!solution.data && solution.loading ? (
            <div className="grid min-h-32 place-items-center text-sm text-ink-2">Loading solutions…</div>
          ) : visible.length === 0 ? (
            <div className="grid min-h-32 place-items-center text-sm text-ink-2">No {filter === 'All' ? '' : filter.toLowerCase() + ' '}questions.</div>
          ) : (
            <div className="grid gap-3">
              {visible.map((q) => {
                const c = contentOf(q)
                const correct = asList(q.correct_answer)
                const given = asList(q.student_answer)
                return (
                  <div key={q.question_id} id={`q${q.n}`} className="rounded-xl border border-line p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <b className="text-sm">Question {q.n}</b>
                      {q.state === 'correct' ? <Badge tone="green">Correct · +{fmtMarks(q.marks)}</Badge> : q.state === 'wrong' ? <Badge tone="red">Wrong{q.neg_marks ? ` · −${fmtMarks(q.neg_marks)}` : ''}</Badge> : <Badge>Skipped</Badge>}
                    </div>
                    <Html html={c.question} className="text-sm" />
                    {c.options.length > 0 ? (
                      <ol className="mt-3 grid gap-1.5 text-sm">
                        {c.options.map((o, i) => {
                          const isRight = correct.includes(i)
                          const picked = given.map(Number).includes(i)
                          return (
                            <li key={i} className={cx('flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5', isRight ? 'border-green-300 bg-green-50 text-green-800' : picked ? 'border-red-300 bg-red-50 text-red-700' : 'border-line')}>
                              <span><b className="mr-1">{String.fromCharCode(65 + i)}.</b>{plainText(o)}</span>
                              {picked && <span className="text-xs font-semibold">Student's answer</span>}
                            </li>
                          )
                        })}
                      </ol>
                    ) : (
                      given.length > 0 && <div className="mt-2 text-sm"><b>Student's answer:</b> {given.join(', ')}</div>
                    )}
                    {c.solution && <div className="mt-3 rounded-lg bg-page p-3 text-xs text-ink-2"><b className="text-ink">Solution:</b> <Html html={c.solution} className="inline" /></div>}
                  </div>
                )
              })}
            </div>
          )}
        </Card>
        <Card title="Question map">
          <div className="grid grid-cols-6 gap-2">
            {questions.map((q, i) => (
              <a key={q.question_id} href={`#q${i + 1}`} onClick={() => setFilter('All')} className={cx('grid aspect-square place-items-center rounded-lg text-xs font-bold', STATE_STYLE[stateOf(q)])}>{i + 1}</a>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-ink-2">
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-green-500" />Correct</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-red-500" />Wrong</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-page ring-1 ring-line" />Skipped</span>
          </div>
        </Card>
      </div>
      {confirm && (
        <ConfirmModal
          title="Delete attempt?"
          message="This attempt and its score will be removed permanently."
          onConfirm={async () => {
            await request(`${API}${id}`, { method: 'DELETE' })
            navigate('/reports', { replace: true })
          }}
          onClose={() => setConfirm(false)}
        />
      )}
    </>
  )
}
