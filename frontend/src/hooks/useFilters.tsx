import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { OTHER } from '../lib/labels'
import type { Filters, Row } from '../lib/types'
import { useDocs } from './useDocs'
export interface Options {
  months: { value: string; label: string }[]
  zones: { value: string; label: string }[]
  segments: string[]
  projects: { value: string; label: string; segment: string }[]
  competitors: { value: string; label: string }[]
  channels: { value: string; label: string; group: string }[]
}
interface Ctx {
  filters: Filters
  set: (patch: Partial<Filters>) => void
  reset: () => void
  options: Options | null
  optionsError: string | null
  retry: () => void
  label: (kind: 'zone' | 'project' | 'competitor' | 'channel', id: string) => string
}
const EMPTY: Filters = { from: '', to: '', zone: '', segment: '', project: '', competitor: '', channel: '', channelGroup: '' }
const FilterContext = createContext<Ctx | null>(null)
export function FilterProvider({ children }: { children: ReactNode }) {
  const docs = useDocs(['filter_options.json'])
  const [state, setState] = useState<Filters>(EMPTY)
  const options = useMemo<Options | null>(() => {
    if (docs.status !== 'ready') return null
    const rows = docs.docs[0].rows as Row[]
    const by = (name: string) => rows.filter((r) => r.filter_name === name).sort((a, b) => a.sort_order - b.sort_order)
    const plain = (name: string) => by(name).map((r) => ({ value: r.filter_value as string, label: r.filter_label as string }))
    return {
      months: plain('month'),
      zones: plain('zone'),
      segments: by('segment').map((r) => r.filter_value),
      projects: by('project').map((r) => ({ value: r.filter_value, label: r.filter_label, segment: r.group_value })),
      competitors: plain('competitor'),
      channels: by('channel').map((r) => ({ value: r.filter_value, label: r.filter_label, group: r.group_value })),
    }
  }, [docs])
  const filters: Filters = useMemo(() => {
    const first = options?.months[0]?.value ?? ''
    const last = options?.months[options.months.length - 1]?.value ?? ''
    return { ...state, from: state.from || first, to: state.to || last }
  }, [state, options])
  const value: Ctx = {
    filters,
    set: (patch) => setState((s) => ({ ...s, ...patch })),
    reset: () => setState(EMPTY),
    options,
    optionsError: docs.status === 'error' ? docs.message : null,
    retry: docs.status === 'error' ? docs.retry : () => undefined,
    label: (kind, id) => {
      if (id === OTHER) return 'Otros'
      if (id === 'sin_dato') return 'Sin dato'
      const list = kind === 'zone' ? options?.zones : kind === 'project' ? options?.projects : kind === 'competitor' ? options?.competitors : options?.channels
      return list?.find((o) => o.value === id)?.label ?? id
    },
  }
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
}
export function useFilters(): Ctx {
  const c = useContext(FilterContext)
  if (!c) throw new Error('useFilters fuera de FilterProvider')
  return c
}
