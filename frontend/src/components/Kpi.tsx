import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Area, AreaChart, ResponsiveContainer, YAxis } from 'recharts'
import { useDocs } from '../hooks/useDocs'
import { useFilters } from '../hooks/useFilters'
import { applyFilters, type Scoped } from '../lib/aggregate'
import { fmt, type Kind } from '../lib/format'
import type { ExportDoc, Filters } from '../lib/types'

export interface KpiResult { value: number | null; kind: Kind; sub?: string; small?: boolean }
export type Scope = Scoped & { doc: ExportDoc }

export function useScopes(docs: ExportDoc[], filters: Filters): Scope[] {
  return docs.map((d) => ({ doc: d, ...applyFilters(d, filters) }))
}

const sign = new Intl.NumberFormat('es-GT', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'always' })

/** Variación entre los dos últimos meses con dato del rango (descriptiva, sin juicio de bueno o malo). */
function delta(kind: Kind, t: (number | null)[]): { text: string; dir: 'up' | 'down' | 'flat' } | null {
  const v = t.filter((x): x is number => x !== null)
  if (v.length < 2) return null
  const [a, b] = [v[v.length - 2], v[v.length - 1]]
  let d: number
  let text: string
  if (kind === 'pct') { d = (b - a) * 100; text = `${sign.format(d)} pp` }
  else if (kind === 'points' || kind === 'pp' || kind === 'index' || kind === 'ratio' || kind === 'days' || kind === 'months' || kind === 'units') { d = b - a; text = `${sign.format(d)}${kind === 'pp' ? ' pp' : kind === 'points' ? ' pts' : kind === 'days' ? ' d' : kind === 'months' ? ' meses' : ''}` }
  else { if (!a) return null; d = (b / a - 1) * 100; text = `${sign.format(d)} %` }
  return { text, dir: Math.abs(d) < 0.05 ? 'flat' : d > 0 ? 'up' : 'down' }
}

function Spark({ data }: { data: (number | null)[] }) {
  const d = data.map((v, i) => ({ i, v }))
  return (
    <div className="h-11 w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={d} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={['dataMin', 'dataMax']} />
          <Area type="monotone" dataKey="v" stroke="var(--color-chart-1)" strokeWidth={1.75} fill="url(#spark)" dot={false} isAnimationActive={false} connectNulls />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function Kpi({ label, unit, files, compute, formula, source, simulated, note, icon: Icon, trend }: {
  label: string
  unit: string
  files: string[]
  compute: (s: Scope[], f: Filters) => KpiResult
  formula: string
  source: string
  simulated?: boolean
  note?: ReactNode
  icon?: LucideIcon
  trend?: (s: Scope[], f: Filters) => (number | null)[]
}) {
  const state = useDocs(files)
  const { filters } = useFilters()
  const id = label.replace(/\W+/g, '-').toLowerCase()
  let body: ReactNode
  if (state.status === 'loading') body = <div className="space-y-2" role="status" aria-label="Cargando" data-state="loading"><div className="h-8 w-28 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none" /><div className="h-10 animate-pulse rounded-lg bg-slate-50 motion-reduce:animate-none" /></div>
  else if (state.status === 'error') body = (
    <div role="alert" data-state="error" className="text-xs text-notice">
      No disponible. <button type="button" onClick={state.retry} className="font-semibold underline">Reintentar</button>
    </div>
  )
  else {
    const scopes = useScopes(state.docs, filters)
    const r = compute(scopes, filters)
    const empty = scopes.every((s) => s.rows.length === 0)
    const ign = [...new Set(scopes.flatMap((s) => s.ignored))]
    const tr = !empty && trend ? trend(scopes, filters) : []
    const dl = delta(r.kind, tr)
    body = empty ? <p className="py-4 text-sm text-slate-500" data-state="empty">Sin datos</p> : (
      <>
        <p className="text-[1.75rem] font-semibold leading-tight tracking-tight text-slate-900" data-testid={`kpi-${id}`}>{fmt(r.value, r.kind)}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          {dl && (
            <span className="chip bg-slate-100 text-slate-700" title="Variación entre los dos últimos meses del rango">
              {dl.dir === 'up' ? <ArrowUpRight className="h-3 w-3" aria-hidden /> : dl.dir === 'down' ? <ArrowDownRight className="h-3 w-3" aria-hidden /> : <Minus className="h-3 w-3" aria-hidden />}
              {dl.text} <span className="font-normal text-slate-500">vs. mes anterior</span>
            </span>
          )}
          {r.sub && <span className="text-xs text-slate-500">{r.sub}</span>}
        </div>
        {tr.filter((x) => x !== null).length > 2 && <div className="mt-2"><Spark data={tr} /></div>}
        {ign.length > 0 && <p className="mt-1 text-xs text-notice">No aplica: filtro de {ign.join(', ')}</p>}
        {r.small && <p className="chip notice mt-1">Muestra pequeña</p>}
      </>
    )
  }
  return (
    <article className="card rise p-5" aria-label={label} title={`Fórmula: ${formula}. Fuente: ${source}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {label} <span className="font-normal normal-case tracking-normal text-slate-400">({unit})</span>
        </h3>
        {Icon && <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-brand-50 text-brand-800"><Icon className="h-[18px] w-[18px]" aria-hidden /></span>}
      </div>
      {simulated && <span className="chip chip-sim mt-1">simulado</span>}
      <div className="mt-2">{body}</div>
      {note && <p className="mt-2 text-xs leading-snug text-slate-500">{note}</p>}
    </article>
  )
}
