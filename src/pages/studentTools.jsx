// ID cards, offline exams and certificates (the Students section's tools).
// Backend: idcardTemplatesController.py (/api/admin/idcards), offlineExamController.py (/api/admin/offline-exams),
// certificateController.py (/api/admin/certificates).
import { Award, BookCheck, Download, Eye, FileUp, Image, Pencil, Plus, Printer, QrCode, Save, Trash2, Type, Upload, UserRound, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { request, SITE_URL } from '../api/client'
import { useApi } from '../api/useApi'
import { ConfirmModal, DetailState, FormModal, LoadError, PageNotice } from '../components/dialogs'
import QrImage from '../components/QrImage'
import {
  Badge,
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Person,
  SearchInput,
  Select,
  StatCard,
  StatGrid,
  Table,
  Textarea,
  Toolbar,
  cx,
} from '../components/ui'
import { fmtDate, idOf, isoDay, plural, withIds } from '../lib/format'
import { useDebounced, usePage, useSelection } from '../lib/hooks'
import ScoreBar from '../components/ScoreBar'

/* ================= Shared: design canvas & printing ================= */

const uid = () => `el_${Math.random().toString(36).slice(2, 9)}`
const clamp = (v, min, max) => Math.min(Math.max(v, min), max)

/**
 * Absolutely-positioned design elements at their native size × zoom.
 * resolve(el) → text for text elements; image(el) → URL for photo/logo/image; qr(el) → QR text.
 * Editable: drag to move, drag the corner to resize; onChange(elements), onSelect(id).
 */
function DesignCanvas({ side, width, height, zoom = 1, resolve, image, qr, editable, selected, onSelect, onChange, className }) {
  const drag = useRef(null)
  const els = side.elements || []
  const start = (e, el, mode) => {
    if (!editable) return
    e.stopPropagation()
    e.preventDefault()
    onSelect?.(el.id)
    drag.current = { id: el.id, mode, x: e.clientX, y: e.clientY, orig: { ...el } }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = (e) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.x) / zoom
    const dy = (e.clientY - d.y) / zoom
    onChange(
      els.map((el) => {
        if (el.id !== d.id) return el
        return d.mode === 'move'
          ? { ...el, x: Math.round(clamp(d.orig.x + dx, 0, width - el.w)), y: Math.round(clamp(d.orig.y + dy, 0, height - el.h)) }
          : { ...el, w: Math.round(clamp(d.orig.w + dx, 12, width - el.x)), h: Math.round(clamp(d.orig.h + dy, 12, height - el.y)) }
      }),
    )
  }
  return (
    <div
      className={cx('relative overflow-hidden rounded-lg shadow-lg [print-color-adjust:exact]', className)}
      style={{ width: width * zoom, height: height * zoom, background: side.background ? `url('${side.background}') center/cover` : side.color || '#3b5bdb', touchAction: editable ? 'none' : undefined }}
      onPointerDown={() => editable && onSelect?.(null)}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
    >
      {els.map((el) => {
        const style = { left: el.x * zoom, top: el.y * zoom, width: el.w * zoom, height: el.h * zoom }
        const on = editable && selected === el.id
        let inner
        if (el.type === 'text') {
          inner = (
            <div className="size-full overflow-hidden px-0.5 leading-tight whitespace-nowrap" style={{ fontSize: el.fontSize * zoom, fontWeight: el.fontWeight, color: el.color, textAlign: el.align }}>
              {resolve(el)}
            </div>
          )
        } else if (el.type === 'qr') {
          const text = qr(el)
          inner = text ? <QrImage text={text} size={Math.max(32, Math.round(Math.min(el.w, el.h) * zoom))} className="size-full bg-white" /> : <div className="grid size-full place-items-center bg-white/80 text-[10px] text-ink-2"><QrCode className="size-1/2" /></div>
        } else {
          const src = image(el)
          inner = src ? (
            <img src={src} alt="" className="size-full" style={{ objectFit: el.type === 'photo' ? 'cover' : 'contain', borderRadius: (el.borderRadius || 0) * zoom, border: el.type === 'photo' ? `2px solid ${el.borderColor || '#fff'}` : undefined }} />
          ) : (
            <div className="grid size-full place-items-center bg-black/10 text-[10px] text-ink-2" style={{ borderRadius: (el.borderRadius || 0) * zoom }}>{el.type === 'photo' ? <UserRound className="size-1/2" /> : 'Image'}</div>
          )
        }
        return (
          <div key={el.id} className={cx('absolute', editable && 'cursor-move', on && 'outline-2 outline-offset-1 outline-brand outline-dashed')} style={style} onPointerDown={(e) => start(e, el, 'move')}>
            {inner}
            {on && <span className="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-sm border-2 border-white bg-brand" onPointerDown={(e) => start(e, el, 'resize')} />}
          </div>
        )
      })}
    </div>
  )
}

/** Renders children into <body> only while printing (the rest of the app is hidden). */
function PrintArea({ children, landscape }) {
  return createPortal(
    <div className="print-area hidden print:block">
      <style>{`@media print { body > *:not(.print-area) { display: none !important; } .print-area { display: block !important; } @page { margin: 10mm; ${landscape ? 'size: landscape;' : ''} } * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }`}</style>
      {children}
    </div>,
    document.body,
  )
}

/* ================= Designer (ID cards & certificates) ================= */

const KINDS = {
  idcard: {
    api: '/api/admin/idcards/',
    assets: 'formats',
    title: 'ID card designer',
    back: { to: '/idcards', label: 'ID cards' },
    width: 325,
    height: 204,
    zoom: 2,
    sides: ['front', 'back'],
    color: '#3b5bdb',
    sample: { name: 'Alex Morgan', email: 'alex.morgan@example.com', mobile: '+91 98765 43210', studentId: 'STU-A1B2C3', validTill: '31 Mar 2027', orgName: 'Your Institute' },
    fields: [['name', 'Student name'], ['email', 'Email'], ['mobile', 'Mobile'], ['studentId', 'Student ID'], ['validTill', 'Valid till'], ['orgName', 'Institute name'], ['custom', 'Custom text']],
    tools: [
      ['text', Type, 'Text', () => ({ x: 90, y: 20, w: 160, h: 22, field: 'name', text: '', fontSize: 14, fontWeight: '700', color: '#111111', align: 'left' })],
      ['photo', UserRound, 'Photo box', () => ({ x: 15, y: 15, w: 70, h: 84, borderRadius: 8, borderColor: '#3b5bdb' })],
      ['qr', QrCode, 'QR code', () => ({ x: 240, y: 130, w: 60, h: 60 })],
      ['logo', Image, 'Logo', () => ({ x: 15, y: 15, w: 36, h: 36 })],
    ],
  },
  certificate: {
    api: '/api/admin/certificates/',
    assets: 'assets',
    title: 'Certificate designer',
    back: { to: '/certificates', label: 'Certificates' },
    width: 700,
    height: 495,
    zoom: 1,
    sides: null,
    color: '#1c4587',
    sample: { studentName: 'Alex Morgan', achievement: 'Term 1 Examination — Distinction', scoreLine: 'Scored 92% (Grade A+) — PASS', date: '31 Mar 2027', orgName: 'Your Institute' },
    fields: [['studentName', 'Student name'], ['achievement', 'Achievement / title'], ['scoreLine', 'Score / result line'], ['date', 'Issue date'], ['orgName', 'Institute name'], ['custom', 'Custom text']],
    tools: [
      ['text', Type, 'Text', () => ({ x: 150, y: 200, w: 400, h: 40, field: 'studentName', text: '', fontSize: 28, fontWeight: '700', color: '#1c4587', align: 'center' })],
      ['image', Image, 'Image (logo / signature / seal)', () => ({ x: 30, y: 30, w: 90, h: 90, image: null })],
      ['qr', QrCode, 'Verification QR', () => ({ x: 590, y: 400, w: 70, h: 70 })],
    ],
  },
}

function Designer({ kind }) {
  const K = KINDS[kind]
  const [params, setParams] = useSearchParams()
  const designId = params.get('id')
  const loaded = useApi(designId ? `${K.api}designs/${designId}` : null)
  const assets = useApi(`${K.api}${K.assets}`)
  const profile = useApi('/api/admin/profile').stale?.profile
  const assetRows = withIds(assets.stale?.results)
  const blank = () => ({ background: null, color: K.color, elements: [] })
  const [state, setState] = useState(null) // {for, name, sides: {front, back} | {main}}
  const [sideKey, setSideKey] = useState(K.sides ? 'front' : 'main')
  const [sel, setSel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [confirm, setConfirm] = useState(null) // {design} | {asset}
  const designs = useApi(`${K.api}designs`)
  const navigate = useNavigate()
  const d = loaded.data?.results

  if (designId && !d && !state) return <DetailState res={loaded} title={K.title} back={K.back} what="this design" />
  const s =
    state?.for === (designId || 'new')
      ? state
      : {
          for: designId || 'new',
          name: d?.name || '',
          sides: K.sides ? { front: { ...blank(), ...(d?.front || {}) }, back: { ...blank(), ...(d?.back || {}) } } : { main: { ...blank(), background: d?.background ?? null, color: d?.color || K.color, elements: d?.elements || [] } },
        }
  const side = s.sides[sideKey]
  const setSide = (patch) => setState({ ...s, sides: { ...s.sides, [sideKey]: { ...side, ...patch } } })
  const el = side.elements.find((x) => x.id === sel)
  const setEl = (patch) => setSide({ elements: side.elements.map((x) => (x.id === sel ? { ...x, ...patch } : x)) })
  const sample = { ...K.sample, orgName: profile?.site_title || K.sample.orgName }

  async function uploadAsset(file) {
    if (!file) return null
    setUploading(true)
    try {
      const body = new FormData()
      body.append('files', file)
      const r = await request(`${K.api}${K.assets}`, { method: 'POST', body })
      if (r.errors?.length) throw new Error(r.errors[0])
      assets.reload()
      return r.results?.[0]?.image || null
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
      return null
    } finally {
      setUploading(false)
    }
  }

  async function save() {
    if (!s.name.trim()) return setNotice({ tone: 'error', text: 'Give this design a name first.' })
    setBusy(true)
    setNotice(null)
    const body = K.sides ? { name: s.name.trim(), front: s.sides.front, back: s.sides.back } : { name: s.name.trim(), ...s.sides.main }
    try {
      if (designId) await request(`${K.api}designs/${designId}`, { method: 'PUT', body })
      else {
        const r = await request(`${K.api}designs`, { method: 'POST', body })
        const newId = idOf(r?.results?._id)
        setState({ ...s, for: newId })
        setParams({ id: newId }, { replace: true })
      }
      setNotice({ tone: 'success', text: 'Design saved.' })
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
        title={K.title}
        back={K.back}
        actions={
          <>
            <Select
              className="w-52"
              aria-label="Open a saved design"
              value={designId || ''}
              onChange={(e) => { setSel(null); setParams(e.target.value ? { id: e.target.value } : {}) }}
              options={[{ value: '', label: '+ New design' }, ...withIds(designs.stale?.results).map((x) => ({ value: x.id, label: x.name || 'Untitled' }))]}
            />
            {designId && <Button variant="danger" icon={Trash2} onClick={() => setConfirm({ design: designId })}>Delete</Button>}
            <Button icon={Save} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save design'}</Button>
          </>
        }
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <Card>
          <Field label="Design name"><Input value={s.name} onChange={(e) => setState({ ...s, name: e.target.value })} placeholder="e.g. Blue gradient 2026" /></Field>
          {K.sides && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {K.sides.map((x) => <Button key={x} variant={sideKey === x ? 'soft' : 'secondary'} size="sm" onClick={() => { setSideKey(x); setSel(null) }}>{x === 'front' ? 'Front' : 'Back'}</Button>)}
            </div>
          )}
          <div className="mt-5 mb-2 text-xs font-bold text-ink-2 uppercase">Add element</div>
          <div className="grid gap-2">
            {K.tools.map(([type, Icon, label, make]) => (
              <Button key={type} variant="secondary" icon={Icon} className="justify-start" onClick={() => { const id = uid(); setSide({ elements: [...side.elements, { id, type, ...make() }] }); setSel(id) }}>{label}</Button>
            ))}
          </div>
          <div className="mt-5 mb-2 text-xs font-bold text-ink-2 uppercase">Background</div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Colour"><Input type="color" value={side.color || K.color} onChange={(e) => setSide({ color: e.target.value })} className="p-1" /></Field>
            <Field label="Image">
              <Select value={side.background || ''} onChange={(e) => setSide({ background: e.target.value || null })} options={[{ value: '', label: 'None (colour)' }, ...assetRows.map((a) => ({ value: a.image, label: a.name }))]} />
            </Field>
          </div>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand">
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const url = await uploadAsset(f); if (url) setSide({ background: url }) }} />
            <Upload className="size-3.5" />{uploading ? 'Uploading…' : 'Upload a background'}
          </label>
          {assetRows.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-xs font-semibold text-ink-2">Uploaded images ({assetRows.length})</summary>
              <ul className="mt-2 grid gap-1.5">
                {assetRows.map((a) => (
                  <li key={a.id} className="flex items-center gap-2">
                    <img src={a.image} alt="" className="size-8 rounded border border-line object-cover" />
                    <span className="min-w-0 flex-1 truncate text-xs">{a.name}</span>
                    <IconButton icon={Trash2} label={`Delete ${a.name}`} tone="danger" onClick={() => setConfirm({ asset: a })} />
                  </li>
                ))}
              </ul>
            </details>
          )}

          {el && (
            <div className="mt-5 grid gap-3 border-t border-line pt-4">
              <div className="flex items-center justify-between text-xs font-bold text-ink-2 uppercase">{el.type}<IconButton icon={Trash2} label="Delete element" tone="danger" onClick={() => { setSide({ elements: side.elements.filter((x) => x.id !== sel) }); setSel(null) }} /></div>
              {el.type === 'text' && (
                <>
                  <Field label="Shows"><Select value={el.field} onChange={(e) => setEl({ field: e.target.value })} options={K.fields.map(([value, label]) => ({ value, label }))} /></Field>
                  {el.field === 'custom' && <Field label="Custom text"><Input value={el.text || ''} onChange={(e) => setEl({ text: e.target.value })} /></Field>}
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Size"><Input type="number" min="6" max="96" value={el.fontSize} onChange={(e) => setEl({ fontSize: Number(e.target.value) || 12 })} /></Field>
                    <Field label="Weight"><Select value={el.fontWeight} onChange={(e) => setEl({ fontWeight: e.target.value })} options={[{ value: '400', label: 'Normal' }, { value: '600', label: 'Semi-bold' }, { value: '700', label: 'Bold' }]} /></Field>
                    <Field label="Colour"><Input type="color" value={el.color} onChange={(e) => setEl({ color: e.target.value })} className="p-1" /></Field>
                    <Field label="Align"><Select value={el.align} onChange={(e) => setEl({ align: e.target.value })} options={['left', 'center', 'right'].map((a) => ({ value: a, label: a[0].toUpperCase() + a.slice(1) }))} /></Field>
                  </div>
                </>
              )}
              {el.type === 'photo' && (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Corner radius"><Input type="number" min="0" value={el.borderRadius ?? 0} onChange={(e) => setEl({ borderRadius: Number(e.target.value) || 0 })} /></Field>
                  <Field label="Border"><Input type="color" value={el.borderColor || '#ffffff'} onChange={(e) => setEl({ borderColor: e.target.value })} className="p-1" /></Field>
                </div>
              )}
              {el.type === 'image' && (
                <Field label="Image">
                  <Select value={el.image || ''} onChange={(e) => setEl({ image: e.target.value || null })} options={[{ value: '', label: 'None' }, ...assetRows.map((a) => ({ value: a.image, label: a.name }))]} />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand">
                    <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const url = await uploadAsset(f); if (url) setEl({ image: url }) }} />
                    <Upload className="size-3.5" />Upload image
                  </label>
                </Field>
              )}
              <div className="grid grid-cols-4 gap-2">
                {['x', 'y', 'w', 'h'].map((k) => <Field key={k} label={k.toUpperCase()}><Input type="number" value={Math.round(el[k])} onChange={(e) => setEl({ [k]: Number(e.target.value) || 0 })} className="px-2" /></Field>)}
              </div>
            </div>
          )}
        </Card>
        <Card className="grid place-items-center overflow-auto bg-[radial-gradient(circle,#e6e9f2_1px,transparent_1px)] bg-size-[16px_16px] py-10">
          <DesignCanvas
            side={side}
            width={K.width}
            height={K.height}
            zoom={K.zoom}
            editable
            selected={sel}
            onSelect={setSel}
            onChange={(elements) => setSide({ elements })}
            resolve={(x) => (x.field === 'custom' ? x.text || 'Custom text' : sample[x.field] ?? '')}
            image={(x) => (x.type === 'logo' ? profile?.logo : x.type === 'image' ? x.image : null)}
            qr={() => null}
          />
          <p className="mt-4 text-xs text-ink-2">Drag elements to move them; drag the corner square to resize.</p>
        </Card>
      </div>
      {confirm?.design && (
        <ConfirmModal
          title="Delete design?"
          message="This design will be deleted. Certificates already issued with it keep their own copy."
          onConfirm={async () => {
            await request(`${K.api}designs/${confirm.design}`, { method: 'DELETE' })
            setConfirm(null)
            designs.reload()
            navigate(K.back.to)
          }}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm?.asset && (
        <ConfirmModal
          title="Delete image?"
          message={`"${confirm.asset.name}" will be deleted. Designs that use it show their background colour instead.`}
          onConfirm={async () => {
            await request(`${K.api}${K.assets}/${confirm.asset.id}`, { method: 'DELETE' })
            setConfirm(null)
            assets.reload()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}

export const IdCardDesignerPage = () => <Designer kind="idcard" />
export const CertificateDesignerPage = () => <Designer kind="certificate" />

/* ================= ID cards ================= */
const ID_API = '/api/admin/idcards/'
const shortId = (id) => `STU-${String(id).slice(-6).toUpperCase()}`
const studentName = (s) => [s.firstname, s.lastname].filter(Boolean).join(' ') || s.email || 'Student'

function DefaultCard({ student, cfg }) {
  const name = studentName(student)
  return (
    <div className="w-[325px] overflow-hidden rounded-xl border border-line bg-white text-left shadow-lg [print-color-adjust:exact]" style={{ height: 204 }}>
      <div className="flex items-center gap-2 px-3 py-2 text-white" style={{ background: cfg.color }}>
        {cfg.logo && <img src={cfg.logo} alt="" className="size-7 rounded bg-white object-contain p-0.5" />}
        <div className="min-w-0"><div className="truncate text-sm font-extrabold">{cfg.orgName}</div><div className="text-[10px] opacity-80">Student identity card</div></div>
      </div>
      <div className="flex gap-3 p-3">
        {student.profile_pic ? <img src={student.profile_pic} alt="" className="h-[84px] w-[70px] shrink-0 rounded-lg object-cover" style={{ border: `2px solid ${cfg.color}` }} /> : <div className="grid h-[84px] w-[70px] shrink-0 place-items-center rounded-lg bg-page text-xl font-bold" style={{ color: cfg.color, border: `2px solid ${cfg.color}` }}>{name.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase()}</div>}
        <div className="grid min-w-0 flex-1 content-start gap-0.5 text-[11px]">
          <div className="truncate text-sm font-bold">{name}</div>
          <div><b>ID:</b> {shortId(idOf(student._id))}</div>
          {student.mobile && <div className="truncate"><b>Mobile:</b> {student.mobile}</div>}
          {student.email && <div className="truncate"><b>Email:</b> {student.email}</div>}
          <div><b>Valid till:</b> {cfg.validTill ? fmtDate(cfg.validTill) : '—'}</div>
        </div>
        <QrImage text={shortId(idOf(student._id))} size={64} className="self-end" />
      </div>
    </div>
  )
}

function StudentCard({ student, design, cfg, side = 'front' }) {
  if (!design) return side === 'front' ? <DefaultCard student={student} cfg={cfg} /> : null
  const values = { name: studentName(student), email: student.email || '', mobile: student.mobile || '', studentId: shortId(idOf(student._id)), validTill: cfg.validTill ? fmtDate(cfg.validTill) : '', orgName: cfg.orgName }
  return (
    <DesignCanvas
      side={design[side] || { elements: [] }}
      width={325}
      height={204}
      resolve={(el) => (el.field === 'custom' ? el.text || '' : values[el.field] ?? '')}
      image={(el) => (el.type === 'photo' ? student.profile_pic : el.type === 'logo' ? cfg.logo : el.image)}
      qr={() => values.studentId}
    />
  )
}

export function IdCardsPage() {
  const profile = useApi('/api/admin/profile').stale?.profile
  const designs = withIds(useApi(`${ID_API}designs`).stale?.results)
  const courses = withIds(useApi('/api/admin/misc/courses/').stale?.results)
  const [text, setText] = useState('')
  const [classId, setClassId] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(`${search}|${classId}`)
  const [selected, setSelected] = useState([])
  const [designId, setDesignId] = useState('')
  const [cfgEdit, setCfgEdit] = useState(null)
  const [preview, setPreview] = useState(null)
  const [printing, setPrinting] = useState(null)
  const [notice, setNotice] = useState(null)
  const res = useApi('/api/admin/students/', { page, limit: 20, search, class_id: classId })
  const shown = res.data ?? res.stale
  const rows = withIds(shown?.results)
  const nextYear = new Date()
  nextYear.setFullYear(nextYear.getFullYear() + 1)
  const cfg = { orgName: profile?.site_title || 'Institute', logo: profile?.logo || '', color: '#0441d6', validTill: isoDay(nextYear), ...(cfgEdit || {}) }
  const design = designs.find((d) => d.id === designId)
  const previewStudent = preview || rows[0]

  async function print() {
    setNotice(null)
    try {
      // The list leaves out photos; fetch each selected student's full record.
      const students = await Promise.all(selected.map((sid) => request(`/api/admin/students/${sid}`).then((r) => r.results)))
      setPrinting(students)
      setTimeout(() => window.print(), 300)
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }
  useEffect(() => {
    const after = () => setPrinting(null)
    window.addEventListener('afterprint', after)
    return () => window.removeEventListener('afterprint', after)
  }, [])

  return (
    <>
      <PageHeader
        preview={false}
        title="ID cards"
        subtitle="Select students and print ID cards on A4 sheets."
        actions={
          <>
            <Button variant="secondary" to={designId ? `/idcards/designer?id=${designId}` : '/idcards/designer'} icon={Pencil}>{designId ? 'Edit design' : 'Card designer'}</Button>
            <Button variant="secondary" onClick={() => setCfgEdit(cfgEdit ?? {})}>Template settings</Button>
            <Button icon={Printer} onClick={print} disabled={!selected.length}>Print {selected.length} card{selected.length === 1 ? '' : 's'}</Button>
          </>
        }
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <LoadError res={res} what="students" />
          <Toolbar>
            <SearchInput placeholder="Search students…" value={text} onChange={(e) => setText(e.target.value)} />
            <Select className="sm:w-44" value={classId} onChange={(e) => setClassId(e.target.value)} options={[{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} />
            <Select className="sm:w-56" value={designId} onChange={(e) => setDesignId(e.target.value)} options={[{ value: '', label: 'No design — default card' }, ...designs.map((d) => ({ value: d.id, label: d.name }))]} />
          </Toolbar>
          <Table
            selectable
            selected={selected}
            onSelect={setSelected}
            loading={res.loading}
            rows={rows}
            empty="No students found."
            pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
            columns={[
              { key: 'name', label: 'Name', render: (r) => <Person name={studentName(r)} sub={shortId(r.id)} /> },
              { key: 'email', label: 'Email' },
              { key: 'mobile', label: 'Mobile', render: (r) => r.mobile || '—' },
              { key: 'a', label: 'Action', align: 'right', render: (r) => <IconButton icon={Eye} label="Preview" tone="brand" onClick={() => setPreview(r)} /> },
            ]}
          />
        </div>
        <Card title="ID card preview">
          {previewStudent ? (
            <div className="grid justify-items-center gap-4 overflow-x-auto">
              <StudentCard student={previewStudent} design={design} cfg={cfg} />
              {design && <StudentCard student={previewStudent} design={design} cfg={cfg} side="back" />}
            </div>
          ) : (
            <p className="text-sm text-ink-2">Add students to preview their cards.</p>
          )}
        </Card>
      </div>
      {cfgEdit && (
        <Modal open onClose={() => setCfgEdit(null)} title="Template settings" footer={<Button onClick={() => setCfgEdit(cfgEdit)}>Done</Button>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Institute name" className="sm:col-span-2" hint="Defaults to your site title (Institute settings)."><Input value={cfg.orgName} onChange={(e) => setCfgEdit({ ...cfgEdit, orgName: e.target.value })} /></Field>
            <Field label="Valid till"><Input type="date" value={cfg.validTill} onChange={(e) => setCfgEdit({ ...cfgEdit, validTill: e.target.value })} /></Field>
            <Field label="Card colour" hint="Default card only"><Input type="color" value={cfg.color} onChange={(e) => setCfgEdit({ ...cfgEdit, color: e.target.value })} className="p-1" /></Field>
          </div>
          <p className="mt-4 text-xs text-ink-2">These apply to the cards you print now. For a fully custom layout, use the card designer.</p>
        </Modal>
      )}
      {printing && (
        <PrintArea>
          <div className="flex flex-wrap gap-4 p-2">
            {printing.map((s) => (
              <div key={idOf(s._id)} className="flex break-inside-avoid gap-2">
                <StudentCard student={s} design={design} cfg={cfg} />
                {design && <StudentCard student={s} design={design} cfg={cfg} side="back" />}
              </div>
            ))}
          </div>
        </PrintArea>
      )}
    </>
  )
}

/* ================= Offline exams ================= */
const EXAMS = '/api/admin/offline-exams/'

function ExamModal({ exam, courses, onClose, onSaved }) {
  const subjects = withIds(useApi('/api/admin/misc/subjects/').stale?.results)
  const [f, setF] = useState(() => ({
    title: exam?.title || '',
    date: exam?.date || isoDay(),
    class_id: idOf(exam?.class_id),
    notes: exam?.notes || '',
    subjects: exam?.subjects?.length ? exam.subjects.map((s) => ({ ...s, subject_id: idOf(s.subject_id) })) : [{ name: '', max_marks: 100, passing_marks: 33 }],
  }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const setSub = (i, k, v) => setF((p) => ({ ...p, subjects: p.subjects.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }))
  return (
    <FormModal
      title={exam ? 'Edit exam' : 'New exam'}
      size="lg"
      submitLabel={exam ? 'Save' : 'Save exam'}
      onClose={onClose}
      onSubmit={async () => {
        if (!f.title.trim()) throw new Error('Enter a title.')
        const subs = f.subjects.filter((s) => s.name.trim())
        if (!subs.length) throw new Error('Add at least one subject / paper.')
        if (subs.some((s) => !(Number(s.max_marks) > 0))) throw new Error('Each paper needs its maximum marks.')
        const body = {
          title: f.title.trim(),
          date: f.date,
          class_id: f.class_id || null,
          notes: f.notes,
          subjects: subs.map((s) => ({ key: s.key, subject_id: s.subject_id || null, name: s.name.trim(), max_marks: Number(s.max_marks), passing_marks: s.passing_marks === '' || s.passing_marks == null ? null : Number(s.passing_marks) })),
        }
        if (exam) await request(`${EXAMS}${exam.id}`, { method: 'PUT', body })
        else await request(EXAMS, { method: 'POST', body })
        onSaved(exam ? 'Exam saved.' : 'Exam created. Enter marks next.')
      }}
    >
      <Field label="Title" required><Input value={f.title} onChange={set('title')} placeholder="e.g. Term 1 Examination" autoFocus /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" required><Input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Course (optional)" hint="Limits marks entry to that course's students."><Select value={f.class_id} onChange={set('class_id')} options={[{ value: '', label: 'All students' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} /></Field>
      </div>
      <Field label="Subjects / papers">
        <div className="grid gap-2">
          <div className="hidden grid-cols-[1fr_100px_100px_32px] gap-2 text-xs font-semibold text-ink-2 sm:grid"><span>Paper</span><span>Max marks</span><span>Pass marks</span><span /></div>
          {f.subjects.map((s, i) => (
            <div key={s.key || i} className="grid grid-cols-[1fr_90px_90px_32px] gap-2 sm:grid-cols-[1fr_100px_100px_32px]">
              <Input list="exam-subjects" value={s.name} onChange={(e) => { const m = subjects.find((x) => x.title === e.target.value); setSub(i, 'name', e.target.value); setSub(i, 'subject_id', m?.id || '') }} placeholder="e.g. Physics" />
              <Input type="number" min="1" value={s.max_marks} onChange={(e) => setSub(i, 'max_marks', e.target.value)} aria-label="Max marks" />
              <Input type="number" min="0" value={s.passing_marks ?? ''} onChange={(e) => setSub(i, 'passing_marks', e.target.value)} aria-label="Pass marks" placeholder="—" />
              <IconButton icon={Trash2} label="Remove paper" tone="danger" onClick={() => setF((p) => ({ ...p, subjects: p.subjects.length > 1 ? p.subjects.filter((_, j) => j !== i) : p.subjects }))} />
            </div>
          ))}
          <datalist id="exam-subjects">{subjects.map((s) => <option key={s.id} value={s.title} />)}</datalist>
          <Button variant="soft" size="sm" icon={Plus} className="justify-self-start" onClick={() => setF((p) => ({ ...p, subjects: [...p.subjects, { name: '', max_marks: 100, passing_marks: 33 }] }))}>Add paper</Button>
          {exam && <p className="text-xs text-ink-2">Removing a paper removes the marks entered for it.</p>}
        </div>
      </Field>
      <Field label="Notes (optional)"><Textarea rows={2} value={f.notes} onChange={set('notes')} /></Field>
    </FormModal>
  )
}

export function OfflineExamsPage() {
  const courses = withIds(useApi('/api/admin/misc/courses/').stale?.results)
  const [text, setText] = useState('')
  const [classId, setClassId] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(`${search}|${classId}`)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const res = useApi(EXAMS, { page, size: 20, search, class_id: classId })
  const shown = res.data ?? res.stale
  const courseName = Object.fromEntries(courses.map((c) => [c.id, c.title]))
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    res.reload()
  }
  return (
    <>
      <PageHeader preview={false} title="Offline exams" subtitle="Record marks for exams held on paper." actions={<Button icon={Plus} onClick={() => setModal({ edit: null })}>New exam</Button>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="offline exams" />
      <Toolbar>
        <SearchInput placeholder="Search by title…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-48" value={classId} onChange={(e) => setClassId(e.target.value)} options={[{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} />
      </Toolbar>
      <Table
        loading={res.loading}
        rows={withIds(shown?.results)}
        empty="No offline exams yet."
        pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
          { key: 'title', label: 'Title', className: 'font-semibold' },
          { key: 'cls', label: 'Course', render: (r) => courseName[idOf(r.class_id)] || 'All students' },
          { key: 'subjects', label: 'Papers', render: (r) => (r.subjects || []).map((s) => s.name).join(', ') || '—' },
          { key: 'marked', label: 'Marked', render: (r) => <Badge tone={r.students_marked ? 'green' : 'amber'}>{plural(r.students_marked ?? 0, 'student')}</Badge> },
          {
            key: 'a',
            label: 'Action',
            align: 'right',
            render: (r) => (
              <div className="flex justify-end gap-1.5">
                <Button size="sm" variant="soft" to={`/offline-exams/${r.id}/marks`}>Enter marks</Button>
                <Button size="sm" variant="secondary" to={`/offline-exams/${r.id}/report`}>Report</Button>
                <IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => setModal({ edit: r })} />
                <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} />
              </div>
            ),
          },
        ]}
      />
      {modal && 'edit' in modal && <ExamModal exam={modal.edit} courses={courses} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.del && (
        <ConfirmModal
          title="Delete exam?"
          message={`"${modal.del.title}" and every mark entered for it will be deleted.`}
          onConfirm={async () => {
            await request(`${EXAMS}${modal.del.id}`, { method: 'DELETE' })
            done('Exam deleted.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

export function MarksEntryPage() {
  const { id } = useParams()
  const res = useApi(`${EXAMS}${id}`)
  const d = res.data ?? res.stale
  const [edits, setEdits] = useState({})
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [importing, setImporting] = useState(false)
  if (!d) return <DetailState res={res} back={{ to: '/offline-exams', label: 'Offline exams' }} what="this exam" icon={BookCheck} />
  const exam = d.exam
  const subs = exam.subjects || []
  const q = text.trim().toLowerCase()
  const roster = (d.roster || []).filter((r) => !q || `${r.name} ${r.email}`.toLowerCase().includes(q))
  const val = (r, key) => (edits[r.student_id]?.[key] !== undefined ? edits[r.student_id][key] : r.marks?.[key] ?? '')
  const setVal = (sid, key, v) => setEdits((p) => ({ ...p, [sid]: { ...(p[sid] || {}), [key]: v } }))
  const changed = Object.keys(edits).length
  const total = (r) => subs.reduce((a, s) => a + (Number(val(r, s.key)) || 0), 0)
  const bad = Object.entries(edits).some(([, m]) => Object.entries(m).some(([k, v]) => v !== '' && (Number(v) < 0 || Number(v) > (subs.find((s) => s.key === k)?.max_marks ?? Infinity))))

  async function save() {
    if (bad) return setNotice({ tone: 'error', text: "Some marks are below 0 or above the paper's maximum." })
    setBusy(true)
    setNotice(null)
    const base = Object.fromEntries((d.roster || []).map((r) => [r.student_id, r.marks || {}]))
    const records = Object.entries(edits).map(([student_id, m]) => ({
      student_id,
      marks: Object.fromEntries(subs.map((s) => {
        const v = m[s.key] !== undefined ? m[s.key] : base[student_id]?.[s.key]
        return [s.key, v === '' || v == null ? null : Number(v)]
      })),
    }))
    try {
      const r = await request(`${EXAMS}${id}/marks`, { method: 'PUT', body: { records } })
      setEdits({})
      setNotice({ tone: 'success', text: `Saved marks for ${plural(r.updated ?? records.length, 'student')}.` })
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  async function importCsv(file) {
    if (!file) return
    setImporting(true)
    setNotice(null)
    try {
      const body = new FormData()
      body.append('file', file)
      const r = await request(`${EXAMS}${id}/import`, { method: 'POST', body })
      setNotice({ tone: r.errors?.length ? 'error' : 'success', text: `Imported marks for ${plural(r.updated || 0, 'student')}.${r.errors?.length ? `\n${r.errors.slice(0, 6).join('\n')}` : ''}` })
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setImporting(false)
    }
  }

  function sampleCsv() {
    const lines = [['email', ...subs.map((s) => s.name)].join(','), ...(d.roster || []).slice(0, 3).map((r) => [r.email, ...subs.map(() => '')].join(','))]
    const href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = href
    a.download = 'marks-template.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }

  return (
    <>
      <PageHeader
        preview={false}
        title={`${exam.title} — marks`}
        subtitle={`${fmtDate(exam.date)} · ${subs.map((s) => `${s.name} /${s.max_marks}`).join(' · ')}`}
        back={{ to: '/offline-exams', label: 'Offline exams' }}
        actions={
          <>
            <Button variant="ghost" icon={Download} onClick={sampleCsv}>CSV template</Button>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:text-brand">
              <input type="file" accept=".csv,.xlsx" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; importCsv(f) }} disabled={importing} />
              <FileUp className="size-4" />{importing ? 'Importing…' : 'Import CSV'}
            </label>
            <Button icon={Save} onClick={save} disabled={busy || !changed}>{busy ? 'Saving…' : `Save marks${changed ? ` (${changed})` : ''}`}</Button>
          </>
        }
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <Toolbar><SearchInput placeholder="Search students…" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
      <Table
        footer={false}
        rows={roster.map((r) => ({ ...r, id: r.student_id }))}
        empty="No students to mark."
        columns={[
          { key: 'name', label: 'Student', render: (r) => <Person name={r.name} sub={r.email} /> },
          ...subs.map((s) => ({
            key: s.key,
            label: `${s.name} (/${s.max_marks})`,
            render: (r) => {
              const v = val(r, s.key)
              const off = v !== '' && (Number(v) < 0 || Number(v) > s.max_marks)
              return <Input type="number" min="0" max={s.max_marks} step="any" className={cx('h-9 w-20 text-center', off && 'border-red-400', edits[r.student_id]?.[s.key] !== undefined && 'bg-brand-soft/50')} value={v} onChange={(e) => setVal(r.student_id, s.key, e.target.value)} aria-label={`${s.name} marks for ${r.name}`} />
            },
          })),
          { key: 't', label: 'Total', align: 'right', render: (r) => <b className="tabular-nums">{total(r)}</b> },
        ]}
      />
    </>
  )
}

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`

function MarksheetModal({ examId, studentId, onClose }) {
  const res = useApi(`${EXAMS}${examId}/students/${studentId}/marksheet`)
  const m = res.data
  return (
    <Modal open size="lg" onClose={onClose} title="Marksheet" footer={m && <Button icon={Printer} onClick={() => window.print()}>Print</Button>}>
      <LoadError res={res} what="the marksheet" />
      {!m ? (
        <div className="grid min-h-32 place-items-center text-sm text-ink-2">Loading…</div>
      ) : (
        <MarksheetBody m={m} />
      )}
      {m && <PrintArea><div className="p-6"><MarksheetBody m={m} /></div></PrintArea>}
    </Modal>
  )
}

const MarksheetBody = ({ m }) => (
  <div className="grid gap-4 text-sm">
    <div className="flex flex-wrap justify-between gap-2">
      <div><div className="text-lg font-bold">{m.student?.name}</div><div className="text-ink-2">{m.student?.email}</div></div>
      <div className="text-right"><div className="font-bold">{m.exam?.title}</div><div className="text-ink-2">{fmtDate(m.exam?.date)}</div></div>
    </div>
    <Table
      footer={false}
      rows={(m.subjects || []).map((s, i) => ({ ...s, id: i }))}
      columns={[
        { key: 'name', label: 'Paper', render: (s) => <b>{s.name}</b> },
        { key: 'max_marks', label: 'Max' },
        { key: 'passing_marks', label: 'Pass', render: (s) => s.passing_marks ?? '—' },
        { key: 'obtained', label: 'Obtained', render: (s) => s.obtained ?? '—' },
        { key: 'passed', label: 'Result', render: (s) => (s.passed == null ? '—' : s.passed ? <Badge tone="green">Pass</Badge> : <Badge tone="red">Fail</Badge>) },
      ]}
    />
    <div className="flex flex-wrap gap-4 rounded-xl bg-page p-3">
      <span><b>Total:</b> {m.obtained_total ?? '—'} / {m.max_total ?? '—'}</span>
      <span><b>Percentage:</b> {m.percentage != null ? `${m.percentage}%` : '—'}</span>
      <span><b>Grade:</b> {m.grade || '—'}</span>
      <span><b>Result:</b> {m.result ? m.result.toUpperCase() : '—'}</span>
    </div>
  </div>
)

export function OfflineReportPage() {
  const { id } = useParams()
  const res = useApi(`${EXAMS}${id}/report`)
  const d = res.data ?? res.stale
  const [sheet, setSheet] = useState(null)
  if (!d) return <DetailState res={res} back={{ to: '/offline-exams', label: 'Offline exams' }} what="this report" icon={BookCheck} />
  const subs = d.exam?.subjects || []
  const rows = (d.rows || []).map((r) => ({ ...r, id: r.student_id })).sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1))
  const ranked = rows.map((r, i) => ({ ...r, rank: r.percentage == null ? null : i + 1 }))
  const highest = rows.find((r) => r.percentage != null)?.percentage

  function exportCsv() {
    const lines = [['Rank', 'Student', 'Email', ...subs.map((s) => s.name), 'Total', 'Max', 'Percentage', 'Grade', 'Result'].map(csvCell).join(',')]
    ranked.forEach((r) => lines.push([r.rank ?? '', r.name, r.email, ...subs.map((s) => r.marks?.[s.key] ?? ''), r.obtained ?? '', r.max_marks ?? '', r.percentage ?? '', r.grade ?? '', r.result ?? ''].map(csvCell).join(',')))
    const href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = href
    a.download = `${(d.exam?.title || 'exam').replace(/\W+/g, '-').toLowerCase()}-report.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }

  return (
    <>
      <PageHeader preview={false} title={`${d.exam?.title} — report`} subtitle={fmtDate(d.exam?.date)} back={{ to: '/offline-exams', label: 'Offline exams' }} actions={<><Button variant="secondary" to={`/offline-exams/${id}/marks`}>Enter marks</Button><Button variant="secondary" icon={Download} onClick={exportCsv}>Export CSV</Button></>} />
      <StatGrid>
        <StatCard icon={Users} label="Students marked" value={`${d.students_marked} / ${d.students_total}`} />
        <StatCard icon={BookCheck} label="Class average" value={d.average_percentage != null ? `${d.average_percentage}%` : '—'} tone="green" />
        <StatCard icon={Award} label="Highest" value={highest != null ? `${highest}%` : '—'} tone="amber" />
        <StatCard icon={Users} label="Failed" value={rows.filter((r) => r.result === 'fail').length} tone="red" />
      </StatGrid>
      <Table
        footer={false}
        rows={ranked}
        empty="No marks entered yet."
        columns={[
          { key: 'rank', label: '#', render: (r) => <span className="font-bold text-ink-2">{r.rank ?? '—'}</span> },
          { key: 'name', label: 'Student', render: (r) => <Person name={r.name} sub={r.email} /> },
          ...subs.map((s) => ({ key: s.key, label: s.name, render: (r) => <span className={cx(r.failed_subjects?.includes(s.key) && 'font-semibold text-red-600')}>{r.marks?.[s.key] ?? '—'}</span> })),
          { key: 'pct', label: 'Percentage', render: (r) => (r.percentage == null ? '—' : <ScoreBar pct={Math.round(r.percentage)} />) },
          { key: 'grade', label: 'Grade', render: (r) => r.grade || '—' },
          { key: 'result', label: 'Result', render: (r) => (r.result ? <Badge tone={r.result === 'pass' ? 'green' : 'red'}>{r.result === 'pass' ? 'Pass' : 'Fail'}</Badge> : '—') },
          { key: 'a', label: 'Action', align: 'right', render: (r) => (r.percentage != null ? <Button size="sm" variant="ghost" onClick={() => setSheet(r.student_id)}>Marksheet</Button> : null) },
        ]}
      />
      {sheet && <MarksheetModal examId={id} studentId={sheet} onClose={() => setSheet(null)} />}
    </>
  )
}

/* ================= Certificates ================= */
const CERTS = '/api/admin/certificates/'

function CertificateRender({ cert, orgName, zoom = 1 }) {
  const design = cert.design || {}
  const verifyUrl = `${SITE_URL}/certificates/verify/${cert.code}`
  const values = { studentName: cert.student_name, achievement: cert.achievement, scoreLine: cert.score_line, date: fmtDate(cert.issued_at), orgName }
  return (
    <DesignCanvas
      side={{ background: design.background, color: design.color || '#1c4587', elements: design.elements || [] }}
      width={700}
      height={495}
      zoom={zoom}
      resolve={(el) => (el.field === 'custom' ? el.text || '' : values[el.field] ?? '')}
      image={(el) => el.image}
      qr={() => verifyUrl}
    />
  )
}

export function CertificatesPage() {
  const navigate = useNavigate()
  const profile = useApi('/api/admin/profile').stale?.profile
  const orgName = profile?.site_title || 'Institute'
  const designs = useApi(`${CERTS}designs`)
  const designRows = withIds(designs.stale?.results)
  const exams = withIds(useApi('/api/admin/offline-exams/', { page: 1, size: 100 }).stale?.results)
  const tests = withIds(useApi('/api/admin/tests/', { page: 1, size: 100 }).stale?.data)
  const [f, setF] = useState({ design_id: '', source: 'custom', source_ref_id: '', custom_title: '', custom_score_line: '' })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const [stuText, setStuText] = useState('')
  const stuSearch = useDebounced(stuText.trim())
  const [stuPage, setStuPage] = usePage(stuSearch)
  const [selected, setSelected] = useSelection('certs')
  const students = useApi('/api/admin/students/', { page: stuPage, limit: 10, search: stuSearch })
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const issued = useApi(CERTS, { page, size: 20, search })
  const [issuing, setIssuing] = useState(false)
  const [notice, setNotice] = useState(null)
  const [modal, setModal] = useState(null)
  const [printing, setPrinting] = useState(null)

  useEffect(() => {
    const after = () => setPrinting(null)
    window.addEventListener('afterprint', after)
    return () => window.removeEventListener('afterprint', after)
  }, [])

  async function issue() {
    if (!f.design_id) return setNotice({ tone: 'error', text: 'Choose a certificate design.' })
    if (f.source !== 'custom' && !f.source_ref_id) return setNotice({ tone: 'error', text: f.source === 'offline_exam' ? 'Choose the offline exam.' : 'Choose the online test.' })
    if (f.source === 'custom' && !f.custom_title.trim()) return setNotice({ tone: 'error', text: 'Enter the achievement / title.' })
    setIssuing(true)
    setNotice(null)
    try {
      const r = await request(`${CERTS}issue`, { method: 'POST', body: { ...f, student_ids: selected } })
      const n = Array.isArray(r.issued) ? r.issued.length : r.issued || 0
      const skipped = r.skipped || []
      setNotice({ tone: skipped.length && !n ? 'error' : 'success', text: `Issued ${plural(n, 'certificate')}.${skipped.length ? ` ${plural(skipped.length, 'student')} skipped: ${[...new Set(skipped.map((s) => s.reason))].join('; ')}.` : ''}` })
      setSelected([])
      issued.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setIssuing(false)
    }
  }

  async function printCert(id) {
    try {
      const r = await request(`${CERTS}${id}`)
      setPrinting(r.results)
      setTimeout(() => window.print(), 400)
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }

  return (
    <>
      <PageHeader preview={false} title="Certificates" subtitle="Design certificates and issue them to students." actions={<Button variant="secondary" icon={Pencil} to="/certificates/designer">New design</Button>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <Card title="Issue certificates">
          <div className="grid gap-4">
            <Field label="Design" hint={designs.stale && !designRows.length ? 'Create a design first with the certificate designer.' : undefined}>
              <div className="flex gap-2">
                <Select value={f.design_id} onChange={set('design_id')} options={[{ value: '', label: 'Select a design…' }, ...designRows.map((d) => ({ value: d.id, label: d.name }))]} />
                {f.design_id && <IconButton icon={Pencil} label="Edit design" tone="brand" onClick={() => navigate(`/certificates/designer?id=${f.design_id}`)} />}
              </div>
            </Field>
            <Field label="This certificate is for">
              <div className="grid grid-cols-3 gap-2">
                {[['custom', 'Custom'], ['offline_exam', 'Offline exam'], ['online_test', 'Online test']].map(([v, l]) => <Button key={v} size="sm" variant={f.source === v ? 'soft' : 'secondary'} onClick={() => setF((p) => ({ ...p, source: v, source_ref_id: '' }))}>{l}</Button>)}
              </div>
            </Field>
            {f.source === 'offline_exam' && <Field label="Offline exam" hint="The score line is filled from each student's marks."><Select value={f.source_ref_id} onChange={set('source_ref_id')} options={[{ value: '', label: 'Select an exam…' }, ...exams.map((e) => ({ value: e.id, label: `${e.title} · ${fmtDate(e.date)}` }))]} /></Field>}
            {f.source === 'online_test' && <Field label="Online test" hint="Uses each student's best submitted attempt."><Select value={f.source_ref_id} onChange={set('source_ref_id')} options={[{ value: '', label: 'Select a test…' }, ...tests.map((t) => ({ value: t.id, label: t.test_name || 'Untitled test' }))]} /></Field>}
            <Field label={f.source === 'custom' ? 'Achievement / title' : 'Achievement / title (optional)'}><Input value={f.custom_title} onChange={set('custom_title')} placeholder="e.g. Certificate of Participation — Science Fair 2026" /></Field>
            <Field label="Score / result line (optional)"><Input value={f.custom_score_line} onChange={set('custom_score_line')} placeholder="e.g. Scored 92% (Grade A+)" /></Field>
            <Button icon={Award} onClick={issue} disabled={issuing || !selected.length}>{issuing ? 'Issuing…' : `Issue for ${selected.length} selected`}</Button>
          </div>
        </Card>
        <div className="min-w-0">
          <Toolbar><SearchInput placeholder="Search students to certify…" value={stuText} onChange={(e) => setStuText(e.target.value)} /></Toolbar>
          <Table
            selectable
            selected={selected}
            onSelect={setSelected}
            loading={students.loading}
            rows={withIds((students.data ?? students.stale)?.results)}
            empty="No students found."
            pagination={{ page: stuPage, pageSize: 10, total: (students.data ?? students.stale)?.total ?? 0, onPage: setStuPage }}
            columns={[{ key: 'name', label: 'Name', render: (r) => <Person name={studentName(r)} /> }, { key: 'email', label: 'Email' }]}
          />
          <h3 className="mt-6 mb-3 font-bold">Issued certificates</h3>
          <LoadError res={issued} what="issued certificates" />
          <Toolbar><SearchInput placeholder="Search by name, code…" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
          <Table
            loading={issued.loading}
            rows={withIds((issued.data ?? issued.stale)?.results)}
            empty="No certificates issued yet."
            pagination={{ page, pageSize: 20, total: (issued.data ?? issued.stale)?.total ?? 0, onPage: setPage }}
            columns={[
              { key: 's', label: 'Student', render: (r) => <Person name={r.student_name} /> },
              { key: 'a', label: 'Achievement', render: (r) => <div><div>{r.achievement}</div>{r.score_line && <div className="text-xs text-ink-2">{r.score_line}</div>}</div> },
              { key: 'd', label: 'Issued', render: (r) => fmtDate(r.issued_at) },
              { key: 'c', label: 'Code', render: (r) => <code className="text-xs">{r.code}</code> },
              { key: 'x', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end"><IconButton icon={Eye} label="View" tone="brand" onClick={() => setModal({ view: r.id })} /><IconButton icon={Printer} label="Print" tone="brand" onClick={() => printCert(r.id)} /><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} /></div> },
            ]}
          />
        </div>
      </div>
      {modal?.view && <CertificateModal id={modal.view} orgName={orgName} onClose={() => setModal(null)} onPrint={() => printCert(modal.view)} />}
      {modal?.del && (
        <ConfirmModal
          title="Delete certificate?"
          message={`The certificate ${modal.del.code} for ${modal.del.student_name} will be deleted and its verification link will stop working.`}
          onConfirm={async () => {
            await request(`${CERTS}${modal.del.id}`, { method: 'DELETE' })
            setModal(null)
            issued.reload()
          }}
          onClose={() => setModal(null)}
        />
      )}
      {printing && <PrintArea landscape><CertificateRender cert={printing} orgName={orgName} /></PrintArea>}
    </>
  )
}

function CertificateModal({ id, orgName, onClose, onPrint }) {
  const res = useApi(`${CERTS}${id}`)
  const c = res.data?.results
  return (
    <Modal open size="lg" onClose={onClose} title={c ? `${c.student_name} — ${c.code}` : 'Certificate'} footer={c && <><a className="inline-flex h-10 items-center px-3 text-sm font-semibold text-brand underline" href={`${SITE_URL}/certificates/verify/${c.code}`} target="_blank" rel="noreferrer">Verification page</a><Button icon={Printer} onClick={onPrint}>Print</Button></>}>
      <LoadError res={res} what="the certificate" />
      {!c ? <div className="grid min-h-40 place-items-center text-sm text-ink-2">Loading…</div> : <div className="overflow-x-auto"><div className="origin-top-left scale-[0.95]"><CertificateRender cert={c} orgName={orgName} /></div></div>}
    </Modal>
  )
}

