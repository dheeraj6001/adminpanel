// Institute settings, website theme & sections, team, support.
// Backend: profileController.py (/api/admin/profile), themeSettingsController.py (/api/admin/theme-settings),
// staffController.py (/api/admin/users), supportController.py (/api/admin/support).
import { Check, Code2, Copy, CreditCard, Globe, LifeBuoy, Palette, Pencil, Plus, RotateCcw, Save, Send, ShieldCheck, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { request, SITE_URL, upload } from '../api/client'
import { useApi } from '../api/useApi'
import { useSession } from '../auth/auth'
import { ConfirmModal, DetailState, FormModal, LoadError, PageNotice } from '../components/dialogs'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Notice,
  PageHeader,
  Person,
  SearchInput,
  Select,
  StatusBadge,
  Table,
  Tabs,
  Textarea,
  Toolbar,
  cx,
} from '../components/ui'
import { fmtDateTime, idOf, withIds } from '../lib/format'
import { useDebounced, usePage } from '../lib/hooks'

const PROFILE = '/api/admin/profile'
const THEME_SETTINGS = '/api/admin/theme-settings'

/* ================= Institute settings ================= */

function ProfileTab({ profile, onSaved }) {
  const [f, setF] = useState(() => ({
    firstname: profile.firstname || '',
    lastname: profile.lastname || '',
    mobile: profile.mobile || '',
    city: profile.city || '',
    site_title: profile.site_title || '',
    address: profile.address || '',
  }))
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <Card title="Profile">
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          await onSaved(() => request(PROFILE, { method: 'PUT', body: f }), 'Profile saved.')
          setBusy(false)
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name"><Input value={f.firstname} onChange={set('firstname')} /></Field>
          <Field label="Last name"><Input value={f.lastname} onChange={set('lastname')} /></Field>
          <Field label="Email" hint="Contact support to change your login email."><Input value={profile.email || ''} disabled /></Field>
          <Field label="Mobile"><Input value={f.mobile} onChange={set('mobile')} /></Field>
          <Field label="City"><Input value={f.city} onChange={set('city')} /></Field>
          <Field label="Organization / site title"><Input value={f.site_title} onChange={set('site_title')} /></Field>
          <Field label="Address" className="sm:col-span-2"><Textarea rows={2} value={f.address} onChange={set('address')} /></Field>
        </div>
        <Button icon={Save} type="submit" className="mt-5" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
      </form>
    </Card>
  )
}

function BrandImage({ field, label, hint, url, onChanged, onError }) {
  const [busy, setBusy] = useState(false)
  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      await upload(`${PROFILE}/${field}`, file)
      onChanged()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <div className="mb-2 text-[13px] font-semibold">{label}</div>
      <div className="grid place-items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-page/60 p-4 text-center">
        {url ? <img src={url} alt={label} className="max-h-16 max-w-full object-contain" /> : <div className="text-xs text-ink-2">{hint}</div>}
        <div className="flex gap-2">
          <label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-line bg-white px-3 text-[13px] font-semibold hover:text-brand">
            <input type="file" accept="image/*,.ico,.svg" className="sr-only" onChange={pick} disabled={busy} />
            {busy ? 'Uploading…' : url ? 'Replace' : 'Upload'}
          </label>
          {url && <Button size="sm" variant="ghost" onClick={() => request(`${PROFILE}/${field}`, { method: 'DELETE' }).then(onChanged, (err) => onError(err.message))}>Remove</Button>}
        </div>
      </div>
    </div>
  )
}

function BrandingTab({ profile, onSaved, reload, onError }) {
  const [f, setF] = useState(() => ({ meta_title: profile.meta_title || '', meta_description: profile.meta_description || '', meta_keywords: profile.meta_keywords || '' }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Logo & favicon">
        <div className="grid gap-4 sm:grid-cols-2">
          <BrandImage field="logo" label="Logo" hint="PNG or SVG, 400×120, up to 2 MB" url={profile.logo} onChanged={reload} onError={onError} />
          <BrandImage field="favicon" label="Favicon" hint="Square, 64×64" url={profile.favicon} onChanged={reload} onError={onError} />
        </div>
      </Card>
      <Card title="Page title & meta data">
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onSaved(() => request(PROFILE, { method: 'PUT', body: f }), 'Meta data saved.') }}>
          <Field label="Page title"><Input value={f.meta_title} onChange={set('meta_title')} placeholder="Shown in the browser tab and search results" /></Field>
          <Field label="Meta description" hint={`${f.meta_description.length}/160 recommended`}><Textarea rows={3} value={f.meta_description} onChange={set('meta_description')} placeholder="A short summary shown under your site's title in search results" /></Field>
          <Field label="Meta keywords"><Input value={f.meta_keywords} onChange={set('meta_keywords')} placeholder="comma, separated, keywords" /></Field>
          <Button icon={Save} type="submit" className="justify-self-start">Save</Button>
        </form>
      </Card>
    </div>
  )
}

const GATEWAYS = [
  { id: '', label: 'Not configured' },
  { id: 'razorpay', label: 'Razorpay', fields: [['key_id', 'Key ID', 'rzp_live_xxxxxxxxxxxx'], ['key_secret', 'Key secret']] },
  { id: 'payumoney', label: 'PayUmoney', fields: [['merchant_key', 'Merchant key'], ['salt', 'Salt']] },
  { id: 'instamojo', label: 'Instamojo', fields: [['api_key', 'API key'], ['auth_token', 'Auth token']] },
]

function PaymentTab({ onSaved }) {
  const res = useApi(`${PROFILE}/payment-gateway`)
  const saved = res.data?.results
  const [form, setForm] = useState(null)
  if (!saved) return res.error ? <LoadError res={res} what="payment settings" /> : <Card><div className="py-8 text-center text-sm text-ink-2">Loading…</div></Card>
  const f = form ?? { provider: saved.provider || '', razorpay: { key_id: saved.razorpay?.key_id || '' }, payumoney: { merchant_key: saved.payumoney?.merchant_key || '' }, instamojo: { api_key: saved.instamojo?.api_key || '' } }
  const g = GATEWAYS.find((x) => x.id === f.provider)
  const setField = (k) => (e) => setForm({ ...f, [g.id]: { ...f[g.id], [k]: e.target.value } })
  return (
    <Card title="Payment gateway">
      <p className="mb-4 text-sm text-ink-2">Used for package purchases on your website and online fee payments.</p>
      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        {GATEWAYS.map((x) => (
          <button key={x.id} type="button" onClick={() => setForm({ ...f, provider: x.id })} className={cx('flex items-center justify-between rounded-xl border p-3.5 text-left text-sm font-semibold transition', f.provider === x.id ? 'border-brand bg-brand-soft text-brand' : 'border-line hover:border-brand/40')}>
            <span className="flex items-center gap-2"><CreditCard className="size-4" />{x.label}</span>
            {f.provider === x.id && <Check className="size-4" />}
          </button>
        ))}
      </div>
      {g?.fields && (
        <div className="grid gap-4 sm:grid-cols-2">
          {g.fields.map(([k, label, ph], i) => {
            const secretSet = i === 1 && saved[g.id]?.[`${k}_set`]
            return (
              <Field key={k} label={label} hint={secretSet ? 'Saved. Leave blank to keep it.' : undefined}>
                <Input type={i === 1 ? 'password' : 'text'} value={f[g.id]?.[k] || ''} onChange={setField(k)} placeholder={secretSet ? '••••••••' : ph} autoComplete="off" />
              </Field>
            )
          })}
        </div>
      )}
      <Button
        icon={Save}
        className="mt-5"
        onClick={() =>
          onSaved(async () => {
            await request(`${PROFILE}/payment-gateway`, { method: 'PUT', body: f })
            setForm(null)
            res.reload()
          }, 'Payment gateway saved.')
        }
      >
        Save payment gateway
      </Button>
    </Card>
  )
}

function EmbedTab({ profile }) {
  const [e, setE] = useState({ mode: 'popup', position: 'right', height: 700, label: 'Student Login', color: '#0f9d78' })
  const [copied, setCopied] = useState(false)
  const set = (k) => (ev) => setE((p) => ({ ...p, [k]: ev.target.value }))
  const base = profile.site_url ? `https://${profile.site_url}` : SITE_URL
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const attrs = [`src="${esc(base)}/static/js/student-embed.js"`]
  if (e.mode === 'inline') attrs.push('data-mode="inline"', `data-height="${Math.min(2000, Math.max(300, Number(e.height) || 700))}"`)
  else attrs.push(`data-label="${esc(e.label || 'Student Login')}"`, `data-color="${e.color}"`, `data-position="${e.position}"`)
  const code = `<!-- Student panel -->\n<script async ${attrs.join(' ')}></script>`
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Student panel on your website">
        <div className="grid gap-4">
          <p className="text-sm text-ink-2">Paste one line of code on any website and students can sign in and use their panel right there.</p>
          <Field label="How it appears"><Select value={e.mode} onChange={set('mode')} options={[{ value: 'popup', label: 'Floating button (opens over the page)' }, { value: 'inline', label: 'Inside the page (where you paste the code)' }]} /></Field>
          {e.mode === 'inline' ? (
            <Field label="Height (pixels)"><Input type="number" min="300" max="2000" value={e.height} onChange={set('height')} /></Field>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Button position"><Select value={e.position} onChange={set('position')} options={[{ value: 'right', label: 'Bottom right' }, { value: 'left', label: 'Bottom left' }]} /></Field>
              <Field label="Button text"><Input value={e.label} maxLength={40} onChange={set('label')} /></Field>
              <Field label="Button colour"><div className="flex items-center gap-3"><Input type="color" value={e.color} onChange={set('color')} className="w-14 p-1" /><span className="rounded-full px-4 py-2 text-sm font-semibold text-white" style={{ background: e.color }}>{e.label || 'Student Login'}</span></div></Field>
            </div>
          )}
        </div>
      </Card>
      <Card title="Embed code" actions={<Button size="sm" variant="secondary" icon={Copy} onClick={() => navigator.clipboard?.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })}>{copied ? 'Copied' : 'Copy code'}</Button>}>
        <pre className="overflow-x-auto rounded-xl bg-ink p-4 text-xs leading-relaxed whitespace-pre-wrap text-green-300"><Code2 className="mb-2 size-4 text-white/60" />{code}</pre>
        <p className="mt-3 text-xs text-ink-2">{e.mode === 'inline' ? 'Paste it in the page exactly where the student panel should appear.' : 'Paste it just before </body> on every page that should show the button.'}</p>
      </Card>
    </div>
  )
}

export function SettingsPage() {
  const [tab, setTab] = useState('Profile')
  const [notice, setNotice] = useState(null)
  const res = useApi(PROFILE)
  const profile = res.data?.profile ?? res.stale?.profile
  const saveWith = async (fn, text) => {
    setNotice(null)
    try {
      await fn()
      setNotice({ tone: 'success', text })
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }
  return (
    <>
      <PageHeader preview={false} title="Institute settings" subtitle="Your profile, branding, payments and website embed." />
      <Tabs tabs={['Profile', 'Branding', 'Payment', 'Plugins', 'Website embed']} value={tab} onChange={setTab} className="mb-5" />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="your profile" />
      {!profile ? (
        !res.error && <Card><div className="py-8 text-center text-sm text-ink-2">Loading…</div></Card>
      ) : (
        <>
          {tab === 'Profile' && <ProfileTab key={res.data ? 'fresh' : 'stale'} profile={profile} onSaved={saveWith} />}
          {tab === 'Branding' && <BrandingTab profile={profile} onSaved={saveWith} reload={res.reload} onError={(text) => setNotice({ tone: 'error', text })} />}
          {tab === 'Payment' && <PaymentTab onSaved={saveWith} />}
          {tab === 'Plugins' && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[
                ['Meta ads & lead forms', 'Track ads and pull leads into Enquiries.', '/meta-ads'],
                ['Blog', 'Publish articles on your website.', '/blog'],
                ['Invoices', 'GST invoices with payments.', '/invoices'],
              ].map(([t, d, to]) => (
                <Card key={t} className="flex flex-col gap-3">
                  <div className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand"><Globe className="size-5" /></div>
                  <b>{t}</b>
                  <p className="text-sm text-ink-2">{d}</p>
                  <Button variant="secondary" to={to} className="mt-auto">Open</Button>
                </Card>
              ))}
              <Card className="flex flex-col gap-3 border-dashed"><b>More plugins</b><p className="text-sm text-ink-2">Modules such as live chat or AI tools are switched on for your institute by psofts. <Link to="/support" className="text-brand underline">Raise a ticket</Link> to ask for one.</p></Card>
            </div>
          )}
          {tab === 'Website embed' && <EmbedTab profile={profile} />}
        </>
      )}
    </>
  )
}

/* ================= Website themes ================= */
const THEMES = [
  { id: 'nova', name: 'Nova', d: 'Bold gradient hero, great for coaching institutes.', g: 'from-indigo-500 via-purple-500 to-pink-500' },
  { id: 'orbit', name: 'Orbit', d: 'Clean and modern, for schools and academies.', g: 'from-sky-500 to-blue-700' },
  { id: 'cbt', name: 'CBT', d: 'Exam-first layout with a focus on online tests.', g: 'from-emerald-400 to-teal-600' },
]

export function ThemesPage() {
  const res = useApi(PROFILE)
  const sections = useApi(THEME_SETTINGS)
  const current = (res.data ?? res.stale)?.profile?.theme
  const editable = sections.stale?.supported
  const [confirm, setConfirm] = useState(null)
  const [notice, setNotice] = useState(null)
  const list = current && !THEMES.some((t) => t.id === current) ? [...THEMES, { id: current, name: current, d: 'Your current theme.', g: 'from-slate-400 to-slate-600', legacy: true }] : THEMES
  return (
    <>
      <PageHeader
        preview={false}
        title="Website theme"
        subtitle="Choose how your public website looks."
        actions={editable && <><Button variant="secondary" icon={Pencil} to="/themes/sections">Edit sections</Button><Button icon={Palette} to="/themes/customize">Customize</Button></>}
      />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="your theme" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {list.map((t) => {
          const active = t.id === current
          return (
            <Card key={t.id} padded={false} className={cx('overflow-hidden', active && 'ring-2 ring-brand')}>
              <div className={`relative aspect-video bg-linear-135 ${t.g} p-4`}>
                <div className="h-2 w-16 rounded bg-white/70" /><div className="mt-3 h-3 w-3/4 rounded bg-white/90" /><div className="mt-2 h-3 w-1/2 rounded bg-white/70" /><div className="mt-4 h-6 w-20 rounded-md bg-white" />
                {active && <span className="absolute top-3 right-3"><Badge tone="green" dot>In use</Badge></span>}
              </div>
              <div className="grid gap-2 p-4">
                <b className="capitalize">{t.name}</b>
                <p className="text-sm text-ink-2">{t.d}</p>
                {active ? (editable ? <Button variant="soft" to="/themes/customize">Customize</Button> : <Badge>Current theme</Badge>) : !t.legacy && <Button variant="secondary" onClick={() => setConfirm(t)}>Use this theme</Button>}
              </div>
            </Card>
          )
        })}
      </div>
      {confirm && (
        <ConfirmModal
          title={`Switch to ${confirm.name}?`}
          message="Your public website will switch to this theme straight away. Content you edited for another theme is kept for that theme."
          confirmLabel="Switch theme"
          tone="primary"
          onConfirm={async () => {
            await request(PROFILE, { method: 'PUT', body: { theme: confirm.id } })
            setConfirm(null)
            setNotice({ tone: 'success', text: `Your website now uses ${confirm.name}.` })
            res.reload()
            sections.reload()
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  )
}

/** Inputs for one section, from the schema the backend describes (elements + lists). */
function SectionFields({ section, data, onChange }) {
  const setEl = (name) => (e) => onChange({ ...data, [name]: e.target.value })
  return (
    <div className="grid gap-4">
      {section.elements.map((el) => (
        <Field key={el.name} label={el.label} hint={el.max ? `${(data[el.name] || '').length}/${el.max}` : undefined}>
          {el.kind === 'textarea' ? (
            <Textarea rows={3} maxLength={el.max} value={data[el.name] || ''} onChange={setEl(el.name)} />
          ) : el.kind === 'color' ? (
            <div className="flex gap-2"><Input type="color" value={data[el.name] || '#000000'} onChange={setEl(el.name)} className="w-12 p-1" /><Input value={data[el.name] || ''} onChange={setEl(el.name)} placeholder="#14b8a6" /></div>
          ) : (
            <Input maxLength={el.max} value={data[el.name] || ''} onChange={setEl(el.name)} />
          )}
        </Field>
      ))}
      {section.lists.map((list) => {
        const rows = Array.isArray(data[list.name]) ? data[list.name] : []
        const setRows = (next) => onChange({ ...data, [list.name]: next })
        return (
          <div key={list.name} className="grid gap-2">
            <div className="text-[13px] font-semibold">{list.label} <span className="font-normal text-ink-2">({rows.length}/{list.max})</span></div>
            {rows.map((row, i) => (
              <div key={i} className="grid gap-2 rounded-xl border border-line p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-2">#{i + 1}{rows.length > list.min && <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => setRows(rows.filter((_, j) => j !== i))} />}</div>
                {list.fields.map((fl) => (
                  <Field key={fl.name} label={fl.label}>
                    {fl.kind === 'textarea' ? (
                      <Textarea rows={2} maxLength={fl.max} value={row[fl.name] || ''} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, [fl.name]: e.target.value } : r)))} />
                    ) : (
                      <Input maxLength={fl.max} value={row[fl.name] || ''} onChange={(e) => setRows(rows.map((r, j) => (j === i ? { ...r, [fl.name]: e.target.value } : r)))} />
                    )}
                  </Field>
                ))}
              </div>
            ))}
            {rows.length < list.max && <Button size="sm" variant="soft" icon={Plus} className="justify-self-start" onClick={() => setRows([...rows, Object.fromEntries(list.fields.map((fl) => [fl.name, '']))])}>Add</Button>}
          </div>
        )
      })}
    </div>
  )
}

/** Theme customize: global colours + the home page hero, with a live preview. */
export function ThemeCustomizePage() {
  const res = useApi(THEME_SETTINGS)
  const d = res.data ?? res.stale
  const [edits, setEdits] = useState({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  if (!d) return <DetailState res={res} title="Customize" back={{ to: '/themes', label: 'Website theme' }} what="your theme" icon={Palette} />
  if (!d.supported)
    return (
      <>
        <PageHeader preview={false} title="Customize" back={{ to: '/themes', label: 'Website theme' }} />
        <Notice tone="info">The <b>{d.theme || 'current'}</b> theme can't be customized here. Switch to {(d.editable_themes || []).join(' or ')} to edit colours and content.</Notice>
      </>
    )
  const find = (pred) => {
    for (const p of d.pages) {
      const s = p.sections.find(pred)
      if (s) return { page: p.page, section: s }
    }
    return null
  }
  const targets = [find((s) => s.elements.some((e) => e.name.includes('color'))), find((s) => s.key === 'hero')].filter(Boolean)
  const value = (t) => edits[`${t.page}/${t.section.key}`] ?? t.section.data ?? {}
  const colors = targets[0] && targets[0].section.elements.some((e) => e.name.includes('color')) ? value(targets[0]) : {}
  const hero = targets.find((t) => t.section.key === 'hero')
  const h = hero ? value(hero) : {}
  const primary = colors.primary_color || '#14b8a6'
  const accent = colors.accent_color || '#6366f1'

  async function save() {
    setBusy(true)
    setNotice(null)
    try {
      for (const [k, data] of Object.entries(edits)) await request(`${THEME_SETTINGS}/${k}`, { method: 'PUT', body: { data } })
      setEdits({})
      res.reload()
      setNotice({ tone: 'success', text: 'Theme saved. Your website shows the changes now.' })
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader preview={false} title={`Customize ${d.theme}`} back={{ to: '/themes', label: 'Website theme' }} actions={<><Button variant="secondary" icon={Pencil} to="/themes/sections">All sections</Button><Button icon={Save} onClick={save} disabled={busy || !Object.keys(edits).length}>{busy ? 'Saving…' : 'Save changes'}</Button></>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <div className="grid content-start gap-4">
          {targets.map((t) => (
            <Card key={`${t.page}/${t.section.key}`} title={t.section.label}>
              <SectionFields section={t.section} data={value(t)} onChange={(data) => setEdits((p) => ({ ...p, [`${t.page}/${t.section.key}`]: data }))} />
            </Card>
          ))}
        </div>
        <Card padded={false} className="h-fit overflow-hidden">
          <div className="flex items-center gap-1.5 border-b border-line bg-page px-4 py-2.5"><i className="size-2.5 rounded-full bg-red-400" /><i className="size-2.5 rounded-full bg-amber-400" /><i className="size-2.5 rounded-full bg-green-400" /><span className="ml-3 text-xs text-ink-2">Preview</span></div>
          <div className="grid gap-4 p-8 sm:p-12" style={{ background: `linear-gradient(135deg, ${primary}18, ${accent}22)` }}>
            {h.eyebrow && <span className="w-fit rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: accent }}>{h.eyebrow}</span>}
            <h2 className="max-w-lg text-3xl font-extrabold tracking-tight sm:text-4xl">{h.title} {h.title_accent && <span style={{ color: primary }}>{h.title_accent}</span>}</h2>
            {h.subtitle && <p className="max-w-md text-ink-2">{h.subtitle}</p>}
            <div className="flex gap-3">
              {h.button_text && <span className="rounded-xl px-5 py-2.5 text-sm font-bold text-white" style={{ background: primary }}>{h.button_text}</span>}
              {h.button2_text && <span className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold">{h.button2_text}</span>}
            </div>
            {Array.isArray(h.trust) && h.trust.length > 0 && <div className="text-xs text-ink-2">{h.trust.map((t) => t.text).filter(Boolean).join(' · ')}</div>}
          </div>
        </Card>
      </div>
    </>
  )
}

export function ThemeSectionsPage() {
  const res = useApi(THEME_SETTINGS)
  const d = res.data ?? res.stale
  const [pageKey, setPageKey] = useState('')
  const [editing, setEditing] = useState(null) // {page, section}
  const [notice, setNotice] = useState(null)
  if (!d) return <DetailState res={res} title="Website sections" back={{ to: '/themes', label: 'Website theme' }} what="your sections" />
  if (!d.supported)
    return (
      <>
        <PageHeader preview={false} title="Website sections" back={{ to: '/themes', label: 'Website theme' }} />
        <Notice tone="info">The <b>{d.theme || 'current'}</b> theme doesn't have editable sections. Switch to {(d.editable_themes || []).join(' or ')} on the theme page.</Notice>
      </>
    )
  const page = d.pages.find((p) => p.page === pageKey) || d.pages[0]
  const toggle = async (s) => {
    try {
      await request(`${THEME_SETTINGS}/${page.page}/${s.key}`, { method: 'PUT', body: { visible: !s.visible } })
      res.reload()
    } catch (err) {
      setNotice({ tone: 'error', text: err.message })
    }
  }
  return (
    <>
      <PageHeader preview={false} title="Website sections" subtitle="Turn sections on or off and edit their content." back={{ to: '/themes', label: 'Website theme' }} />
      {d.pages.length > 1 && <Tabs tabs={d.pages.map((p) => ({ id: p.page, label: p.label }))} value={page.page} onChange={setPageKey} className="mb-4" />}
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <Card padded={false}>
        <ul className="divide-y divide-line">
          {page.sections.map((s, i) => (
            <li key={s.key} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-page text-xs font-bold text-ink-2">{i + 1}</span><b className="text-sm">{s.label}</b>{s.visible === false && <Badge>Hidden</Badge>}</div>
              <div className="flex items-center gap-3">
                {s.hideable && (
                  <button type="button" onClick={() => toggle(s)} className="inline-flex items-center gap-2.5 text-sm" aria-pressed={s.visible !== false} aria-label={`Show ${s.label}`}>
                    <span className={cx('relative h-6 w-11 rounded-full transition', s.visible !== false ? 'bg-brand' : 'bg-line')}><span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', s.visible !== false ? 'left-[22px]' : 'left-0.5')} /></span>
                  </button>
                )}
                {(s.elements.length > 0 || s.lists.length > 0) && <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing({ page: page.page, section: s })}>Edit</Button>}
              </div>
            </li>
          ))}
        </ul>
      </Card>
      {editing && <SectionEditor {...editing} onClose={() => setEditing(null)} onSaved={(text) => { setEditing(null); setNotice({ tone: 'success', text }); res.reload() }} />}
    </>
  )
}

function SectionEditor({ page, section, onClose, onSaved }) {
  const [data, setData] = useState(() => ({ ...(section.data || {}) }))
  return (
    <FormModal
      title={`Edit ${section.label}`}
      size="lg"
      onClose={onClose}
      extraFooter={
        <Button variant="ghost" icon={RotateCcw} onClick={async () => { await request(`${THEME_SETTINGS}/${page}/${section.key}`, { method: 'DELETE' }); onSaved(`${section.label} reset to the theme default.`) }}>Reset</Button>
      }
      onSubmit={async () => {
        await request(`${THEME_SETTINGS}/${page}/${section.key}`, { method: 'PUT', body: { data } })
        onSaved(`${section.label} saved.`)
      }}
    >
      <SectionFields section={section} data={data} onChange={setData} />
    </FormModal>
  )
}

/* ================= Team & roles ================= */
const USERS = '/api/admin/users/'
const PERMISSIONS = [
  ['students', 'Students'],
  ['tests', 'Tests & packages'],
  ['books', 'Books'],
  ['content', 'Documents & categories'],
  ['fees', 'Fees & invoices'],
  ['settings', 'Settings, blog & team'],
  ['ai', 'AI tools'],
]

function StaffModal({ staff, onClose, onSaved }) {
  const editing = !!staff
  const detail = useApi(editing ? `${USERS}${staff.id}` : null)
  const s = detail.data?.results ?? staff
  // "Courses" a teacher may see are packages: the backend stores them as `teachers` on each package
  // (course_ids on save = package ids; read back as `courses: [{_id, name}]`).
  const packages = withIds(useApi('/api/admin/packages/', { page: 1, size: 200 }).stale?.data)
  const [f, setF] = useState(() => ({
    firstname: staff?.firstname || '',
    lastname: staff?.lastname || '',
    email: staff?.email || '',
    mobile: staff?.mobile || '',
    password: '',
    status: String(staff?.status ?? 1) === '0' ? 0 : 1,
    permissions: staff?.permissions || ['students', 'tests'],
    course_restricted: !!staff?.course_restricted,
    course_ids: null, // null = not changed yet; the saved list comes from the detail call
  }))
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  const togglePerm = (p) => setF((x) => ({ ...x, permissions: x.permissions.includes(p) ? x.permissions.filter((y) => y !== p) : [...x.permissions, p] }))
  const chosenCourses = f.course_ids ?? (s?.courses || []).map((c) => idOf(c._id ?? c))
  return (
    <FormModal
      title={editing ? 'Edit team member' : 'Add team member'}
      size="lg"
      onClose={onClose}
      onSubmit={async () => {
        if (!f.firstname.trim()) throw new Error('Enter a first name.')
        if (!editing && (!f.email.trim() || !f.mobile.trim())) throw new Error('Email and mobile are required.')
        if (!editing && f.password.length < 6) throw new Error('Password must be at least 6 characters.')
        if (f.password && f.password.length < 6) throw new Error('Password must be at least 6 characters.')
        const body = { ...f, status: Number(f.status), course_ids: f.course_restricted ? chosenCourses : [] }
        if (editing) {
          delete body.email
          if (!body.password) delete body.password
          await request(`${USERS}${staff.id}`, { method: 'PUT', body })
        } else await request(USERS, { method: 'POST', body })
        onSaved(editing ? 'Team member saved.' : `${f.firstname} can now sign in.`)
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" required><Input value={f.firstname} onChange={set('firstname')} autoFocus /></Field>
        <Field label="Last name"><Input value={f.lastname} onChange={set('lastname')} /></Field>
        <Field label="Email" required={!editing} hint={editing ? "Login email can't be changed." : undefined}><Input type="email" value={f.email} onChange={set('email')} disabled={editing} autoComplete="off" /></Field>
        <Field label="Mobile" required={!editing}><Input value={f.mobile} onChange={set('mobile')} /></Field>
        <Field label={editing ? 'New password' : 'Password'} required={!editing} hint={editing ? 'Leave blank to keep the current password.' : 'At least 6 characters.'}><Input type="password" value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
        <Field label="Status"><Select value={f.status} onChange={set('status')} options={[{ value: 1, label: 'Active' }, { value: 0, label: 'Inactive' }]} /></Field>
        <Field label="Access" className="sm:col-span-2">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line p-3 sm:grid-cols-3">
            {PERMISSIONS.map(([k, label]) => (
              <label key={k} className="inline-flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={f.permissions.includes(k)} onChange={() => togglePerm(k)} />{label}</label>
            ))}
          </div>
        </Field>
        <Field label="Package access" className="sm:col-span-2">
          <div className="grid gap-2 rounded-xl border border-line p-3 text-sm">
            <label className="inline-flex items-center gap-2"><input type="radio" className="accent-brand" checked={!f.course_restricted} onChange={() => setF((p) => ({ ...p, course_restricted: false }))} /><b>All courses</b><span className="text-xs text-ink-2">sees every package, test and student</span></label>
            <label className="inline-flex items-center gap-2"><input type="radio" className="accent-brand" checked={f.course_restricted} onChange={() => setF((p) => ({ ...p, course_restricted: true }))} /><b>Only assigned packages</b><span className="text-xs text-ink-2">for teachers: sees just these packages and what's in them</span></label>
            {f.course_restricted && (
              <div className="mt-1 grid grid-cols-2 gap-2 pl-6 sm:grid-cols-3">
                {packages.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-2"><input type="checkbox" className="size-4 accent-brand" checked={chosenCourses.includes(c.id)} onChange={() => setF((p) => ({ ...p, course_ids: chosenCourses.includes(c.id) ? chosenCourses.filter((x) => x !== c.id) : [...chosenCourses, c.id] }))} />{c.name || 'Untitled package'}</label>
                ))}
                {!packages.length && <span className="text-xs text-ink-2">No packages yet.</span>}
              </div>
            )}
          </div>
        </Field>
      </div>
    </FormModal>
  )
}

export function UsersPage() {
  const [text, setText] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(search)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState(null)
  const res = useApi(USERS, { page, limit: 20, search })
  const shown = res.data ?? res.stale
  const label = Object.fromEntries(PERMISSIONS)
  const done = (text) => {
    setModal(null)
    setNotice({ tone: 'success', text })
    res.reload()
  }
  return (
    <>
      <PageHeader preview={false} title="Team & roles" subtitle="Staff logins and what each person can access." actions={<Button icon={UserPlus} onClick={() => setModal({ edit: null })}>Add user</Button>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="your team" />
      <Toolbar><SearchInput placeholder="Search by name, email, mobile…" value={text} onChange={(e) => setText(e.target.value)} /></Toolbar>
      <Table
        loading={res.loading}
        rows={withIds(shown?.results)}
        empty="No team members yet."
        pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 'name', label: 'Name', render: (r) => <Person name={[r.firstname, r.lastname].filter(Boolean).join(' ') || r.email} sub={r.course_restricted ? 'Teacher — assigned packages only' : undefined} /> },
          { key: 'c', label: 'Contact', render: (r) => <div><div>{r.email}</div><div className="text-xs text-ink-2">{r.mobile}</div></div> },
          { key: 'access', label: 'Access', render: (r) => <div className="flex flex-wrap gap-1">{(r.permissions || []).map((p) => <Badge key={p} tone="blue">{label[p] || p}</Badge>)}{!(r.permissions || []).length && <span className="text-ink-2">None</span>}</div> },
          { key: 'st', label: 'Status', render: (r) => <StatusBadge status={String(r.status ?? 1) === '0' ? 'Inactive' : 'Active'} /> },
          { key: 'a', label: 'Action', align: 'right', render: (r) => <div className="flex justify-end"><IconButton icon={Pencil} label="Edit" tone="brand" onClick={() => setModal({ edit: r })} /><IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => setModal({ del: r })} /></div> },
        ]}
      />
      {modal && 'edit' in modal && <StaffModal staff={modal.edit} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.del && (
        <ConfirmModal
          title="Remove team member?"
          message={`${[modal.del.firstname, modal.del.lastname].filter(Boolean).join(' ')} will no longer be able to sign in.`}
          confirmLabel="Remove"
          onConfirm={async () => {
            await request(`${USERS}${modal.del.id}`, { method: 'DELETE' })
            done('Team member removed.')
          }}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

/* ================= Help & support ================= */
const SUPPORT = '/api/admin/support/tickets'
const ticketStatus = (s) => ({ open: 'Open', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' })[s] || s
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')

export function SupportPage() {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const search = useDebounced(text.trim())
  const [page, setPage] = usePage(`${search}|${status}`)
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState(null)
  const res = useApi(SUPPORT, { page, size: 20, search, status })
  const shown = res.data ?? res.stale
  return (
    <>
      <PageHeader preview={false} title="Help & support" subtitle="Raise a ticket and our team will get back to you." actions={<Button icon={Plus} onClick={() => setOpen(true)}>New ticket</Button>} />
      <PageNotice notice={notice} onClose={() => setNotice(null)} />
      <LoadError res={res} what="your tickets" />
      <Toolbar>
        <SearchInput placeholder="Search by subject…" value={text} onChange={(e) => setText(e.target.value)} />
        <Select className="sm:w-40" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'open', label: 'Open' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }]} />
      </Toolbar>
      <Table
        loading={res.loading}
        rows={withIds(shown?.results)}
        empty="No tickets yet."
        pagination={{ page, pageSize: 20, total: shown?.total ?? 0, onPage: setPage }}
        columns={[
          { key: 's', label: 'Subject', render: (r) => <Link to={`/support/${r.id}`} className="font-semibold hover:text-brand">{r.subject}</Link> },
          { key: 'cat', label: 'Category', render: (r) => cap(r.category) },
          { key: 'p', label: 'Priority', render: (r) => <StatusBadge status={cap(r.priority)} /> },
          { key: 'st', label: 'Status', render: (r) => <StatusBadge status={ticketStatus(r.status)} /> },
          { key: 'u', label: 'Updated', render: (r) => fmtDateTime(r.updated_at) },
        ]}
      />
      {open && (
        <NewTicketModal
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false)
            setNotice({ tone: 'success', text: "Ticket submitted. We'll reply here." })
            res.reload()
          }}
        />
      )}
    </>
  )
}

function NewTicketModal({ onClose, onSaved }) {
  const [f, setF] = useState({ subject: '', category: 'general', priority: 'medium', message: '' })
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }))
  return (
    <FormModal
      title="New support ticket"
      submitLabel="Submit ticket"
      onClose={onClose}
      onSubmit={async () => {
        if (!f.subject.trim() || !f.message.trim()) throw new Error('Enter a subject and describe the problem.')
        await request(SUPPORT, { method: 'POST', body: f })
        onSaved()
      }}
    >
      <Field label="Subject" required><Input value={f.subject} onChange={set('subject')} placeholder="Briefly describe the issue" autoFocus /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category"><Select value={f.category} onChange={set('category')} options={['general', 'technical', 'billing', 'feature request', 'bug report'].map((v) => ({ value: v, label: cap(v) }))} /></Field>
        <Field label="Priority"><Select value={f.priority} onChange={set('priority')} options={['low', 'medium', 'high'].map((v) => ({ value: v, label: cap(v) }))} /></Field>
      </div>
      <Field label="Describe the problem" required><Textarea rows={5} value={f.message} onChange={set('message')} placeholder="What's going wrong? Steps to reproduce, anything that helps us fix it faster." /></Field>
    </FormModal>
  )
}

export function TicketDetailPage() {
  const { id } = useParams()
  const user = useSession()
  const res = useApi(`${SUPPORT}/${id}`)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [closing, setClosing] = useState(false)
  const t = res.data?.results ?? res.stale?.results
  if (!t) return <DetailState res={res} back={{ to: '/support', label: 'Help & support' }} what="this ticket" icon={LifeBuoy} />
  const closed = t.status === 'closed'

  async function send(e) {
    e.preventDefault()
    if (!reply.trim()) return
    setBusy(true)
    setError('')
    try {
      await request(`${SUPPORT}/${id}/reply`, { method: 'POST', body: { message: reply.trim() } })
      setReply('')
      res.reload()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader preview={false} title={t.subject} back={{ to: '/support', label: 'Help & support' }} actions={!closed && <Button variant="secondary" icon={ShieldCheck} onClick={() => setClosing(true)}>Close ticket</Button>}>
        <div className="mt-2 flex gap-2"><StatusBadge status={ticketStatus(t.status)} /><Badge>{cap(t.category)}</Badge><StatusBadge status={cap(t.priority)} /></div>
      </PageHeader>
      <Card padded={false} className="flex h-[60vh] flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {(t.messages || []).map((m, i) => {
            const me = m.sender === 'admin'
            return (
              <div key={i} className={cx('flex items-end gap-2.5', me && 'flex-row-reverse')}>
                {me ? <Avatar name={user?.name || m.sender_name || 'You'} size="sm" /> : <span className="grid size-7 place-items-center rounded-full bg-brand text-white"><LifeBuoy className="size-4" /></span>}
                <div className={cx('max-w-[75%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-line', me ? 'rounded-br-sm bg-brand text-white' : 'rounded-bl-sm bg-page')}>
                  {m.message}
                  <div className={cx('mt-1 text-[10px]', me ? 'text-white/70' : 'text-ink-2')}>{me ? 'You' : m.sender_name || 'psofts Support'} · {fmtDateTime(m.created_at)}</div>
                </div>
              </div>
            )
          })}
        </div>
        {error && <Notice tone="error" className="mx-3 mb-2">{error}</Notice>}
        {closed ? (
          <div className="border-t border-line p-3 text-center text-sm text-ink-2">This ticket is closed. <Link to="/support" className="text-brand underline">Open a new one</Link> if you need more help.</div>
        ) : (
          <form className="flex gap-2 border-t border-line p-3" onSubmit={send}>
            <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Type a reply…" />
            <Button icon={Send} type="submit" disabled={busy || !reply.trim()}>{busy ? 'Sending…' : 'Send'}</Button>
          </form>
        )}
      </Card>
      {closing && (
        <ConfirmModal
          title="Close ticket?"
          message="Close this ticket if your problem is solved. You can open a new one any time."
          confirmLabel="Close ticket"
          tone="primary"
          onConfirm={async () => {
            await request(`${SUPPORT}/${id}/close`, { method: 'POST' })
            setClosing(false)
            res.reload()
          }}
          onClose={() => setClosing(false)}
        />
      )}
    </>
  )
}

