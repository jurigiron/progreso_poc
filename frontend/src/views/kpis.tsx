// KPIs compartidos entre páginas: solo suman componentes exportados y recalculan tasas. Las columnas snapshot usan el último mes del rango.
import { Activity, Banknote, CalendarClock, ClipboardCheck, Clock, Gauge, Home, Layers, Percent, Repeat, Scale, Tag, Target, TrendingUp, UserPlus, UsersRound } from 'lucide-react'
import Kpi, { type KpiResult, type Scope } from '../components/Kpi'
import { useFilters } from '../hooks/useFilters'
import { latestRows, pointValue, type Sums } from '../lib/aggregate'
import { monthly } from '../lib/chartData'
import { fmt, type Kind } from '../lib/format'
import type { Filters } from '../lib/types'
import type { LucideIcon } from 'lucide-react'
export const monthCol = (s: Scope) => s.doc.filters.supported.month
export const trendOf = (metric: string, idx = 0) => (s: Scope[]): (number | null)[] =>
  monthly(s[idx].doc, s[idx].rows, monthCol(s[idx]), metric).data.map((d) => d[metric] as number | null)
export const n = (v: number | undefined) => new Intl.NumberFormat('es-GT').format(v ?? 0)
interface Spec {
  label: string
  unit: string
  file: string | ((f: Filters) => string)
  source: string
  formula: string
  icon: LucideIcon
  kind: Kind
  metric: string
  mode?: 'range' | 'latest'
  note?: string
  simulated?: boolean
  sub?: (s: Sums) => string
}
export function MetricKpi(p: Spec) {
  const { filters } = useFilters()
  const file = typeof p.file === 'function' ? p.file(filters) : p.file
  return (
    <Kpi label={p.label} unit={p.unit} files={[file]} source={p.source} formula={p.formula} icon={p.icon} note={p.note} simulated={p.simulated}
      trend={trendOf(p.metric)}
      compute={(s): KpiResult => {
        const sc = s[0]
        const rows = p.mode === 'latest' ? latestRows(sc.doc, sc.rows) : sc.rows
        const pv = pointValue(sc.doc, rows, p.metric)
        return { value: pv.value, kind: p.kind, small: pv.small, sub: p.sub?.(pv.sums) }
      }} />
  )
}
const SUP = 'sem_market_supply_monthly'
export const ActiveListings = () => (
  <MetricKpi label="Oferta activa del mercado" unit="listados, último mes" file="market_supply_monthly.json" source={SUP} icon={Layers} kind="count" metric="active_listings_count" mode="latest"
    formula="listados publicados y no retirados al cierre del último mes del rango" note="Snapshot de un solo mes; no se suma entre meses." />
)
export const NewListings = () => (
  <MetricKpi label="Nuevos listados" unit="conteo, rango" file="market_supply_monthly.json" source={SUP} icon={TrendingUp} kind="count" metric="new_listings_count"
    formula="listados cuya fecha de publicación cae en el rango" />
)
export const MarketPpm2 = () => (
  <MetricKpi label="Precio por m² del mercado" unit="GTQ por m², lista" file="market_supply_monthly.json" source={SUP} icon={Banknote} kind="gtq" metric="price_per_m2_gtq" mode="latest"
    formula="Σ precio de lista / Σ m² de los listados activos del último mes (nunca promedio de promedios)" note="Precio de lista publicado, no de cierre." />
)
export const DaysOnMarket = () => (
  <MetricKpi label="Días en mercado" unit="días, retirados" file="market_supply_monthly.json" source={SUP} icon={Clock} kind="days" metric="average_days_on_market"
    formula="Σ (retiro − publicación) / listados retirados en el rango" sub={(s) => `${n(s.withdrawn_listings_count)} retirados`} />
)
export const DemandIndex = () => (
  <MetricKpi label="Índice de demanda" unit="índice base 100" file="demand_signals_simulated_monthly.json" source="sem_demand_signals_simulated_monthly" icon={Activity} kind="index"
    metric="average_demand_index_simulated" mode="latest" simulated formula="Σ índice simulado / conteo de señales del último mes" note="Simulado por el generador; no es demanda real." />
)
/** Posición de precio propia frente al mercado: razón de dos precios por m² (cada uno Σ/Σ), misma zona y segmento. */
export function PricePositionKpi() {
  const ratio = (s: Scope[]) => {
    const own = pointValue(s[0].doc, latestRows(s[0].doc, s[0].rows), 'own_price_per_m2_gtq').value
    const mkt = pointValue(s[1].doc, latestRows(s[1].doc, s[1].rows), 'price_per_m2_gtq').value
    return own !== null && mkt ? own / mkt : null
  }
  return (
    <Kpi label="Posición de precio propia vs. mercado" unit="razón, 1,00 = igual" files={['own_offer_monthly.json', 'market_supply_monthly.json']} source="sem_own_offer_monthly + sem_market_supply_monthly"
      formula="(Σ lista propia disponible / Σ m²) / (Σ lista del mercado / Σ m²), misma zona, segmento y mes" icon={Scale}
      note="Compara listas con listas. Nula si una celda está suprimida."
      trend={(s) => {
        const a = monthly(s[0].doc, s[0].rows, monthCol(s[0]), 'own_price_per_m2_gtq').data
        const b = monthly(s[1].doc, s[1].rows, monthCol(s[1]), 'price_per_m2_gtq').data
        return a.map((d) => { const m = b.find((x) => x.month === d.month); const mv = m?.price_per_m2_gtq as number | null; const ov = d.own_price_per_m2_gtq as number | null; return ov !== null && mv ? ov / mv : null })
      }}
      compute={(s) => ({ value: ratio(s), kind: 'ratio' })} />
  )
}
const SAL = 'sem_sales_segment_monthly'
export const UnitsSold = () => (
  <MetricKpi label="Unidades vendidas" unit="reservas, rango" file="sales_segment_monthly.json" source={SAL} icon={Home} kind="count" metric="sales_count"
    formula="conteo de ventas (reservas) con fecha en el rango" />
)
export const Absorption = () => (
  <MetricKpi label="Absorción mensual" unit="% del mes" file="sales_segment_monthly.json" source={SAL} icon={Gauge} kind="pct" metric="absorption_rate" mode="latest"
    formula="ventas del último mes / disponibles al inicio de ese mes (snapshot del mes anterior)" note="Un solo mes; nula en el mes de lanzamiento."
    sub={(s) => `${n(s.sales_count)} de ${n(s.opening_available_units_count)}`} />
)
export const AvailableInventory = () => (
  <MetricKpi label="Inventario disponible" unit="unidades, último mes" file={(f) => (f.project ? 'inventory_by_project_monthly.json' : 'inventory_monthly.json')} source="sem_inventory_monthly / sem_inventory_by_project_monthly"
    icon={Layers} kind="count" metric="available_units_count" mode="latest" formula="unidades en estado disponible al cierre del último mes del rango" note="Snapshot: nunca se suma entre meses." />
)
export const AvgDiscount = () => (
  <MetricKpi label="Descuento promedio" unit="% sobre lista vigente" file="sales_segment_monthly.json" source={SAL} icon={Tag} kind="pct" metric="average_discount_rate"
    formula="1 − Σ precio de cierre / Σ precio de lista vigente en la fecha de venta" note="Compara cierre con la lista vigente, sobre las mismas ventas." />
)
export const MonthsOfInventory = () => (
  <MetricKpi label="Meses de inventario" unit="meses, promedio 6 m" file="project_summary.json" source="sem_project_summary" icon={CalendarClock} kind="months" metric="months_of_inventory"
    formula="disponibles (último snapshot) / (ventas de los últimos 6 meses / 6)" note="Vista de todo el periodo: el filtro de mes no aplica." />
)
export const SalesVelocity = () => (
  <MetricKpi label="Velocidad de venta" unit="unidades por mes" file="project_summary.json" source="sem_project_summary" icon={TrendingUp} kind="units" metric="sales_velocity"
    formula="Σ ventas / Σ meses activos desde el lanzamiento" note="Vista de todo el periodo: el filtro de mes no aplica." />
)
const crmFile = (f: Filters) => (f.zone && !f.channel && !f.channelGroup && !f.segment ? 'crm_funnel_zone_monthly.json' : 'crm_funnel_channel_monthly.json')
const CRM = 'sem_crm_funnel_channel_monthly / sem_crm_funnel_zone_monthly'
export const Leads = () => (
  <MetricKpi label="Leads" unit="conteo, rango" file={crmFile} source={CRM} icon={UserPlus} kind="count" metric="leads_count" formula="leads creados en el rango (cohorte por mes de creación)" note="Sin datos personales." />
)
export const ContactRate = () => (
  <MetricKpi label="Conversión a contactado" unit="% de leads" file={crmFile} source={CRM} icon={UsersRound} kind="pct" metric="contact_rate" formula="contactados / leads"
    sub={(s) => `${n(s.contacted_count)} de ${n(s.leads_count)}`} />
)
export const GlobalConversion = () => (
  <MetricKpi label="Conversión lead a reserva" unit="% de leads" file={crmFile} source={CRM} icon={Target} kind="pct" metric="global_reservation_rate" formula="leads con reserva / leads"
    sub={(s) => `${n(s.reservation_count)} de ${n(s.leads_count)}`} note="Las cohortes recientes pueden seguir abiertas." />
)
export const LostRate = () => (
  <MetricKpi label="Tasa de pérdida" unit="% de leads" file={crmFile} source={CRM} icon={Percent} kind="pct" metric="lost_rate" formula="leads perdidos / leads" sub={(s) => `${n(s.lost_count)} de ${n(s.leads_count)}`} />
)
export const LeadToReservation = () => (
  <MetricKpi label="Días de lead a reserva" unit="días promedio" file="crm_funnel_channel_monthly.json" source="sem_crm_funnel_channel_monthly" icon={Clock} kind="days" metric="average_lead_to_reservation_days"
    formula="Σ (reserva − creación) / leads con reserva" sub={(s) => `${n(s.lead_to_reservation_days_count)} reservas`} />
)
export const Completeness = () => (
  <MetricKpi label="Completitud del CRM" unit="% de leads" file="crm_quality_monthly.json" source="sem_crm_quality_monthly" icon={ClipboardCheck} kind="pct" metric="complete_rate"
    formula="leads con zona, segmento y presupuesto / leads" />
)
export const Duplicates = () => (
  <MetricKpi label="Duplicados del CRM" unit="% de leads" file="crm_quality_monthly.json" source="sem_crm_quality_monthly" icon={Repeat} kind="pct" metric="duplicate_rate"
    formula="leads con contact_token ya visto / leads" />
)
export { fmt }
