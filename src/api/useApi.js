import { useCallback, useEffect, useState } from 'react'

import { request } from './client'

/**
 * GET `path` with `query` and keep the answer in state.
 *
 *   const { data, error, loading, stale, reload } = useApi('/api/admin/students/', { page })
 *
 * - Re-fetches whenever path or query change; pass a falsy path to skip the call.
 * - An answer that arrives after a newer request was started is dropped.
 * - `stale` is the last successful answer, handy to keep a table on screen while the next page loads.
 */
export function useApi(path, query) {
  const qs = JSON.stringify(query ?? {})
  const [nonce, setNonce] = useState(0)
  const [res, setRes] = useState({ key: null })
  const [stale, setStale] = useState(undefined)

  useEffect(() => {
    if (!path) return undefined
    let live = true
    const key = `${path}?${qs}#${nonce}`
    request(path, { query: JSON.parse(qs) }).then(
      (data) => {
        if (!live) return
        setRes({ key, data })
        setStale(data)
      },
      (error) => live && setRes({ key, error }),
    )
    return () => {
      live = false
    }
  }, [path, qs, nonce])

  const fresh = !!path && res.key === `${path}?${qs}#${nonce}`
  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return {
    data: fresh ? res.data : undefined,
    error: fresh ? res.error : undefined,
    loading: !!path && !fresh,
    stale,
    reload,
  }
}
