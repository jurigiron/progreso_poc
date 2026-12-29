import ChartCard from '../components/ChartCard'
import { bars, lines } from '../components/charts'
import { GRID3, GRID2, Page, SectionTitle } from '../components/Layout'
import { useFilters } from '../hooks/useFilters'
import { series } from '../lib/aggregate'
import { byDim, latestScope, momChange, monthly, shareBars, type Bar } from '../lib/chartData'
import { segmentLabel } from '../lib/labels'
import { ActiveListings, DaysOnMarket, DemandIndex, MarketPpm2, NewListings, PricePositionKpi } from './kpis'
const SUP = 'market_supply_monthly.json'
export default function Market() {
  const { label } = useFilters()
  const zl = (k: string) => label('zone', k)
  return (
    <Page eyebrow="Mercado" title="Mercado y competencia" subtitle="Oferta observada de la competencia, precios de lista por m², posición de precio de los proyectos propios, demanda simulada y frescura de las fuentes. Comercio, oficinas y vivienda.">
      <div className={GRID3}>
        <ActiveListings /><MarketPpm2 /><PricePositionKpi /><NewListings /><DaysOnMarket /><DemandIndex />
      </div>
      <SectionTitle hint="Listados activos al cierre de cada mes (snapshot): se muestra la serie por mes o el último mes">Oferta y precios del mercado</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Oferta activa por mes y segmento" files={[SUP]} source="sem_market_supply_monthly" formula="Σ active_listings_count por mes y segmento (snapshot de cierre de mes)" warnings
          render={([s]) => { const m = monthly(s.doc, s.rows, 'market_month', 'active_listings_count', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'count') }} />
        <ChartCard title="Precio de lista por m² por mes y segmento (GTQ)" files={[SUP]} source="sem_market_supply_monthly" formula="Σ list_price_sum_gtq / Σ area_sum_m2 por mes y segmento"
          note="Precio de lista publicado, no de cierre. Cada punto es Σ/Σ de sus componentes."
          render={([s]) => { const m = monthly(s.doc, s.rows, 'market_month', 'price_per_m2_gtq', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'gtq') }} />
        <ChartCard title="Variación mensual del precio de lista por m²" files={[SUP]} source="sem_market_supply_monthly" formula="(Σ/Σ del mes / Σ/Σ del mes anterior) − 1, con todos los segmentos y zonas filtrados"
          note="Descriptiva: no implica una valoración."
          render={([s]) => { const m = monthly(s.doc, s.rows, 'market_month', 'price_per_m2_gtq'); return lines(momChange(m.data, 'price_per_m2_gtq'), ['price_per_m2_gtq'], 'pct') }} />
        <ChartCard title="Precio de lista por m² por zona (último mes, GTQ)" files={[SUP]} source="sem_market_supply_monthly" formula="Σ list_price_sum_gtq / Σ area_sum_m2 por zona, último mes del rango" warnings tall
          render={([s]) => bars(byDim(latestScope(s), (r) => r.zone_id, 'price_per_m2_gtq', zl), 'gtq')} />
        <ChartCard title="Mix de oferta por zona (último mes)" files={[SUP]} source="sem_market_supply_monthly" formula="listados activos de la zona / listados activos totales del mes" tall
          render={([s]) => bars(shareBars(latestScope(s), (r) => r.zone_id, 'active_listings_count', zl), 'pct', { color: 2 })} />
        <ChartCard title="Mix de oferta por segmento (último mes)" files={[SUP]} source="sem_market_supply_monthly" formula="listados activos del segmento / listados activos totales del mes"
          render={([s]) => bars(shareBars(latestScope(s), (r) => r.segment, 'active_listings_count', segmentLabel), 'pct', { color: 1 })} />
        <ChartCard title="Días en mercado por segmento" files={[SUP]} source="sem_market_supply_monthly" formula="Σ días de listados retirados / listados retirados, en el rango"
          note="Solo listados ya retirados; un segmento sin retiros queda sin dato."
          render={([s]) => bars(byDim(s, (r) => r.segment, 'average_days_on_market', segmentLabel), 'days', { color: 3 })} />
        <ChartCard title="Nuevos listados por mes y segmento" files={[SUP]} source="sem_market_supply_monthly" formula="Σ new_listings_count por mes y segmento"
          render={([s]) => { const m = monthly(s.doc, s.rows, 'market_month', 'new_listings_count', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'count') }} />
      </div>
      <SectionTitle hint="Compara precios de lista con precios de lista, en la misma zona y segmento">Posición de precio y competencia</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Posición de precio propia vs. mercado por zona (último mes)" files={['own_offer_monthly.json', SUP]} source="sem_own_offer_monthly + sem_market_supply_monthly"
          formula="(Σ lista propia disponible / Σ m²) / (Σ lista del mercado / Σ m²) por zona" tall
          note="1,00 = mismo precio por m². Las zonas sin unidades propias disponibles o con celda suprimida quedan sin dato."
          render={([own, mkt]) => {
            const o = series(own.doc, latestScope(own).rows, (r) => r.zone_id, 'own_price_per_m2_gtq')
            const m = series(mkt.doc, latestScope(mkt).rows, (r) => r.zone_id, 'price_per_m2_gtq')
            const data: Bar[] = o.filter((p) => p.value !== null).map((p) => {
              const mv = m.find((x) => x.key === p.key)?.value
              return { name: zl(p.key), value: mv ? (p.value as number) / mv : null, small: p.small }
            }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
            return bars(data, 'ratio', { ref: 1, refLabel: 'igual al mercado' })
          }} />
        <ChartCard title="Precio de lista por m² por competidor (último mes, GTQ)" files={['market_competitors_monthly.json']} source="sem_market_competitors_monthly"
          formula="Σ list_price_sum_gtq / Σ area_sum_m2 por competidor ficticio, último mes" tall warnings
          render={([s]) => bars(byDim(latestScope(s), (r) => r.competitor_id, 'price_per_m2_gtq', (k) => label('competitor', k)), 'gtq', { color: 1 })} />
      </div>
      <SectionTitle hint="Índice simulado: lo produce el generador sintético">Demanda simulada</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Índice de demanda por mes y segmento" simulated files={['demand_signals_simulated_monthly.json']} source="sem_demand_signals_simulated_monthly"
          formula="Σ demand_index_sum_simulated / Σ demand_index_count_simulated" warnings
          render={([s]) => { const m = monthly(s.doc, s.rows, 'signal_month', 'average_demand_index_simulated', (r) => segmentLabel(r.segment)); return lines(m.data, m.keys, 'index') }} />
        <ChartCard title="Índice de demanda por zona (último mes)" simulated files={['demand_signals_simulated_monthly.json']} source="sem_demand_signals_simulated_monthly"
          formula="Σ índice simulado / conteo por zona, último mes" tall
          render={([s]) => bars(byDim(latestScope(s), (r) => r.zone_id, 'average_demand_index_simulated', zl), 'index', { color: 3 })} />
      </div>
      <SectionTitle hint="Fecha de corte del dataset: 31 dic 2024. Los filtros no aplican">Confiabilidad y frescura de las fuentes</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Frescura de las fuentes (días desde la última actualización / frecuencia esperada)" files={['market_sources.json']} source="sem_market_sources"
          formula="days_since_update / update_frequency_days; mayor que 1 = vencida" warnings
          render={([s]) => {
            const out = bars(byDim(s, (r) => r.source_id, 'freshness_ratio', (k) => s.rows.find((r) => r.source_id === k)?.source_name ?? k), 'ratio', { ref: 1, refLabel: 'vencida > 1' })
            return { ...out, table: {
              columns: ['Fuente', 'Calificación', 'Frecuencia (días)', 'Días desde actualización', 'Razón', 'Estado'],
              rows: s.rows.map((r) => [r.source_name, r.reliability_rating, r.update_frequency_days, r.days_since_update, Math.round((r.freshness_ratio ?? 0) * 100) / 100, (r.freshness_ratio ?? 0) > 1 ? 'Vencida' : 'Al día']),
            } }
          }} />
        <ChartCard title="Cobertura de zonas por fuente" files={['market_sources.json']} source="sem_market_sources" formula="zonas con listados activos de la fuente / zonas totales"
          render={([s]) => {
            const data: Bar[] = s.rows.map((r) => ({ name: r.source_name, value: r.zones_total_count ? r.zones_covered_count / r.zones_total_count : null, small: false }))
            return bars(data, 'pct', { color: 4 })
          }} />
      </div>
      <p className="text-xs text-slate-500">Los listados son una muestra observada de la oferta, no el mercado completo. La calificación de confiabilidad A, B o C asignada por el generador, sin valor real.</p>
    </Page>
  )
}
