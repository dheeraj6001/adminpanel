// Small formatting helpers shared by every API-backed page.

/** Ids arrive as plain strings, but tolerate {$oid} / {_id} / {id} too. */
export const idOf = (v) => (v && typeof v === 'object' ? (v.$oid ?? v._id ?? v.id) : v) ?? ''

/** Rows from the API with a stable `id` (what <Table> keys and selects on). */
export const withIds = (rows) => (rows ?? []).map((r) => ({ ...r, id: idOf(r._id ?? r.id) }))

/** A Mongo ObjectId starts with its creation time. */
export const createdAt = (id) => (/^[0-9a-f]{24}$/i.test(String(id)) ? new Date(parseInt(String(id).slice(0, 8), 16) * 1000) : null)

/** Epoch seconds, epoch ms, an ISO string or a Date → Date (or null). */
export function toDate(v) {
  if (v == null || v === '') return null
  if (v instanceof Date) return isNaN(v) ? null : v
  if (typeof v === 'number' || /^\d+(\.\d+)?$/.test(v)) {
    const n = Number(v)
    return new Date(n < 1e12 ? n * 1000 : n)
  }
  const d = new Date(v)
  return isNaN(d) ? null : d
}

export const fmtDate = (v) => {
  const d = toDate(v)
  return d ? d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
}
export const fmtDateTime = (v) => {
  const d = toDate(v)
  return d ? d.toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'
}
/** yyyy-mm-dd for <input type="date">, in local time. */
export const isoDay = (v = new Date()) => {
  const d = toDate(v)
  if (!d) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const plural = (n, word, many = word + 's') => `${Number(n || 0).toLocaleString()} ${Number(n) === 1 ? word : many}`
export const money = (n, currency = '₹') => `${currency}${Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
export const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0)

/** Message for a failed load: a 403 means the login lacks the permission/module. */
export const accessText = (error, what) => (error?.status === 403 ? `You don't have access to ${what}.` : error?.message || `Could not load ${what}.`)

/** Strip HTML tags (question/passage text is stored as HTML) for one-line previews. */
export const plainText = (html) => {
  if (!html) return ''
  const div = typeof document !== 'undefined' ? document.createElement('div') : null
  if (!div) return String(html).replace(/<[^>]*>/g, ' ')
  div.innerHTML = String(html)
  return (div.textContent || '').replace(/\s+/g, ' ').trim()
}

/** "1" / 1 / true / "active" / "published" → true */
export const truthyStatus = (v) => ['1', 'true', 'active', 'published', 'yes'].includes(String(v ?? '').toLowerCase())

/** Value for <input type="datetime-local"> (local time, minutes precision). */
export const localDateTime = (v) => {
  const d = toDate(v)
  if (!d) return ''
  return `${isoDay(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
