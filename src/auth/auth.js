// Admin sign-in against the backend (backend/app/controllers/auth/authController.py):
//   POST /auth/admin-login  {email, password}  →  {status, token, user}
// The token is a JWT with role "admin" (institute owner, or a staff login with `staff_id` + `permissions`).
import { useSyncExternalStore } from 'react'

import { getToken, request, setToken } from '../api/client'

/** Reads a JWT's claims without verifying it (the backend verifies it on every call). */
function claimsOf(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))
    const json = decodeURIComponent(
      bin
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    )
    return JSON.parse(json)
  } catch {
    return {}
  }
}

const listeners = new Set()
const notify = () => listeners.forEach((l) => l())
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

let cachedToken
let cachedUser = null

/** The signed-in admin, or null when there is no valid, unexpired admin token. */
export function currentUser() {
  const token = getToken()
  if (token === cachedToken) return cachedUser
  cachedToken = token
  cachedUser = null
  if (token) {
    const c = claimsOf(token)
    const valid = c.role === 'admin' && (typeof c.exp !== 'number' || c.exp * 1000 > Date.now())
    if (valid) {
      cachedUser = {
        id: c.id,
        name: c.name || '',
        email: c.email || '',
        isStaff: !!c.staff_id,
        permissions: Array.isArray(c.permissions) ? c.permissions : [],
        expiresAt: typeof c.exp === 'number' ? c.exp * 1000 : null,
      }
    }
  }
  return cachedUser
}

export async function login(email, password) {
  const res = await request('/auth/admin-login', { method: 'POST', body: { email, password } })
  if (!res || !res.token) throw new Error('Login failed')
  setToken(res.token)
  notify()
  return currentUser()
}

export function logout() {
  request('/auth/logout', { method: 'POST' }).catch(() => {}) // clears the backend's cookie too
  setToken(null)
  notify()
}

/** React hook: re-renders on login / logout. */
export function useSession() {
  return useSyncExternalStore(subscribe, currentUser)
}

// keep tabs in sync: logging out in one tab logs out the others
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === 'auth_token') notify()
  })
}
