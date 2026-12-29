import { useCallback, useEffect, useState } from 'react'
import { loadDoc } from '../lib/data'
import type { ExportDoc } from '../lib/types'

export type DocsState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'ready'; docs: ExportDoc[] }

/** Carga uno o varios JSON exportados con estados de carga y error con reintento. */
export function useDocs(files: string[]): DocsState {
  const key = files.join('|')
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ key: string; attempt: number; result: DocsState }>({ key: '', attempt: 0, result: { status: 'loading' } })
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  useEffect(() => {
    let alive = true
    Promise.all(key.split('|').map(loadDoc))
      .then((docs) => alive && setState({ key, attempt, result: { status: 'ready', docs } }))
      .catch((e: unknown) => alive && setState({ key, attempt, result: { status: 'error', message: e instanceof Error ? e.message : 'Error desconocido', retry } }))
    return () => { alive = false }
  }, [key, attempt, retry])
  return state.key === key && state.attempt === attempt ? state.result : { status: 'loading' }
}
