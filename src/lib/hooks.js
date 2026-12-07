import { useEffect, useState } from 'react'

/** `value`, but only after it has stopped changing for `delay` ms (search-as-you-type). */
export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

/**
 * A page number that goes back to 1 whenever `key` (eg. the search + filters) changes,
 * without an extra render or effect.   const [page, setPage] = usePage(JSON.stringify({ q, status }))
 */
export function usePage(key) {
  const [s, setS] = useState({ key, page: 1 })
  const page = s.key === key ? s.page : 1
  return [page, (p) => setS({ key, page: typeof p === 'function' ? p(page) : p })]
}

/** Selection (array of ids) that is cleared whenever `key` changes, like usePage. */
export function useSelection(key) {
  const [s, setS] = useState({ key, ids: [] })
  const ids = s.key === key ? s.ids : []
  return [ids, (next) => setS({ key, ids: typeof next === 'function' ? next(ids) : next })]
}

/** Runs an async action with busy/error state:  const [run, busy, error, setError] = useAction() */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(fn) {
    setBusy(true)
    setError('')
    try {
      return await fn()
    } catch (err) {
      setError(err?.message || 'Something went wrong.')
      return undefined
    } finally {
      setBusy(false)
    }
  }
  return [run, busy, error, setError]
}
