import { AlertTriangle, Download, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { useDocs } from '../hooks/useDocs'
import { useFilters } from '../hooks/useFilters'
import { downloadCsv } from '../lib/csv'
import { fmt, type Kind, NO_DATA, SUPPRESSED } from '../lib/format'
import type { ExportDoc, Filters } from '../lib/types'
import { useScopes, type Scope } from './Kpi'
import { EmptyState, ErrorState, LoadingState } from './States'

export interface TableData { columns: string[]; rows: (string | number | null)[][]; kinds?: (Kind | null)[] }
export interface ChartOut { chart: ReactNode; table?: TableData }

export default function ChartCard({ title, source, formula, files, render, note, simulated, warnings, tall }: {
  title: string
  source: string
  formula: string
  files: string[]
  render: (scopes: Scope[], filters: Filters) => ChartOut | null
  note?: string
  simulated?: boolean
  warnings?: boolean
  tall?: boolean
}) {
  const state = useDocs(files)
  const { filters } = useFilters()
  let body: ReactNode
  let docs: ExportDoc[] = []
  let ignored: string[] = []
  let suppressed = 0
  if (state.status === 'loading') body = <LoadingState />
  else if (state.status === 'error') body = <ErrorState message={state.message} retry={state.retry} />
  else {
    docs = state.docs
    const scopes = useScopes(docs, filters)
    ignored = [...new Set(scopes.flatMap((s) => s.ignored))]
    suppressed = scopes.reduce((a, s) => a + s.suppressed, 0)
    const out = scopes.every((s) => s.rows.length === 0) ? null : render(scopes, filters)
    body = out === null ? <EmptyState /> : (
      <>
        <div className={`${tall ? "h-[30rem]" : "h-72"} w-full`} role="img" aria-label={`Gráfico: ${title}`}>{out.chart}</div>
        {out.table && (
          <details className="no-print mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <summary className="cursor-pointer select-none font-semibold text-brand-800">Ver tabla de datos</summary>
            <button type="button" data-testid="csv-download" onClick={() => downloadCsv(title, out.table!)} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100">
              <Download className="h-3.5 w-3.5" aria-hidden /> Descargar CSV para Excel
            </button>
            <div className="mt-2 max-h-56 overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead><tr>{out.table.columns.map((c) => <th key={c} className="sticky top-0 border-b border-slate-200 bg-slate-50 px-2 py-1 font-semibold">{c}</th>)}</tr></thead>
                <tbody>
                  {out.table.rows.map((r, i) => (
                    <tr key={i} className="border-b border-slate-100 last:border-0">
                      {r.map((v, j) => {
                        const k = out.table!.kinds?.[j]
                        return <td key={j} className="px-2 py-1">{typeof v === 'number' && k ? fmt(v, k) : v === null ? NO_DATA : v}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </>
    )
  }
  const warn = warnings ? docs.flatMap((d) => d.warnings).filter((w, i, a) => a.findIndex((x) => x.code === w.code) === i && w.code !== 'WARN_SUPPRESSION' && w.code !== 'WARN_VALIDITY') : []
  return (
    <section className="card rise p-5" aria-label={title} data-chart={title}>
      <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">
        {title}
        {simulated && <span className="chip chip-sim">simulado</span>}
      </h3>
      <div className="mt-3">{body}</div>
      {warn.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {warn.map((w) => (
            <p key={w.code} className="notice flex gap-2 rounded-lg px-3 py-2 text-xs leading-snug" data-testid={`warning-${w.code}`}>
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden /> {w.text}
            </p>
          ))}
        </div>
      )}
      <div className="mt-3 space-y-1 border-t border-dashed border-slate-200 pt-3 text-[11px] leading-snug text-slate-500">
        <p className="flex gap-1.5"><Info className="mt-px h-3 w-3 flex-none" aria-hidden /><span><span className="font-semibold text-slate-600">Fuente:</span> {source} · <span className="font-semibold text-slate-600">Fórmula:</span> {formula}</span></p>
        {ignored.length > 0 && <p className="text-notice">No aplica a este gráfico: filtro de {ignored.join(', ')}.</p>}
        {suppressed > 0 && <p>{SUPPRESSED}: {suppressed} celdas con menos de {docs[0]?.min_cell_size ?? 10} registros no se suman (las agrupadas en «Otros» sí).</p>}
        {note && <p>{note}</p>}
      </div>
    </section>
  )
}
