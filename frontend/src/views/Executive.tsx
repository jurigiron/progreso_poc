import { useMemo } from 'react'
import ChartCard from '../components/ChartCard'
import { bars, lines } from '../components/charts'
import { GRID2, GRID4, Page, SectionTitle } from '../components/Layout'
import { useDocs } from '../hooks/useDocs'
import { useFilters } from '../hooks/useFilters'
import { applyFilters, latestRows, lastMonth, pointValue, series } from '../lib/aggregate'
import { byDim, monthly, type Bar } from '../lib/chartData'
import { fmt, monthShort } from '../lib/format'
import { segmentLabel } from '../lib/labels'
import { Absorption, ActiveListings, AvailableInventory, AvgDiscount, GlobalConversion, MarketPpm2, PricePositionKpi, UnitsSold } from './kpis'
function Findings() {
  const { filters, label } = useFilters()
  const st = useDocs(['market_supply_monthly.json', 'sales_segment_monthly.json', 'crm_funnel_channel_monthly.json', 'market_sources.json', 'own_offer_monthly.json'])
  const text = useMemo(() => {
    if (st.status !== 'ready') return []
    const [sup, sal, crm, src, own] = st.docs
    const out: string[] = []
    const sr = applyFilters(sup, filters).rows
    const m = lastMonth(sup, sr)
    if (m) {
      const l = latestRows(sup, sr)
      const tot = pointValue(sup, l, 'price_per_m2_gtq')
      out.push(`En ${monthShort(m)} había ${fmt(pointValue(sup, l, 'active_listings_count').value, 'count')} listados activos en la muestra del mercado, con un precio de lista de ${fmt(tot.value, 'gtq')} por m² (Σ precio / Σ m²).`)
      const seg = series(sup, l, (r) => r.segment, 'price_per_m2_gtq').filter((p) => p.value !== null && p.key !== '__other__').sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
      if (seg.length > 1) out.push(`Por segmento, el precio de lista por m² va de ${fmt(seg[seg.length - 1].value, 'gtq')} (${segmentLabel(seg[seg.length - 1].key)}) a ${fmt(seg[0].value, 'gtq')} (${segmentLabel(seg[0].key)}).`)
      const ownL = latestRows(own, applyFilters(own, filters).rows)
      const ov = pointValue(own, ownL, 'own_price_per_m2_gtq').value
      if (ov !== null && tot.value) out.push(`El precio de lista por m² de las unidades propias disponibles es ${fmt(ov / tot.value, 'ratio')} veces el del mercado (1,00 = igual).`)
    }
    const sl = applyFilters(sal, filters).rows
    const ms = lastMonth(sal, sl)
    if (ms) {
      const a = pointValue(sal, latestRows(sal, sl), 'absorption_rate')
      out.push(`En ${monthShort(ms)} la absorción fue ${fmt(a.value, 'pct')} (${fmt(a.sums.sales_count, 'count')} ventas sobre ${fmt(a.sums.opening_available_units_count, 'count')} disponibles al inicio del mes). El descuento promedio del rango fue ${fmt(pointValue(sal, sl, 'average_discount_rate').value, 'pct')} sobre la lista vigente.`)
    }
    const cr = applyFilters(crm, filters).rows
    const c = pointValue(crm, cr, 'global_reservation_rate')
    if (c.sums.leads_count) out.push(`El CRM registró ${fmt(c.sums.leads_count, 'count')} leads en el rango; ${fmt(c.value, 'pct')} llegó a reserva. Las cohortes recientes pueden seguir abiertas.`)
    const stale = src.rows.filter((r) => (r.freshness_ratio ?? 0) > 1)
    out.push(`${stale.length} de ${src.rows.length} fuentes de mercado están vencidas frente a su frecuencia esperada${stale.length ? ` (${stale.map((r) => r.source_name).join('; ')})` : ''}.`)
    return out
  }, [st, filters, label])
  return (
    <section aria-label="Lectura descriptiva" className="card p-5" data-testid="findings">
      <h3 className="text-sm font-semibold text-slate-900">Lectura descriptiva de los datos filtrados</h3>
      {text.length === 0 ? <p className="mt-2 text-sm text-slate-500">Sin datos para describir.</p> : (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">{text.map((t) => <li key={t}>{t}</li>)}</ul>
      )}
      <p className="mt-2 text-xs text-slate-500">Describe lo que muestran los datos sintéticos. No sustenta causalidad ni representa desempeño real. Precio de lista no es precio de cierre.</p>
    </section>
  )
}
function Quality() {
  const st = useDocs(['dq_results.json', 'market_sources.json'])
  if (st.status !== 'ready') return null
  const rows = st.docs[0].rows
  const n = (sev: string, status: string) => rows.filter((r) => r.severity === sev && r.status === status).length
  return (
    <section aria-label="Calidad de datos" className="card p-5" data-testid="quality-summary">
      <h3 className="text-sm font-semibold text-slate-900">Calidad de datos</h3>
      <p className="mt-2 text-sm text-slate-700">
        Reglas BLOCKING: {n('BLOCKING', 'PASS')} PASS, {n('BLOCKING', 'FAIL')} FAIL. Reglas WARNING: {n('WARNING', 'PASS')} PASS, {n('WARNING', 'FAIL')} FAIL.
      </p>
      <p className="mt-1 text-xs text-slate-500">Los registros inválidos se marcan y se excluyen, no se descartan en silencio. Detalle en «Sobre el proyecto».</p>
    </section>
  )
}
export default function Executive() {
  const { label } = useFilters()
  return (
    <Page eyebrow="Junta Directiva" title="Resumen Ejecutivo" printable subtitle="Indicadores clave del mercado, de los proyectos propios y del CRM, con tendencias y lectura descriptiva. Vista pensada para presentar o imprimir.">
      <div className={GRID4}>
        <ActiveListings /><MarketPpm2 /><PricePositionKpi /><UnitsSold /><Absorption /><AvailableInventory /><AvgDiscount /><GlobalConversion />
      </div>
      <Findings />
      <SectionTitle hint="Serie por mes: cada punto sale de sus componentes">Tendencias</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Precio de lista por m² del mercado por segmento (GTQ)" files={['market_supply_monthly.json']} source="sem_market_supply_monthly" formula="Σ list_price_sum_gtq / Σ area_sum_m2 por mes y segmento" warnings
          render={([s]) => { const m = monthly(s.doc, s.rows, 'market_month', 'price_per_m2_gtq', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'gtq') }} />
        <ChartCard title="Unidades vendidas por mes" files={['sales_segment_monthly.json']} source="sem_sales_segment_monthly" formula="Σ sales_count por mes (reservas)"
          render={([s]) => { const m = monthly(s.doc, s.rows, 'sale_month', 'sales_count'); return lines(m.data, ['sales_count'], 'count') }} />
        <ChartCard title="Absorción mensual (todos los segmentos filtrados)" files={['sales_segment_monthly.json']} source="sem_sales_segment_monthly" formula="Σ ventas del mes / Σ disponibles al inicio del mes"
          render={([s]) => { const m = monthly(s.doc, s.rows, 'sale_month', 'absorption_rate'); return lines(m.data, ['absorption_rate'], 'pct') }} />
        <ChartCard title="Leads por mes" files={['crm_funnel_channel_monthly.json']} source="sem_crm_funnel_channel_monthly" formula="Σ leads_count por mes de creación"
          render={([s]) => { const m = monthly(s.doc, s.rows, 'lead_month', 'leads_count'); return lines(m.data, ['leads_count'], 'count') }} />
        <ChartCard title="Posición de precio por zona (último mes, propio / mercado)" files={['own_offer_monthly.json', 'market_supply_monthly.json']} source="sem_own_offer_monthly + sem_market_supply_monthly"
          formula="(Σ lista propia / Σ m²) / (Σ lista del mercado / Σ m²) por zona" tall
          render={([own, mkt]) => {
            const o = series(own.doc, latestRows(own.doc, own.rows), (r) => r.zone_id, 'own_price_per_m2_gtq')
            const mk = series(mkt.doc, latestRows(mkt.doc, mkt.rows), (r) => r.zone_id, 'price_per_m2_gtq')
            const data: Bar[] = o.filter((p) => p.value !== null).map((p) => { const mv = mk.find((x) => x.key === p.key)?.value; return { name: label('zone', p.key), value: mv ? (p.value as number) / mv : null, small: p.small } }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
            return bars(data, 'ratio', { ref: 1, refLabel: 'igual al mercado' })
          }} />
        <ChartCard title="Conversión de lead a reserva por canal" files={['crm_funnel_channel_monthly.json']} source="sem_crm_funnel_channel_monthly" formula="Σ reservation_count / Σ leads_count por canal" tall
          render={([s]) => bars(byDim(s, (r) => r.channel_id, 'global_reservation_rate', (k) => label('channel', k)), 'pct', { color: 2 })} />
      </div>
      <Quality />
    </Page>
  )
}
