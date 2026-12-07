// Small fetch wrapper for the psofts FastAPI backend (../backend), live at https://cloudapi.examrankers.com.
//
// The backend's base URL is VITE_API_URL, set per mode in .env.development / .env.production.
// Dev (`npm run dev`): relative URLs; the Vite proxy (vite.config.js) forwards /auth, /api and
//   /assets to VITE_API_URL, so no CORS is needed.
// Production build: calls VITE_API_URL directly.
//   If this panel is hosted on a different domain, add that domain to the backend's
//   CORS_ORIGINS env var on the server, eg. CORS_ORIGINS=https://admin.psofts.com

export const DEFAULT_API_URL = 'https://cloudapi.examrankers.com'

const API_URL = (import.meta.env.DEV ? '' : import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '')
const TOKEN_KEY = 'auth_token' // same key the backend's own admin pages use

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage blocked – the session just won't survive a reload */
  }
}

// The superadmin panel's "Open admin panel" hands over an institute login as
// #admin_token=… (a URL fragment never reaches a server). Keep it as this
// panel's login and drop it from the address bar.
try {
  const handed = new URLSearchParams(window.location.hash.slice(1)).get('admin_token')
  if (handed) {
    setToken(handed)
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
} catch {
  /* not running in a browser */
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status // 0 = server unreachable
  }
}

let onUnauthorized = () => {}
/** Called when the backend rejects the token (expired / revoked), so the app can go back to login. */
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn
}

/** FastAPI errors look like {detail: "..."} or {detail: [{msg: "..."}]} */
function errorMessage(data, status) {
  const d = data && data.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d) && d[0] && d[0].msg) return d[0].msg
  if (status === 429) return 'Too many attempts. Please wait a minute and try again.'
  if (status >= 500) return 'Server error. Please try again later.'
  return `Request failed (${status})`
}

function buildUrl(path, query) {
  let url = API_URL + path
  if (query) {
    const qs = new URLSearchParams()
    Object.entries(query).forEach(([k, v]) => v !== undefined && v !== null && v !== '' && qs.set(k, String(v)))
    const s = qs.toString()
    if (s) url += (url.includes('?') ? '&' : '?') + s
  }
  return url
}

/**
 * body: a plain object is sent as JSON; a FormData (file uploads) is sent as multipart.
 * raw: resolve with the fetch Response itself (for file downloads) instead of parsed JSON.
 */
export async function request(path, { method = 'GET', body, query, raw = false } = {}) {
  const url = buildUrl(path, query)
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData

  const headers = { Accept: raw ? '*/*' : 'application/json' }
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) })
  } catch {
    throw new ApiError('Cannot reach the server. Check that the backend is running.', 0)
  }

  if (raw && res.ok) return res

  let data = null
  try {
    data = await res.json()
  } catch {
    /* empty or non-JSON body */
  }

  if (!res.ok) {
    // A 401 on a logged-in call means the session is gone; the login call itself reports its own error.
    // The backend answers a dead session (expired, revoked, account disabled) with
    // 403 "Admin token required" (backend app/dependencies/auth.py admin_required), not 401.
    // A staff login's "You don't have access to this section" 403 is NOT a dead session.
    const sessionGone = res.status === 401 || (res.status === 403 && data?.detail === 'Admin token required')
    if (sessionGone && token && !path.startsWith('/auth/')) onUnauthorized()
    throw new ApiError(errorMessage(data, res.status), res.status)
  }
  return data
}

/** Fetches an authenticated file (eg. an Excel export) and saves it in the browser. */
export async function download(path, { query, filename } = {}) {
  const res = await request(path, { query, raw: true })
  const blob = await res.blob()
  const name = filename || /filename="?([^";]+)"?/i.exec(res.headers.get('Content-Disposition') || '')?.[1] || 'download'
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

/** POST one file as multipart "file" (plus any extra form fields); resolves with the JSON answer. */
export function upload(path, file, fields = {}) {
  const body = new FormData()
  body.append('file', file)
  Object.entries(fields).forEach(([k, v]) => v != null && body.append(k, v))
  return request(path, { method: 'POST', body })
}

/** Public site (student pages, share links). Same host as the API. */
export const SITE_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/+$/, '')

/** Full URL of an API path (for the rare call that needs raw fetch, eg. reading a stream). */
export const apiUrl = (path) => API_URL + path

/** Opens an authenticated file (eg. a book stream) in a new tab. */
export async function openFile(path) {
  const win = window.open('', '_blank')
  try {
    const res = await request(path, { raw: true })
    const href = URL.createObjectURL(await res.blob())
    if (win) win.location.href = href
    else window.location.href = href
    setTimeout(() => URL.revokeObjectURL(href), 60000)
  } catch (err) {
    win?.close()
    throw err
  }
}
