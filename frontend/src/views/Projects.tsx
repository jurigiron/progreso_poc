import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import ChartCard from '../components/ChartCard'
import { bars, lines, stacked } from '../components/charts'
import { ErrorState, LoadingState } from '../components/States'
import { GRID2, GRID3, Page, SectionTitle } from '../components/Layout'
import { useDocs } from '../hooks/useDocs'
import { useFilters } from '../hooks/useFilters'
import { applyFilters, latestRows, sum } from '../lib/aggregate'
import { byDim, monthly, type Bar } from '../lib/chartData'
import { fmt, monthShort } from '../lib/format'
import { PROJECT_STATUS_LABEL, STATUS_LABEL, segmentLabel } from '../lib/labels'
import type { Row } from '../lib/types'
import { Absorption, AvailableInventory, AvgDiscount, MonthsOfInventory, SalesVelocity, UnitsSold } from './kpis'
const SEG = 'sales_segment_monthly.json'
const PS = 'project_summary.json'
const STATUS_COLS = ['available_units_count', 'reserved_units_count', 'sold_units_count', 'delivered_units_count'] as const
const STATUS_KEYS = ['disponible', 'reservada', 'vendida', 'entregada']
function Scenarios() {
  const { filters } = useFilters()
  const st = useDocs(['pricing_scenarios_simulated.json', PS])
  const [sel, setSel] = useState(0)
  const view = useMemo(() => {
    if (st.status !== 'ready') return null
    const [sc, ps] = st.docs
    const psRows = applyFilters(ps, filters).rows
    const ids = new Set(psRows.map((r) => r.project_id))
    const rows = sc.rows.filter((r) => ids.has(r.project_id))
    const by = (pct: number) => sum(rows.filter((r) => r.price_change_pct === pct), ['available_units_count', 'available_list_price_sum_gtq', 'projected_units_sold_simulated', 'projected_revenue_gtq_simulated'])
    return { sc, rows, by, ps: psRows }
  }, [st, filters])
  if (st.status === 'loading') return <LoadingState />
  if (st.status === 'error') return <ErrorState message={st.message} retry={st.retry} />
  if (!view) return null
  const a = (view.sc.assumptions ?? {}) as Record<string, unknown>
  const pcts = (a.price_changes_pct as number[]) ?? [-10, -5, 0, 5, 10]
  const pct = pcts[sel]
  const cur = view.by(pct)
  const base = view.by(0)
  const rows = view.rows.filter((r) => r.price_change_pct === pct).sort((x, y) => y.projected_revenue_gtq_simulated - x.projected_revenue_gtq_simulated)
  const name = (id: string) => view.ps.find((r) => r.project_id === id)?.project_name ?? id
  const delta = base.projected_revenue_gtq_simulated ? cur.projected_revenue_gtq_simulated / base.projected_revenue_gtq_simulated - 1 : null
  return (
    <section className="card rise min-w-0 p-5" aria-label="Escenarios de precio (simulado)" data-testid="scenarios">
      <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">Escenarios de precio <span className="chip chip-sim">simulado</span></h3>
      <div className="notice mt-3 flex gap-2 rounded-lg px-3 py-2 text-xs leading-snug" data-testid="scenario-assumptions">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden />
        <p>
          Supuestos visibles: elasticidad supuesta <strong>{String(a.elasticity_simulated)}</strong> (no estimada de datos), horizonte <strong>{String(a.horizon_months)} meses</strong>, ritmo base = ventas de los últimos <strong>{String(a.velocity_window_months)} meses</strong> ÷ {String(a.velocity_window_months)}.
          Valor proyectado a <strong>precio de lista</strong>, sin descuento. No es ingreso real. No hay costos ni márgenes: no es rentabilidad.
        </p>
      </div>
      <div role="radiogroup" aria-label="Escenario de precio" className="mt-4 flex flex-wrap gap-2">
        {pcts.map((p, i) => (
          <button key={p} type="button" role="radio" aria-checked={i === sel} onClick={() => setSel(i)} data-testid={`scenario-${p}`}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${i === sel ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'}`}>
            {p === 0 ? 'Base' : `${p > 0 ? '+' : ''}${p} %`}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Unidades vendidas proyectadas (simulado)</p><p className="mt-1 text-xl font-semibold" data-testid="scenario-units">{fmt(cur.projected_units_sold_simulated, 'units')}</p><p className="text-xs text-slate-500">de {fmt(cur.available_units_count, 'count')} disponibles</p></div>
        <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Valor proyectado a lista (simulado)</p><p className="mt-1 text-xl font-semibold" data-testid="scenario-revenue">{fmt(cur.projected_revenue_gtq_simulated, 'gtq')}</p><p className="text-xs text-slate-500">Escenario, no ingreso real</p></div>
        <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Diferencia vs. base (simulado)</p><p className="mt-1 text-xl font-semibold">{delta === null ? 'Sin dato' : `${delta >= 0 ? '+' : ''}${fmt(delta, 'pct')}`}</p><p className="text-xs text-slate-500">Descriptiva, sin juicio</p></div>
      </div>
      <details className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700" open>
        <summary className="cursor-pointer select-none font-semibold text-brand-800">Ver tabla de datos: proyectos del escenario</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left" data-testid="scenario-table">
            <thead><tr><th className="sticky top-0 bg-slate-50 px-2 py-1">Proyecto</th><th className="sticky top-0 bg-slate-50 px-2 py-1">Disponibles</th><th className="sticky top-0 bg-slate-50 px-2 py-1">Unidades proyectadas (simulado)</th><th className="sticky top-0 bg-slate-50 px-2 py-1">Valor a lista (simulado)</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.project_id} className="border-b border-slate-100"><td className="px-2 py-1">{name(r.project_id)}</td><td className="px-2 py-1">{fmt(r.available_units_count, 'count')}</td><td className="px-2 py-1">{fmt(Number(r.projected_units_sold_simulated), 'units')}</td><td className="px-2 py-1">{fmt(Number(r.projected_revenue_gtq_simulated), 'gtq')}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
      <p className="mt-2 text-[11px] text-slate-500">Los cinco escenarios se calculan en SQL (<code>sem_pricing_scenarios_simulated</code>) y se exportan pre-agregados: esta vista solo selecciona uno. Periodo de {monthShort(view.sc.period.start_month)} a {monthShort(view.sc.period.end_month)}; los filtros de proyecto, segmento y zona se aplican con el resumen de proyectos.</p>
    </section>
  )
}
export default function Projects() {
  const { label } = useFilters()
  const pl = (k: string) => label('project', k)
  return (
    <Page eyebrow="Proyectos" title="Proyectos y pricing" subtitle="Portafolio de proyectos propios ficticios, tipologías, absorción, descuento sobre la lista vigente y escenarios de precio simulados con supuestos visibles.">
      <div className={GRID3}>
        <UnitsSold /><Absorption /><AvailableInventory /><AvgDiscount /><MonthsOfInventory /><SalesVelocity />
      </div>
      <SectionTitle hint="Ventas = reservas del mes. La absorción usa el snapshot de disponibles del mes anterior">Ventas, absorción y descuento</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Absorción mensual por segmento" files={[SEG]} source="sem_sales_segment_monthly" formula="ventas del mes / disponibles al inicio del mes, por segmento" warnings
          render={([s]) => { const m = monthly(s.doc, s.rows, 'sale_month', 'absorption_rate', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'pct') }} />
        <ChartCard title="Unidades vendidas por mes y segmento" files={[SEG]} source="sem_sales_segment_monthly" formula="Σ sales_count por mes y segmento"
          render={([s]) => { const m = monthly(s.doc, s.rows, 'sale_month', 'sales_count', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'count') }} />
        <ChartCard title="Descuento promedio por mes y segmento" files={[SEG]} source="sem_sales_segment_monthly" formula="1 − Σ precio de cierre / Σ precio de lista vigente, por mes y segmento"
          note="Compara cierre con la lista vigente en la fecha de venta; es la única fórmula que los combina."
          render={([s]) => { const m = monthly(s.doc, s.rows, 'sale_month', 'average_discount_rate', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'pct') }} />
        <ChartCard title="Descuento promedio por zona" files={['sales_zone_monthly.json']} source="sem_sales_zone_monthly" formula="1 − Σ cierre / Σ lista vigente por zona, en el rango" tall
          note="Celdas por zona pequeñas: parte queda en «Otros»."
          render={([s]) => bars(byDim(s, (r) => r.zone_id, 'average_discount_rate', (k) => label('zone', k)), 'pct', { color: 2 })} />
      </div>
      <SectionTitle hint="Estado de cada unidad al cierre de mes (snapshot): serie por mes o último mes">Inventario</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Unidades por estado y mes" files={['inventory_monthly.json']} source="sem_inventory_monthly" formula="Σ unidades por estado al cierre de cada mes (serie, nunca sumada entre meses)" warnings
          render={([s]) => {
            const months = [...new Set(s.rows.map((r) => r.snapshot_month as string))].sort()
            const data = months.map((m) => {
              const rows = s.rows.filter((r) => r.snapshot_month === m)
              const d: Record<string, string | number | null> = { x: monthShort(m) }
              STATUS_COLS.forEach((c, i) => { d[STATUS_LABEL[STATUS_KEYS[i]]] = sum(rows, [c])[c] })
              return d
            })
            return lines(data, STATUS_KEYS.map((k) => STATUS_LABEL[k]), 'count')
          }} />
        <ChartCard title="Unidades por estado y proyecto (último mes)" files={['inventory_by_project_monthly.json']} source="sem_inventory_by_project_monthly" formula="unidades por estado al cierre del último mes del rango" tall warnings
          render={([s]) => {
            const rows = latestRows(s.doc, s.rows)
            const data = rows.map((r: Row) => {
              const d: Record<string, string | number | null> = { x: pl(r.project_id) }
              STATUS_COLS.forEach((c, i) => { d[STATUS_LABEL[STATUS_KEYS[i]]] = r[c] })
              return d
            }).sort((a, b) => String(a.x).localeCompare(String(b.x)))
            return stacked(data, STATUS_KEYS.map((k) => STATUS_LABEL[k]), 'count', true)
          }} />
      </div>
      <SectionTitle hint="Todo el periodo: el filtro de mes no aplica">Portafolio de proyectos</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Avance de ventas por proyecto" files={[PS]} source="sem_project_summary" formula="ventas del periodo / unidades del proyecto" tall
          render={([s]) => bars(byDim(s, (r) => r.project_id, 'sell_through_rate', pl), 'pct')} />
        <ChartCard title="Velocidad de venta por proyecto (unidades por mes)" files={[PS]} source="sem_project_summary" formula="ventas del periodo / meses activos desde el lanzamiento" tall
          render={([s]) => bars(byDim(s, (r) => r.project_id, 'sales_velocity', pl), 'units', { color: 1 })} />
        <ChartCard title="Meses de inventario por proyecto" files={[PS]} source="sem_project_summary" formula="disponibles (último snapshot) / (ventas de los últimos 6 meses / 6)" tall
          note="Sin ventas en la ventana de 6 meses el valor es «Sin dato»."
          render={([s]) => bars(byDim(s, (r) => r.project_id, 'months_of_inventory', pl), 'months', { color: 2 })} />
        <ChartCard title="Descuento promedio por proyecto" files={[PS]} source="sem_project_summary" formula="1 − Σ cierre / Σ lista vigente por proyecto" tall
          render={([s]) => bars(byDim(s, (r) => r.project_id, 'average_discount_rate', pl), 'pct', { color: 3 })} />
        <ChartCard title="Estado de los proyectos" files={[PS]} source="sem_project_summary" formula="conteo de proyectos por estado al corte"
          render={([s]) => {
            const c = new Map<string, number>()
            for (const r of s.rows) c.set(r.project_status, (c.get(r.project_status) ?? 0) + 1)
            const data: Bar[] = [...c].map(([k, v]) => ({ name: PROJECT_STATUS_LABEL[k] ?? k, value: v, small: false }))
            return bars(data, 'count', { color: 4 })
          }} />
      </div>
      <SectionTitle hint="Catálogo de tipologías con precio de lista vigente (no de cierre)">Tipologías</SectionTitle>
      <ChartCard title="Precio de lista por m² por tipología (20 mayores, GTQ)" files={['typology_summary.json']} source="sem_typology_summary" formula="precio de lista vigente de la tipología / m²" tall warnings
        render={([s]) => {
          const all = s.rows.map((r) => ({ r, name: `${label('project', r.project_id)} · ${r.typology_name}` })).sort((a, b) => b.r.current_price_per_m2_gtq - a.r.current_price_per_m2_gtq)
          const data: Bar[] = all.slice(0, 20).map(({ r, name }) => ({ name, value: r.current_price_per_m2_gtq, small: false }))
          const out = bars(data, 'gtq', { color: 1 })
          return { ...out, table: {
            columns: ['Proyecto · tipología', 'Segmento', 'm²', 'Recámaras', 'Unidades', 'Disponibles', 'Precio de lista (GTQ)', 'GTQ por m²'],
            rows: all.map(({ r, name }) => [name, segmentLabel(r.segment), r.area_m2, r.bedrooms, r.units_total_count, r.available_units_count, r.current_list_price_gtq, Math.round(r.current_price_per_m2_gtq)]),
          } }
        }} />
      <SectionTitle hint="Simulado: el ingreso proyectado es un escenario con supuestos, no ingreso real">Escenarios de precio</SectionTitle>
      <Scenarios />
    </Page>
  )
}
