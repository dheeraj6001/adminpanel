// Accounts & finance, invoices, enquiries, Meta ads and the blog.
// Backend: feesController.py (/api/admin/fees), invoicesController.py (/api/admin/invoices),
// enquiryController.py, metaAdsController.py, blogController.py, mediaController.py (image upload).
import { Ban, Eye, IndianRupee, MessageSquare, Pencil, Plus, Printer, Receipt, RefreshCw, Save, Send, Settings, Trash2, TrendingUp, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { request } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, FileField, FormModal, LoadError, PageNotice } from '../components/dialogs'
import InvoicePrint from '../components/InvoicePrint'
import PostEditor from '../components/PostEditor'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  InfoList,
  Input,
  Modal,
  Notice,
  PageHeader,
  Pagination,
  Person,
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
import { fmtDate, fmtDateTime, idOf, isoDay, money, plural, withIds } from '../lib/format'
import { useDebounced, usePage } from '../lib/hooks'

/* ================= Accounts & finance (fees) ================= */
const FEES = '/api/admin/fees/'
const MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
]
const modeLabel = (m) => MODES.find((x) => x.value === m)?.label || (m === 'online' ? 'Online' : m || '—')

/** Pick one student by searching (students list). */
function StudentPicker({ value, onChange }) {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const res = useApi('/api/admin/students/', { limit: 20, search })
  const rows = withIds(res.stale?.results)
  return (
    <div className="grid gap-2">
      <SearchInput placeholder="Search student by name, email or mobile" value={text} onChange={(e) => setText(e.target.value)} className="sm:max-w-none" />
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={[{ value: '', label: res.stale ? (rows.length ? 'Choose a student…' : 'No students found') : 'Loading…' }, ...rows.map((s) => ({ value: s.id, label: `${[s.firstname, s.lastname].filter(Boolean).join(' ') || s.email}${s.mobile ? ` · ${s.mobile}` : ''}` }))]}
      />
    </div>
  )
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = resolve
    s.onerror = () => reject(new Error('Could not load the Razorpay checkout.'))
    document.body.appendChild(s)
  })
}

function CollectPaymentModal({ structures, studentId: initialStudent, onClose, onDone }) {
  const [mode, setMode] = useState('Manual entry')
  const [f, setF] = useState({ student_id: initialStudent || '', fee_structure_id: '', amount: '', mode: 'cash', remarks: '' })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const pickStructure = (id) => {
    const s = structures.find((x) => x.id === id)
    setF((p) => ({ ...p, fee_structure_id: id, amount: s ? s.amount : p.amount }))
  }
  async function submit() {
    if (!f.student_id) throw new Error('Choose a student.')
    if (!(Number(f.amount) > 0)) throw new Error('Enter the amount.')
    const s = structures.find((x) => x.id === f.fee_structure_id)
    const base = { student_id: f.student_id, amount: Number(f.amount), fee_structure_id: f.fee_structure_id || null, fee_type: s?.fee_type || '', academic_year: s?.academic_year || '', remarks: f.remarks }
    if (mode === 'Manual entry') {
      const r = await request(`${FEES}payments`, { method: 'POST', body: { ...base, mode: f.mode } })
      onDone(`Payment recorded${r?.results?.receipt_no ? ` — receipt ${r.results.receipt_no}` : ''}.`)
      return
    }
    const order = (await request(`${FEES}razorpay/order`, { method: 'POST', body: base })).results
    await loadRazorpay()
    await new Promise((resolve, reject) => {
      const rzp = new window.Razorpay({
        key: order.key_id,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        name: order.student_name,
        description: order.fee_type || 'Fee payment',
        handler: (resp) =>
          request(`${FEES}razorpay/verify`, { method: 'POST', body: resp }).then(resolve, reject),
        modal: { ondismiss: () => reject(new Error('Payment was cancelled.')) },
      })
      rzp.on('payment.failed', (e) => reject(new Error(e?.error?.description || 'Payment failed.')))
      rzp.open()
    })
    onDone('Online payment received.')
  }
  return (
    <FormModal title="Collect payment" submitLabel={mode === 'Manual entry' ? 'Record payment' : 'Start online payment'} onSubmit={submit} onClose={onClose}>
      <Segmented options={['Manual entry', 'Online (Razorpay)']} value={mode} onChange={setMode} />
      <Field label="Student" required><StudentPicker value={f.student_id} onChange={(v) => setF((p) => ({ ...p, student_id: v }))} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fee structure (optional)">
          <Select value={f.fee_structure_id} onChange={(e) => pickStructure(e.target.value)} options={[{ value: '', label: 'Custom / not linked' }, ...structures.map((s) => ({ value: s.id, label: `${s.fee_type} — ${money(s.amount)}` }))]} />
        </Field>
        <Field label="Amount (₹)" required><Input type="number" min="1" value={f.amount} onChange={set('amount')} /></Field>
        {mode === 'Manual entry' && <Field label="Payment mode"><Select value={f.mode} onChange={set('mode')} options={MODES} /></Field>}
      </div>
      <Field label="Remarks (optional)"><Textarea rows={2} value={f.remarks} onChange={set('remarks')} /></Field>
    </FormModal>
  )
}

function StructureModal({ row, courses, onClose, onDone }) {
  const [f, setF] = useState(() => ({ fee_type: row?.fee_type ?? '', amount: row?.amount ?? '', class_id: idOf(row?.class_id), academic_year: row?.academic_year ?? '', due_date: row?.due_date ?? '', description: row?.description ?? '' }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <FormModal
      title={row ? 'Edit fee structure' : 'Add fee structure'}
      onClose={onClose}
      onSubmit={async () => {
        if (!f.fee_type.trim()) throw new Error('Enter the fee type.')
        if (!(Number(f.amount) >= 0) || f.amount === '') throw new Error('Enter the amount.')
        const body = { ...f, fee_type: f.fee_type.trim(), amount: Number(f.amount), class_id: f.class_id || null, due_date: f.due_date || null }
        if (row) await request(`${FEES}structures/${row.id}`, { method: 'PUT', body })
        else await request(`${FEES}structures`, { method: 'POST', body })
        onDone(row ? 'Fee structure saved.' : 'Fee structure added.')
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fee type" required><Input value={f.fee_type} onChange={set('fee_type')} placeholder="e.g. Tuition fee" autoFocus /></Field>
        <Field label="Amount (₹)" required><Input type="number" min="0" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Course"><Select value={f.class_id} onChange={set('class_id')} options={[{ value: '', label: 'Applies to all courses' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} /></Field>
        <Field label="Academic year"><Input value={f.academic_year} onChange={set('academic_year')} placeholder="e.g. 2026-27" /></Field>
        <Field label="Due date"><Input type="date" value={f.due_date} onChange={set('due_date')} /></Field>
        <Field label="Description (optional)" className="sm:col-span-2"><Textarea rows={2} value={f.description} onChange={set('description')} /></Field>
      </div>
    </FormModal>
  )
}

function LedgerModal({ studentId, onClose, onCollect }) {
  const res = useApi(`${FEES}students/${studentId}`)
  const l = res.data?.results
  return (
    <Modal open onClose={onClose} title={l?.student?.name || 'Fee ledger'} size="lg" footer={<Button icon={IndianRupee} onClick={onCollect}>Collect payment</Button>}>
      <LoadError res={res} what="the ledger" />
      {!l ? (
        <div className="grid min-h-32 place-items-center text-sm text-ink-2">Loading…</div>
      ) : (
        <div className="grid gap-5">
          <div className="grid grid-cols-3 gap-3 text-center">
            {[['Due', l.total_due], ['Paid', l.total_paid], ['Balance', l.balance]].map(([k, v]) => <div key={k} className="rounded-xl bg-page p-3"><div className="text-xs text-ink-2">{k}</div><div className="font-bold">{money(v)}</div></div>)}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold">Fees that apply</h3>
            <Table footer={false} rows={withIds(l.structures)} empty="No fee structures apply to this student." columns={[{ key: 'fee_type', label: 'Fee', render: (r) => <b>{r.fee_type}</b> }, { key: 'amount', label: 'Amount', render: (r) => money(r.amount) }, { key: 'due', label: 'Due date', render: (r) => fmtDate(r.due_date) }]} />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-bold">Payments</h3>
            <Table footer={false} rows={withIds(l.payments)} empty="No payments yet." columns={[{ key: 'receipt_no', label: 'Receipt', render: (r) => <code className="text-xs">{r.receipt_no || '—'}</code> }, { key: 'amount', label: 'Amount', render: (r) => money(r.amount) }, { key: 'mode', label: 'Mode', render: (r) => modeLabel(r.mode) }, { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> }, { key: 'date', label: 'Date', render: (r) => fmtDate(r.paid_at || r.created_at) }]} />
          </div>
        </div>
      )}
    </Modal>
  )
}

export function FeesPage() {
  const [tab, setTab] = useState('Student dues')
  const [text, setText] = useState('')
  const [classId, setClassId] = useState('')
  const [payMode, setPayMode] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(`${tab}|${search}|${payMode}`)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const courses = withIds(useApi('/api/admin/misc/courses/').stale?.results)
  const profileTitle = useApi('/api/admin/profile').stale?.profile?.site_title || 'Fee receipt'
  const structures = useApi(`${FEES}structures`)
  const structureRows = withIds(structures.stale?.results)
  const dues = useApi(`${FEES}students`, { search: tab === 'Student dues' ? search : '', class_id: classId })
  const payments = useApi(tab === 'Payments' ? `${FEES}payments` : null, { page, size: 20, search, mode: payMode })
  const dueRows = (dues.stale?.results ?? []).map((r) => ({ ...r, id: r.student_id }))
  const sum = (k) => dueRows.reduce((a, r) => a + (Number(r[k]) || 0), 0)
  const reloadAll = () => [structures, dues, payments].forEach((r) => r.reload())
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    reloadAll()
  }

  /** Opens a printable receipt for one payment (GET /fees/payments/{id}). */
  async function printReceipt(paymentId) {
    const win = window.open('', '_blank', 'width=720,height=820')
    try {
      const p = (await request(`${FEES}payments/${paymentId}`)).results
      const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
      const rows = [['Receipt no.', p.receipt_no], ['Date', fmtDate(p.paid_at || p.created_at)], ['Student', p.student_name], ['Fee', p.fee_type || '—'], ['Academic year', p.academic_year || '—'], ['Mode', modeLabel(p.mode)], ['Status', p.status], ['Remarks', p.remarks || '—']]
      win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(p.receipt_no)}</title><style>body{font:14px system-ui,sans-serif;color:#111;margin:40px}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:20px 0}td{padding:8px 4px;border-bottom:1px solid #ddd}td:first-child{color:#555;width:40%}.amt{font-size:26px;font-weight:800}.void{color:#c00;font-weight:700}</style></head><body><h1>${esc(profileTitle)}</h1><div>Fee receipt</div><table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table><div class="amt">${esc(money(p.amount))}</div>${p.status === 'void' ? '<p class="void">VOID — this payment was cancelled.</p>' : ''}<script>window.onload=()=>window.print()</${'script'}></body></html>`)
      win.document.close()
    } catch (err) {
      win?.close()
      setNotice({ tone: 'error', text: err.message })
    }
  }

  return (
    <>
      <PageHeader
        preview={false}
        title="Accounts & finance"
        subtitle="Fee structures, dues and payments."
        actions={<><Button variant="secondary" icon={Plus} onClick={() => setModal({ structure: null })}>Add fee structure</Button><Button icon={IndianRupee} onClick={() => setModal({ collect: '' })}>Collect payment</Button></>}
      />
      <StatGrid>
        <StatCard icon={Wallet} label={classId || search ? 'Due (filtered)' : 'Total due'} value={dues.stale ? money(sum('total_due')) : '…'} />
        <StatCard icon={TrendingUp} label="Collected" value={dues.stale ? money(sum('total_paid')) : '…'} tone="green" />
        <StatCard icon={Receipt} label="Balance" value={dues.stale ? money(sum('balance')) : '…'} tone="amber" />
        <StatCard icon={IndianRupee} label="Students with balance" value={dues.stale ? dueRows.filter((r) => r.balance > 0).length.toLocaleString() : '…'} tone="purple" />
      </StatGrid>
      <Tabs tabs={['Student dues', 'Payments', { id: 'Fee structures', label: 'Fee structures', count: structureRows.length }]} value={tab} onChange={setTab} className="mb-4" />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />

      {tab === 'Student dues' && (
        <>
          <LoadError res={dues} what="fee dues" />
          <Toolbar>
            <SearchInput placeholder="Search student…" value={text} onChange={(e) => setText(e.target.value)} />
            <Select className="sm:w-48" value={classId} onChange={(e) => setClassId(e.target.value)} options={[{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} />
          </Toolbar>
          <Table
            loading={dues.loading && !dues.stale}
            rows={dueRows.slice((page - 1) * 20, page * 20)}
            empty="No students found."
            pagination={{ page, pageSize: 20, total: dueRows.length, onPage: setPage }}
            columns={[
              { key: 'name', label: 'Student', render: (r) => <Person name={r.name} sub={r.email} /> },
              { key: 'due', label: 'Due', render: (r) => money(r.total_due) },
              { key: 'paid', label: 'Paid', render: (r) => money(r.total_paid) },
              { key: 'bal', label: 'Balance', render: (r) => <b className={r.balance > 0 ? 'text-amber-600' : 'text-green-600'}>{money(r.balance)}</b> },
              { key: 'a', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end gap-1.5"><Button size="sm" variant="secondary" onClick={() => setModal({ ledger: r.id })}>Ledger</Button><Button size="sm" variant="soft" onClick={() => setModal({ collect: r.id })}>Collect</Button></div> },
            ]}
          />
        </>
      )}
      {tab === 'Payments' && (
        <>
          <LoadError res={payments} what="payments" />
          <Toolbar>
            <SearchInput placeholder="Search receipt, student or fee…" value={text} onChange={(e) => setText(e.target.value)} />
            <Select className="sm:w-40" value={payMode} onChange={(e) => setPayMode(e.target.value)} options={[{ value: '', label: 'All modes' }, ...MODES, { value: 'online', label: 'Online' }]} />
          </Toolbar>
          <Table
            loading={payments.loading}
            rows={withIds((payments.data ?? payments.stale)?.results)}
            empty="No payments yet."
            pagination={{ page, pageSize: 20, total: (payments.data ?? payments.stale)?.total ?? 0, onPage: setPage }}
            columns={[
              { key: 'r', label: 'Receipt', render: (r) => <code className="text-xs font-semibold">{r.receipt_no || '—'}</code> },
              { key: 's', label: 'Student', render: (r) => <Person name={r.student_name || 'Unknown'} sub={r.fee_type} /> },
              { key: 'a', label: 'Amount', render: (r) => <b>{money(r.amount)}</b> },
              { key: 'm', label: 'Mode', render: (r) => modeLabel(r.mode) },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'd', label: 'Date', render: (r) => fmtDate(r.paid_at || r.created_at) },
              { key: 'x', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end"><IconButton icon={Receipt} label="Receipt" tone="brand" onClick={() => printReceipt(r.id)} />{r.status === 'paid' && <IconButton icon={Ban} label="Void payment" tone="danger" onClick={() => setModal({ voidPay: r })} />}</div> },
            ]}
          />
        </>
      )}
      {tab === 'Fee structures' && (
        <>
          <LoadError res={structures} what="fee structures" />
          <Table
            loading={structures.loading && !structures.stale}
            rows={structureRows}
            footer={false}
            empty="No fee structures yet."
            columns={[
              { key: 't', label: 'Fee type', render: (r) => <b>{r.fee_type}</b> },
              { key: 'c', label: 'Course', render: (r) => r.class_name || 'All courses' },
              { key: 'a', label: 'Amount', render: (r) => money(r.amount) },
              { key: 'y', label: 'Year', render: (r) => r.academic_year || '—' },
              { key: 'd', label: 'Due date', render: (r) => fmtDate(r.due_date) },
              { key: 'x', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end"><IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => setModal({ structure: r })} /><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ delStructure: r })} /></div> },
            ]}
          />
        </>
      )}

      {modal && 'structure' in modal && <StructureModal row={modal.structure} courses={courses} onClose={() => setModal(null)} onDone={done} />}
      {modal && 'collect' in modal && <CollectPaymentModal structures={structureRows} studentId={modal.collect} onClose={() => setModal(null)} onDone={done} />}
      {modal?.ledger && <LedgerModal studentId={modal.ledger} onClose={() => setModal(null)} onCollect={() => setModal({ collect: modal.ledger })} />}
      {modal?.voidPay && (
        <ConfirmModal
          title="Void payment?"
          message={`Receipt ${modal.voidPay.receipt_no || ''} for ${money(modal.voidPay.amount)} will be marked void and no longer count as paid.`}
          confirmLabel="Void payment"
          onConfirm={async () => {
            await request(`${FEES}payments/${modal.voidPay.id}/void`, { method: 'POST' })
            done('Payment voided.')
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.delStructure && (
        <ConfirmModal
          title="Delete fee structure?"
          message={`"${modal.delStructure.fee_type}" will be deleted. Payments already recorded against it are kept.`}
          onConfirm={async () => {
            await request(`${FEES}structures/${modal.delStructure.id}`, { method: 'DELETE' })
            done('Fee structure deleted.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Invoices ================= */
const INV = '/api/admin/invoices'
const INV_TABS = [
  { id: '', label: 'All' },
  { id: 'draft', label: 'Drafts' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'paid', label: 'Paid' },
  { id: 'void', label: 'Void' },
]
const PAY_MODES = ['cash', 'upi', 'bank', 'cheque', 'card', 'other']
const cur = (n, c = 'INR') => {
  try {
    return Number(n || 0).toLocaleString(undefined, { style: 'currency', currency: c, maximumFractionDigits: 2 })
  } catch {
    return money(n)
  }
}
const lineAmount = (it) => (Number(it.qty) || 0) * (Number(it.rate) || 0)
const lineTax = (it) => (lineAmount(it) * (Number(it.tax_rate) || 0)) / 100

function InvoiceEditor({ invoice, settings, onClose, onSaved }) {
  const today = isoDay()
  const dueDays = settings?.default_due_days ?? 15
  const [f, setF] = useState(() => ({
    customer: { name: '', email: '', phone: '', address: '', tax_id: '', ...(invoice?.customer || {}) },
    issue_date: invoice?.issue_date || today,
    due_date: invoice ? invoice.due_date || '' : dueDays ? isoDay(new Date(Date.now() + dueDays * 86400000)) : '',
    currency: invoice?.currency || settings?.currency || 'INR',
    items: invoice?.items?.length ? invoice.items.map((i) => ({ ...i })) : [{ description: '', qty: 1, rate: '', tax_rate: 18 }],
    discount: invoice?.discount || 0,
    notes: invoice?.notes ?? settings?.default_notes ?? '',
    terms: invoice?.terms ?? settings?.default_terms ?? '',
  }))
  const customers = useApi(`${INV}/customers`, { search: f.customer.name })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const setC = (k) => (e) => setF((p) => ({ ...p, customer: { ...p.customer, [k]: e.target.value } }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const setItem = (i, k) => (e) => setF((p) => ({ ...p, items: p.items.map((it, j) => (j === i ? { ...it, [k]: e.target.value } : it)) }))
  const subtotal = f.items.reduce((a, it) => a + lineAmount(it), 0)
  const tax = f.items.reduce((a, it) => a + lineTax(it), 0)
  const total = subtotal + tax - (Number(f.discount) || 0)

  async function save(status) {
    setBusy(true)
    setError('')
    const body = {
      ...f,
      discount: Number(f.discount) || 0,
      due_date: f.due_date || null,
      items: f.items.filter((it) => it.description.trim() || Number(it.rate)).map((it) => ({ description: it.description.trim(), qty: Number(it.qty) || 1, rate: Number(it.rate) || 0, tax_rate: Number(it.tax_rate) || 0 })),
    }
    try {
      if (invoice) {
        await request(`${INV}/${idOf(invoice._id)}`, { method: 'PUT', body })
        if (status && status !== invoice.status) await request(`${INV}/${idOf(invoice._id)}/status`, { method: 'POST', body: { status } })
      } else await request(INV, { method: 'POST', body: { ...body, status } })
      onSaved(invoice ? 'Invoice saved.' : status === 'sent' ? 'Invoice created and marked sent.' : 'Draft invoice saved.')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const suggestions = (customers.stale?.results ?? []).filter((c) => c.name && c.name !== f.customer.name).slice(0, 5)
  return (
    <Modal
      open
      size="lg"
      title={invoice ? `Edit ${invoice.invoice_no}` : 'New invoice'}
      onClose={busy ? () => {} : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          {(!invoice || invoice.status === 'draft') && <Button variant="secondary" onClick={() => save('draft')} disabled={busy}>Save draft</Button>}
          <Button icon={Send} onClick={() => save(invoice && invoice.status !== 'draft' ? undefined : 'sent')} disabled={busy}>{busy ? 'Saving…' : invoice && invoice.status !== 'draft' ? 'Save' : 'Save & mark sent'}</Button>
        </>
      }
    >
      <div className="grid gap-5">
        {error && <Notice tone="error">{error}</Notice>}
        <div>
          <h3 className="mb-3 text-sm font-bold">Bill to</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Customer name" required>
              <Input value={f.customer.name} onChange={setC('name')} autoFocus />
              {suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {suggestions.map((c) => <button key={c.name + c.email} type="button" className="rounded-full bg-page px-2 py-0.5 text-xs hover:bg-brand-soft hover:text-brand" onClick={() => setF((p) => ({ ...p, customer: { ...p.customer, ...c } }))}>{c.name}</button>)}
                </div>
              )}
            </Field>
            <Field label="Email"><Input type="email" value={f.customer.email} onChange={setC('email')} /></Field>
            <Field label="Phone"><Input value={f.customer.phone} onChange={setC('phone')} /></Field>
            <Field label={`Customer tax ID (${settings?.tax_label || 'GST'})`}><Input value={f.customer.tax_id} onChange={setC('tax_id')} /></Field>
            <Field label="Address" className="sm:col-span-2"><Textarea rows={2} value={f.customer.address} onChange={setC('address')} /></Field>
          </div>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold">Details</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Issue date" required><Input type="date" value={f.issue_date} onChange={set('issue_date')} /></Field>
            <Field label="Due date"><Input type="date" value={f.due_date} onChange={set('due_date')} /></Field>
            <Field label="Currency"><Select value={f.currency} onChange={set('currency')} options={['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD']} /></Field>
          </div>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold">Items</h3>
          <div className="grid gap-2">
            <div className="hidden grid-cols-[1fr_70px_100px_80px_110px_32px] gap-2 px-1 text-xs font-semibold text-ink-2 sm:grid"><span>Description</span><span>Qty</span><span>Rate</span><span>{settings?.tax_label || 'Tax'} %</span><span className="text-right">Amount</span><span /></div>
            {f.items.map((it, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_70px_100px_80px_110px_32px] sm:items-center">
                <Input value={it.description} onChange={setItem(i, 'description')} placeholder="Description" className="col-span-2 sm:col-span-1" />
                <Input type="number" min="0" value={it.qty} onChange={setItem(i, 'qty')} aria-label="Quantity" />
                <Input type="number" min="0" value={it.rate} onChange={setItem(i, 'rate')} aria-label="Rate" />
                <Input type="number" min="0" max="100" value={it.tax_rate} onChange={setItem(i, 'tax_rate')} aria-label="Tax %" />
                <span className="text-right text-sm font-semibold tabular-nums">{cur(lineAmount(it) + lineTax(it), f.currency)}</span>
                <IconButton icon={Trash2} label="Remove line" tone="danger" onClick={() => setF((p) => ({ ...p, items: p.items.length > 1 ? p.items.filter((_, j) => j !== i) : p.items }))} />
              </div>
            ))}
            <Button variant="soft" size="sm" icon={Plus} className="justify-self-start" onClick={() => setF((p) => ({ ...p, items: [...p.items, { description: '', qty: 1, rate: '', tax_rate: p.items.at(-1)?.tax_rate ?? 18 }] }))}>Add line</Button>
          </div>
          <div className="mt-4 ml-auto grid max-w-xs gap-1.5 text-sm">
            <div className="flex justify-between"><span className="text-ink-2">Subtotal</span><span>{cur(subtotal, f.currency)}</span></div>
            <div className="flex justify-between"><span className="text-ink-2">{settings?.tax_label || 'Tax'}</span><span>{cur(tax, f.currency)}</span></div>
            <div className="flex items-center justify-between gap-3"><span className="text-ink-2">Discount</span><Input type="number" min="0" value={f.discount} onChange={set('discount')} className="h-8 w-28 text-right" /></div>
            <div className="flex justify-between border-t border-line pt-1.5 text-base font-bold"><span>Total</span><span>{cur(total, f.currency)}</span></div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Notes (shown on invoice)"><Textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
          <Field label="Terms & conditions"><Textarea rows={2} value={f.terms} onChange={set('terms')} /></Field>
        </div>
      </div>
    </Modal>
  )
}

function InvoiceSettingsModal({ settings, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ ...settings }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <FormModal
      title="Invoice settings"
      submitLabel="Save settings"
      onClose={onClose}
      onSubmit={async () => {
        await request(`${INV}/settings`, { method: 'PUT', body: { ...f, default_due_days: Number(f.default_due_days) || 0 } })
        onSaved()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Number prefix" hint={`Next invoice: ${f.prefix || ''}${settings.next_number ?? ''}`}><Input value={f.prefix} onChange={set('prefix')} /></Field>
        <Field label="Tax name"><Input value={f.tax_label} onChange={set('tax_label')} placeholder="GST, VAT…" /></Field>
        <Field label="Default currency"><Select value={f.currency} onChange={set('currency')} options={['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD']} /></Field>
        <Field label="Your tax ID (GSTIN)"><Input value={f.tax_id} onChange={set('tax_id')} /></Field>
        <Field label="Due in (days)"><Input type="number" min="0" value={f.default_due_days} onChange={set('default_due_days')} /></Field>
        <Field label="Bank / payment details" className="sm:col-span-2"><Textarea rows={2} value={f.bank_details} onChange={set('bank_details')} placeholder="Account name, number, IFSC, UPI ID" /></Field>
        <Field label="Default notes" className="sm:col-span-2"><Textarea rows={2} value={f.default_notes} onChange={set('default_notes')} /></Field>
        <Field label="Default terms" className="sm:col-span-2"><Textarea rows={2} value={f.default_terms} onChange={set('default_terms')} /></Field>
      </div>
    </FormModal>
  )
}

function InvoiceView({ id, settings, onClose, onChanged, onEdit }) {
  const res = useApi(`${INV}/${id}`)
  const inv = res.data?.results ?? res.stale?.results
  const profile = useApi('/api/admin/profile').stale?.profile
  // The browser names a "Save as PDF" file after the page title.
  const print = () => {
    const title = document.title
    document.title = `${inv.invoice_no}${inv.customer?.name ? ' - ' + inv.customer.name : ''}`
    window.print()
    document.title = title
  }
  const [pay, setPay] = useState({ amount: '', mode: 'upi', date: isoDay(), reference: '' })
  const [error, setError] = useState('')
  const act = async (fn) => {
    setError('')
    try {
      await fn()
      res.reload()
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }
  const setStatus = (status) => act(() => request(`${INV}/${id}/status`, { method: 'POST', body: { status } }))
  return (
    <Modal
      open
      size="lg"
      title={inv ? inv.invoice_no : 'Invoice'}
      onClose={onClose}
      footer={
        inv && (
          <>
            <Button variant="secondary" icon={Printer} onClick={print}>Print / PDF</Button>
            {inv.status === 'draft' && <Button variant="secondary" icon={Send} onClick={() => setStatus('sent')}>Mark sent</Button>}
            {inv.status !== 'void' && inv.status !== 'paid' && <Button variant="danger" icon={Ban} onClick={() => setStatus('void')}>Void</Button>}
            {inv.status === 'void' && <Button variant="secondary" onClick={() => setStatus('draft')}>Restore as draft</Button>}
            {inv.status !== 'void' && <Button icon={Pencil} onClick={onEdit}>Edit</Button>}
          </>
        )
      }
    >
      <InvoicePrint invoice={inv} settings={settings} profile={profile} />
      <LoadError res={res} what="the invoice" />
      {error && <Notice tone="error" className="mb-3">{error}</Notice>}
      {!inv ? (
        <div className="grid min-h-32 place-items-center text-sm text-ink-2">Loading…</div>
      ) : (
        <div className="grid gap-5 text-sm">
          <div className="flex flex-wrap justify-between gap-4">
            <div>
              <div className="text-xs text-ink-2 uppercase">Bill to</div>
              <div className="font-bold">{inv.customer?.name}</div>
              <div className="text-ink-2 whitespace-pre-line">{[inv.customer?.email, inv.customer?.phone, inv.customer?.address, inv.customer?.tax_id && `${settings?.tax_label || 'Tax'} ID: ${inv.customer.tax_id}`].filter(Boolean).join('\n')}</div>
            </div>
            <InfoList items={[['Status', <StatusBadge key="s" status={inv.display_status || inv.status} />], ['Issued', fmtDate(inv.issue_date)], ['Due', fmtDate(inv.due_date)]]} />
          </div>
          <Table
            footer={false}
            rows={(inv.items || []).map((it, i) => ({ ...it, id: i }))}
            columns={[
              { key: 'description', label: 'Description' },
              { key: 'qty', label: 'Qty' },
              { key: 'rate', label: 'Rate', render: (r) => cur(r.rate, inv.currency) },
              { key: 'tax_rate', label: 'Tax', render: (r) => `${r.tax_rate}%` },
              { key: 'amount', label: 'Amount', align: 'right', render: (r) => cur((r.amount ?? 0) + (r.tax ?? 0), inv.currency) },
            ]}
          />
          <div className="ml-auto grid w-full max-w-xs gap-1">
            {[['Subtotal', inv.subtotal], [settings?.tax_label || 'Tax', inv.tax_total], ['Discount', -(inv.discount || 0)], ['Total', inv.total], ['Paid', inv.amount_paid], ['Balance', inv.balance]].map(([k, v]) => (
              <div key={k} className={cx('flex justify-between', (k === 'Total' || k === 'Balance') && 'font-bold')}><span className="text-ink-2">{k}</span><span>{cur(v, inv.currency)}</span></div>
            ))}
          </div>
          <div>
            <h3 className="mb-2 font-bold">Payments</h3>
            <Table
              footer={false}
              rows={withIds(inv.payments).map((p, i) => ({ ...p, id: p.id || p._id || String(i) }))}
              empty="No payments recorded."
              columns={[
                { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
                { key: 'amount', label: 'Amount', render: (r) => cur(r.amount, inv.currency) },
                { key: 'mode', label: 'Mode', render: (r) => r.mode?.toUpperCase() },
                { key: 'reference', label: 'Reference', render: (r) => r.reference || '—' },
                { key: 'x', label: '', align: 'right', render: (r) => <IconButton icon={Trash2} label="Delete payment" tone="danger" onClick={() => act(() => request(`${INV}/${id}/payments/${r.id}`, { method: 'DELETE' }))} /> },
              ]}
            />
            {inv.status !== 'void' && inv.balance > 0 && (
              <form
                className="mt-3 grid gap-2 rounded-xl bg-page p-3 sm:grid-cols-[1fr_1fr_1fr_1.4fr_auto] sm:items-end"
                onSubmit={(e) => {
                  e.preventDefault()
                  act(() => request(`${INV}/${id}/payments`, { method: 'POST', body: { ...pay, amount: Number(pay.amount) } })).then(() => setPay((p) => ({ ...p, amount: '', reference: '' })))
                }}
              >
                <Field label="Amount"><Input type="number" min="0.01" step="any" value={pay.amount} onChange={(e) => setPay((p) => ({ ...p, amount: e.target.value }))} placeholder={String(inv.balance)} /></Field>
                <Field label="Mode"><Select value={pay.mode} onChange={(e) => setPay((p) => ({ ...p, mode: e.target.value }))} options={PAY_MODES.map((m) => ({ value: m, label: m.toUpperCase() }))} /></Field>
                <Field label="Date"><Input type="date" value={pay.date} onChange={(e) => setPay((p) => ({ ...p, date: e.target.value }))} /></Field>
                <Field label="Reference"><Input value={pay.reference} onChange={(e) => setPay((p) => ({ ...p, reference: e.target.value }))} placeholder="UTR / cheque no." /></Field>
                <Button type="submit" disabled={!(Number(pay.amount) > 0)}>Record</Button>
              </form>
            )}
          </div>
          {(inv.notes || inv.terms) && <div className="grid gap-2 text-xs text-ink-2">{inv.notes && <p><b>Notes:</b> {inv.notes}</p>}{inv.terms && <p><b>Terms:</b> {inv.terms}</p>}</div>}
        </div>
      )}
    </Modal>
  )
}

export function InvoicesPage() {
  const [tab, setTab] = useState('')
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(`${tab}|${search}`)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const settings = useApi(`${INV}/settings`)
  const s = settings.stale?.results
  const res = useApi(INV, { page, limit: 20, status: tab, search })
  const shown = res.data ?? res.stale
  const summary = shown?.summary
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    res.reload()
    settings.reload()
  }

  return (
    <>
      <PageHeader
        preview={false}
        title="Invoices"
        subtitle="GST invoices for students and institutions."
        actions={<><Button variant="secondary" icon={Settings} onClick={() => s && setModal('settings')} disabled={!s}>Settings</Button><Button icon={Plus} onClick={() => setModal({ edit: null })} disabled={!s}>New invoice</Button></>}
      />
      <StatGrid>
        <StatCard icon={Wallet} label="Outstanding" value={summary ? cur(summary.outstanding, s?.currency) : '…'} />
        <StatCard icon={Receipt} label="Overdue" value={summary ? cur(summary.overdue, s?.currency) : '…'} sub={summary ? plural(summary.overdue_count, 'invoice') : undefined} tone="red" />
        <StatCard icon={TrendingUp} label="Received this month" value={summary ? cur(summary.received_this_month, s?.currency) : '…'} tone="green" />
        <StatCard icon={Pencil} label="Drafts" value={summary ? summary.drafts : '…'} tone="amber" />
      </StatGrid>
      <Tabs tabs={INV_TABS} value={tab} onChange={setTab} className="mb-4" />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="invoices" />
      <Toolbar><SearchInput placeholder="Search number or customer…" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
      <Table
        loading={res.loading}
        rows={withIds(shown?.results)}
        empty="No invoices here."
        pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'no', label: 'Number', render: (r) => <button type="button" onClick={() => setModal({ view: r.id })}><code className="text-xs font-semibold text-brand">{r.invoice_no}</code></button> },
          { key: 'c', label: 'Customer', render: (r) => <Person name={r.customer?.name || '—'} sub={r.customer?.email} /> },
          { key: 'issued', label: 'Issued', render: (r) => fmtDate(r.issue_date) },
          { key: 'due', label: 'Due', render: (r) => fmtDate(r.due_date) },
          { key: 'total', label: 'Total', render: (r) => <b>{cur(r.total, r.currency)}</b> },
          { key: 'bal', label: 'Balance', render: (r) => cur(r.balance ?? r.total - (r.amount_paid || 0), r.currency) },
          { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.display_status || r.status} /> },
          { key: 'a', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end"><IconButton icon={Eye} label="View" tone="brand" onClick={() => setModal({ view: r.id })} />{r.status === 'draft' && <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} />}</div> },
        ]}
      />
      {modal === 'settings' && <InvoiceSettingsModal settings={s} onClose={() => setModal(null)} onSaved={() => done('Invoice settings saved.')} />}
      {modal?.view && <InvoiceView id={modal.view} settings={s} onClose={() => setModal(null)} onChanged={res.reload} onEdit={async () => setModal({ edit: (await request(`${INV}/${modal.view}`)).results })} />}
      {modal && 'edit' in modal && <InvoiceEditor invoice={modal.edit} settings={s} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.del && (
        <ConfirmModal
          title="Delete draft?"
          message={`Draft ${modal.del.invoice_no} will be deleted.`}
          onConfirm={async () => {
            await request(`${INV}/${modal.del.id}`, { method: 'DELETE' })
            done('Draft deleted.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Enquiries ================= */
const ENQ = '/api/admin/enquiry/'

export function EnquiriesPage() {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const res = useApi(ENQ, { page, size: 20, search })
  const shown = res.data ?? res.stale
  return (
    <>
      <PageHeader preview={false} title="Enquiries" subtitle="Messages from your website's contact form and Meta lead ads." />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="enquiries" />
      <Toolbar><SearchInput placeholder="Search by name, email, mobile, subject…" className="sm:max-w-md" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
      <Table
        loading={res.loading}
        rows={withIds(shown?.results)}
        empty={search ? 'No enquiries match.' : 'No enquiries yet.'}
        pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'date', label: 'Date', className: 'whitespace-nowrap', render: (r) => fmtDate(r.created_at ?? r.createdAt ?? r.date) },
          { key: 'name', label: 'Name', render: (r) => <Person name={r.name || 'Unknown'} sub={[r.email, r.mobile].filter(Boolean).join(' · ')} /> },
          { key: 'subject', label: 'Subject', className: 'font-semibold', render: (r) => r.subject || '—' },
          { key: 'message', label: 'Message', className: 'max-w-xs text-ink-2', render: (r) => <span className="line-clamp-2">{r.message || '—'}</span> },
          { key: 'comment', label: 'Comment', render: (r) => (r.comment ? <button type="button" onClick={() => setModal({ comment: r })}><Badge tone="green">{r.comment}</Badge></button> : <Button size="sm" variant="ghost" icon={MessageSquare} onClick={() => setModal({ comment: r })}>Add</Button>) },
          { key: 'a', label: 'Action', align: 'right', render: (r) => <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} /> },
        ]}
      />
      {modal?.comment && <CommentModal row={modal.comment} onClose={() => setModal(null)} onSaved={() => { setModal(null); res.reload() }} />}
      {modal?.del && (
        <ConfirmModal
          title="Delete enquiry?"
          message={`The enquiry from ${modal.del.name || 'this person'} will be deleted.`}
          onConfirm={async () => {
            await request(`${ENQ}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            setNotice({ tone: 'success', text: 'Enquiry deleted.' })
            res.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

function CommentModal({ row, onClose, onSaved }) {
  const [comment, setComment] = useState(row.comment || '')
  return (
    <FormModal
      title="Comment"
      size="sm"
      onClose={onClose}
      onSubmit={async () => {
        if (!comment.trim()) throw new Error('Write a comment.')
        await request(`${ENQ}${row.id}/comment`, { method: 'PUT', body: { comment: comment.trim() } })
        onSaved()
      }}
    >
      <div className="rounded-xl bg-page p-3 text-sm"><b>{row.name}</b>{row.message && <p className="mt-1 text-ink-2">{row.message}</p>}</div>
      <Field label="Your note (eg. follow-up status)"><Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} autoFocus /></Field>
    </FormModal>
  )
}

/* ================= Meta ads ================= */
const META = '/api/admin/meta-ads/'
const RANGES = [
  ['today', 'Today'],
  ['yesterday', 'Yesterday'],
  ['last_7d', 'Last 7 days'],
  ['last_30d', 'Last 30 days'],
  ['last_90d', 'Last 90 days'],
  ['this_month', 'This month'],
  ['last_month', 'Last month'],
]

export function MetaAdsPage() {
  const [range, setRange] = useState('last_7d')
  const settings = useApi(`${META}settings`)
  const s = settings.stale?.results
  const connected = !!(s?.ad_account_id && s?.access_token_set)
  const insights = useApi(connected ? `${META}insights` : null, { date_preset: range })
  const ins = insights.data?.results ?? insights.stale?.results
  const c = ins?.currency || 'INR'
  const [form, setForm] = useState(null)
  const f = form ?? { pixel_id: s?.pixel_id || '', ad_account_id: s?.ad_account_id || '', page_id: s?.page_id || '', access_token: '' }
  const setFf = (k) => (e) => setForm({ ...f, [k]: e.target.value })
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState(null)
  const run = async (key, fn) => {
    setBusy(key)
    setNotice(null)
    try {
      await fn()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setBusy('')
    }
  }
  const t = ins?.totals

  return (
    <>
      <PageHeader preview={false} title="Meta ads" subtitle="Facebook & Instagram ad performance and lead ads." actions={connected && <Select className="w-44" value={range} onChange={(e) => setRange(e.target.value)} options={RANGES.map(([value, label]) => ({ value, label }))} />} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={settings} what="Meta ads settings" />
      {connected && (
        <StatGrid>
          <StatCard icon={IndianRupee} label="Spend" value={t ? cur(t.spend, c) : '…'} />
          <StatCard icon={Eye} label="Impressions" value={t ? t.impressions.toLocaleString() : '…'} tone="purple" sub={t ? `Reach ${t.reach.toLocaleString()}` : undefined} />
          <StatCard icon={TrendingUp} label="Clicks" value={t ? t.clicks.toLocaleString() : '…'} tone="green" sub={t ? `CTR ${t.ctr.toFixed(2)}%` : undefined} />
          <StatCard icon={MessageSquare} label="Leads" value={t ? t.leads.toLocaleString() : '…'} tone="amber" sub={t?.cpl != null ? `${cur(t.cpl, c)} per lead` : undefined} />
        </StatGrid>
      )}
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Card title="Ad performance" padded={false}>
          {!connected ? (
            <div className="p-5"><EmptyState icon={TrendingUp} title="Connect your ad account" text="Enter your Meta ad account ID and an access token on the right to see campaign results here." /></div>
          ) : (
            <div className="p-3">
              <LoadError res={insights} what="ad insights" />
              <Table
                footer={false}
                loading={insights.loading}
                rows={(ins?.campaigns ?? []).map((r) => ({ ...r, id: r.id || r.name }))}
                empty="No campaign activity in this period."
                columns={[
                  { key: 'name', label: 'Campaign', className: 'font-semibold' },
                  { key: 'spend', label: 'Spend', render: (r) => cur(r.spend, c) },
                  { key: 'clicks', label: 'Clicks', render: (r) => r.clicks.toLocaleString() },
                  { key: 'ctr', label: 'CTR', render: (r) => `${r.ctr.toFixed(2)}%` },
                  { key: 'leads', label: 'Leads', render: (r) => r.leads },
                  { key: 'cpl', label: 'Cost / lead', render: (r) => (r.cpl != null ? cur(r.cpl, c) : '—') },
                ]}
              />
            </div>
          )}
        </Card>
        <div className="grid content-start gap-4">
          <Card title="Connection" actions={connected ? <Badge tone="green" dot>Connected</Badge> : <Badge dot>Not connected</Badge>}>
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                run('save', async () => {
                  await request(`${META}settings`, { method: 'PUT', body: f })
                  setForm(null)
                  settings.reload()
                  setNotice({ tone: 'success', text: 'Meta ads settings saved.' })
                })
              }}
            >
              {s?.ad_account_name && <p className="text-sm"><b>{s.ad_account_name}</b>{s.page_name ? ` · ${s.page_name}` : ''}</p>}
              <Field label="Pixel ID"><Input value={f.pixel_id} onChange={setFf('pixel_id')} placeholder="eg. 123456789012345" /></Field>
              <Field label="Ad account ID"><Input value={f.ad_account_id} onChange={setFf('ad_account_id')} placeholder="act_1234567890" /></Field>
              <Field label="Facebook page ID" hint="For lead ads"><Input value={f.page_id} onChange={setFf('page_id')} placeholder="eg. 102938475610293" /></Field>
              <Field label="Access token" hint={s?.access_token_set ? 'A token is saved. Leave blank to keep it.' : undefined}><Input type="password" value={f.access_token} onChange={setFf('access_token')} placeholder="Paste a long-lived or system user token" autoComplete="off" /></Field>
              <div className="flex gap-2">
                <Button icon={Save} type="submit" disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save'}</Button>
                {s?.access_token_set && <Button variant="danger" disabled={!!busy} onClick={() => run('disc', async () => { await request(`${META}connection`, { method: 'DELETE' }); setForm(null); settings.reload() })}>Disconnect</Button>}
              </div>
            </form>
          </Card>
          <Card title="Lead ads">
            <p className="text-xs text-ink-2">New leads are added to <Link to="/enquiries" className="text-brand underline">Enquiries</Link>{s?.webhook_subscribed ? ' automatically' : ' when you sync'}. Last sync: {s?.last_lead_sync ? fmtDateTime(s.last_lead_sync) : 'never'}.</p>
            <Button
              variant="secondary"
              icon={RefreshCw}
              className="mt-3"
              disabled={!s?.page_id || !!busy}
              onClick={() => run('sync', async () => {
                const r = (await request(`${META}sync-leads`, { method: 'POST' })).results
                setNotice({ tone: 'success', text: `Synced ${plural(r.forms, 'lead form')}: ${plural(r.added, 'new lead')} added to Enquiries.` })
                settings.reload()
              })}
            >
              {busy === 'sync' ? 'Syncing…' : 'Sync leads now'}
            </Button>
          </Card>
        </div>
      </div>
    </>
  )
}

/* ================= Blog ================= */
const BLOG = '/api/admin/blog/'

export function BlogPage() {
  const [text, setText] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(`${search}|${category}|${status}`)
  const categories = useApi(`${BLOG}categories`).stale?.categories ?? []
  const res = useApi(BLOG, { page, limit: 12, search, category, status })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results)
  return (
    <>
      <PageHeader preview={false} title="Blog" subtitle="Articles on your website." actions={<Button icon={Plus} to="/blog/new">New post</Button>} />
      <LoadError res={res} what="blog posts" />
      <Toolbar>
        <SearchInput placeholder="Search by title…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-44" value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
        <Select className="sm:w-36" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }]} />
      </Toolbar>
      {!shown && res.loading ? (
        <Card><div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading posts…</div></Card>
      ) : rows.length === 0 ? (
        <EmptyState icon={Pencil} title="No posts found" text="Write your first article for your website." action={<Button icon={Plus} to="/blog/new">New post</Button>} />
      ) : (
        <>
          <div className={cx('grid gap-4 md:grid-cols-2 xl:grid-cols-3', res.loading && 'opacity-60')}>
            {rows.map((p) => (
              <Link key={p.id} to={`/blog/${p.id}`} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-sm shadow-ink/5 transition hover:shadow-lg">
                {p.image ? <img src={p.image} alt="" className="h-36 w-full object-cover" /> : <div className="h-36 bg-linear-135 from-brand-light via-brand to-brand-dark" />}
                <div className="grid gap-2 p-4">
                  <div className="flex items-center gap-2"><Badge tone="blue">{p.category || 'General'}</Badge><StatusBadge status={p.status === 'published' ? 'Published' : 'Draft'} /></div>
                  <div className="font-bold group-hover:text-brand">{p.title}</div>
                  <div className="flex justify-between text-xs text-ink-2"><span>{fmtDate(p.published_at || p.updated_at || p.created_at)}</span>{p.views != null && <span>{Number(p.views).toLocaleString()} views</span>}</div>
                </div>
              </Link>
            ))}
          </div>
          {(shown?.total ?? 0) > 12 && <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white"><Pagination page={page} pageSize={12} total={shown.total} onPage={setPage} /></div>}
        </>
      )}
    </>
  )
}

const blankPost = { title: '', slug: '', category: 'General', excerpt: '', content: '', image: '', status: 'draft', seo_description: '', seo_keywords: '' }

export function BlogEditorPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const res = useApi(id ? `${BLOG}${id}` : null)
  const categories = useApi(`${BLOG}categories`).stale?.categories ?? []
  const loaded = id ? res.data?.results ?? res.stale?.results : null
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [confirm, setConfirm] = useState(false)
  if (id && !loaded) return <DetailState res={res} back={{ to: '/blog', label: 'Blog' }} what="this post" />
  const p = edit ?? { ...blankPost, ...(loaded || {}) }
  const set = (k) => (e) => setEdit({ ...p, [k]: e.target.value })
  const readTime = Math.max(1, Math.round((p.content || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200))

  async function save(status) {
    if (!p.title.trim()) return setNotice({ tone: 'error', text: 'Enter a title.' })
    setBusy(true)
    setNotice(null)
    const body = Object.fromEntries(Object.keys(blankPost).map((k) => [k, p[k] ?? '']))
    body.title = body.title.trim()
    body.status = status
    try {
      if (id) {
        await request(`${BLOG}${id}`, { method: 'PUT', body })
        setEdit(null)
        res.reload()
        setNotice({ tone: 'success', text: status === 'published' ? 'Post published.' : 'Draft saved.' })
      } else {
        const r = await request(BLOG, { method: 'POST', body })
        navigate(`/blog/${idOf(r?.results?._id ?? r?.results?.id)}`, { replace: true })
      }
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        preview={false}
        title={id ? 'Edit post' : 'New post'}
        back={{ to: '/blog', label: 'Blog' }}
        actions={
          <>
            <Button variant="secondary" onClick={() => save('draft')} disabled={busy}>{p.status === 'published' && id ? 'Unpublish' : 'Save draft'}</Button>
            <Button icon={Send} onClick={() => save('published')} disabled={busy}>{busy ? 'Saving…' : p.status === 'published' && id ? 'Update' : 'Publish'}</Button>
          </>
        }
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card>
          <input placeholder="Post title" value={p.title} onChange={set('title')} className="mb-4 w-full text-2xl font-extrabold outline-none placeholder:text-ink-2/50" />
          <PostEditor resetKey={idOf(loaded?._id) || 'new'} value={p.content} onChange={(html) => setEdit((prev) => ({ ...(prev ?? p), content: html }))} />
          <p className="mt-2 text-xs text-ink-2">About {readTime} min read</p>
        </Card>
        <div className="grid content-start gap-4">
          <Card title="Post settings">
            <div className="grid gap-4">
              <Field label="Cover image"><FileField endpoint="/api/admin/media/upload" value={p.image} onChange={(url) => setEdit({ ...p, image: url })} /></Field>
              <Field label="Category">
                <Input list="blog-categories" value={p.category} onChange={set('category')} />
                <datalist id="blog-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="URL slug"><Input value={p.slug} onChange={set('slug')} placeholder="auto from title" /></Field>
              <Field label="Excerpt" hint={`${(p.excerpt || '').length}/300`}><Textarea rows={3} maxLength={300} value={p.excerpt} onChange={set('excerpt')} placeholder="Short summary shown on the blog list" /></Field>
            </div>
          </Card>
          <Card title="SEO">
            <div className="grid gap-4">
              <Field label="Meta description" hint={`${(p.seo_description || '').length}/160 recommended`}><Textarea rows={3} maxLength={300} value={p.seo_description} onChange={set('seo_description')} placeholder="What searchers see under your title in Google." /></Field>
              <Field label="Keywords" hint="Comma-separated, up to 15"><Input value={p.seo_keywords} onChange={set('seo_keywords')} placeholder="jee, preparation, tips" /></Field>
            </div>
          </Card>
          {id && <Button variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Delete this post</Button>}
        </div>
      </div>
      {confirm && (
        <ConfirmModal
          title="Delete post?"
          message={`"${p.title}" will be deleted from your website.`}
          onConfirm={async () => {
            await request(`${BLOG}${id}`, { method: 'DELETE' })
            navigate('/blog', { replace: true })
          }}
          onClose={() => setConfirm(false)}
        />
      )}
    </>
  )
}

