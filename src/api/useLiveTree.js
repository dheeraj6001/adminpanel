import { useEffect, useState } from 'react'

import { apiUrl, getToken } from './client'

// Applies a Firebase-style stream event at `path`: "put" replaces, "patch" merges.
function setAt(root, path, data) {
  const parts = String(path || '/').split('/').filter(Boolean)
  if (!parts.length) return data
  const out = root && typeof root === 'object' ? { ...root } : {}
  let node = out
  for (let i = 0; i < parts.length - 1; i++) {
    node[parts[i]] = node[parts[i]] && typeof node[parts[i]] === 'object' ? { ...node[parts[i]] } : {}
    node = node[parts[i]]
  }
  const last = parts[parts.length - 1]
  if (data === null) delete node[last]
  else node[last] = data
  return out
}
const apply = (tree, type, p) =>
  type === 'put' ? setAt(tree, p.path, p.data) : Object.entries(p.data || {}).reduce((t, [k, v]) => setAt(t, `${String(p.path).replace(/\/$/, '')}/${k}`, v), tree)

/**
 * Follows a server-sent-events endpoint (live chat inbox / thread) and returns
 * { tree, error, live }. Uses fetch so the login token goes in the Authorization
 * header (EventSource can't send headers). Reconnects after a drop.
 */
export function useLiveTree(path) {
  const [state, setState] = useState({ path: null, tree: null, error: null, live: false })
  useEffect(() => {
    if (!path) return undefined
    const ctrl = new AbortController()
    let stopped = false
    let tree = null
    let retry
    async function run(delay = 1000) {
      try {
        const token = getToken()
        const res = await fetch(apiUrl(path), { headers: { Accept: 'text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, signal: ctrl.signal })
        if (!res.ok) {
          const d = await res.json().catch(() => null)
          const err = Object.assign(new Error(typeof d?.detail === 'string' ? d.detail : `Request failed (${res.status})`), { status: res.status })
          setState((s) => ({ ...s, path, error: err, live: false }))
          if (res.status === 401 || res.status === 403 || res.status === 404) return // no access / module off: don't retry
          throw err
        }
        setState((s) => ({ ...s, path, error: null, live: true }))
        const reader = res.body.getReader()
        const dec = new TextDecoder()
        let buf = ''
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          let i
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, i)
            buf = buf.slice(i + 2)
            let type = 'message'
            let data = ''
            block.split('\n').forEach((line) => {
              if (line.startsWith('event:')) type = line.slice(6).trim()
              else if (line.startsWith('data:')) data += line.slice(5).trim()
            })
            if ((type === 'put' || type === 'patch') && data) {
              try {
                const payload = JSON.parse(data)
                if (payload) {
                  tree = apply(tree, type, payload)
                  setState({ path, tree, error: null, live: true })
                }
              } catch {
                /* ignore a malformed event */
              }
            }
          }
        }
        throw new Error('closed')
      } catch (err) {
        if (stopped || err.name === 'AbortError') return
        setState((s) => ({ ...s, path, live: false }))
        retry = setTimeout(() => run(Math.min(delay * 2, 30000)), delay)
      }
    }
    run()
    return () => {
      stopped = true
      clearTimeout(retry)
      ctrl.abort()
    }
  }, [path])
  return state.path === path ? state : { tree: null, error: null, live: false }
}
