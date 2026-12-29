import ChartCard from '../components/ChartCard'
import { bars, lines } from '../components/charts'
import { GRID2, GRID4, Page, SectionTitle } from '../components/Layout'
import { useFilters } from '../hooks/useFilters'
import { sum } from '../lib/aggregate'
import { byDim, digitalLabel, monthly, shareBars, type Bar } from '../lib/chartData'
import { STAGE_LABEL, otherLabel } from '../lib/labels'
import { Completeness, ContactRate, Duplicates, GlobalConversion, LeadToReservation, Leads, LostRate } from './kpis'
const CH = 'crm_funnel_channel_monthly.json'
const STEPS: [string, string, string][] = [
  ['Leads', 'leads_count', ''], ['Contactado', 'contacted_count', 'leads_count'], ['Visita', 'visit_count', 'contacted_count'],
  ['Propuesta', 'proposal_count', 'visit_count'], ['Reserva', 'reservation_count', 'proposal_count'], ['Escritura', 'deed_count', 'reservation_count'],
]
export default function Crm() {
  const { label } = useFilters()
  const cl = (k: string) => label('channel', k)
  return (
    <Page eyebrow="CRM" title="CRM y comercialización" subtitle="Embudo de leads por etapa, conversión por canal y zona, tiempos, motivos de pérdida y calidad de datos del CRM. Los leads no llevan datos personales.">
      <div className={GRID4}>
        <Leads /><ContactRate /><GlobalConversion /><LostRate /><LeadToReservation /><Completeness /><Duplicates />
      </div>
      <SectionTitle hint="Cohorte por mes de creación del lead; etapa n / etapa n−1">Embudo y canales</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Embudo de leads por etapa" files={[CH]} source="sem_crm_funnel_channel_monthly" formula="leads que alcanzaron cada etapa; conversión = etapa n / etapa n−1" warnings
          render={([s]) => {
            const t = sum(s.rows, STEPS.map(([, c]) => c))
            const data: Bar[] = STEPS.map(([name, col]) => ({ name, value: t[col], small: false }))
            const out = bars(data, 'count', { color: 0 })
            return { ...out, table: {
              columns: ['Etapa', 'Leads', 'Conversión vs. etapa anterior', 'Conversión vs. leads'],
              rows: STEPS.map(([name, col, prev], i) => [name, t[col], i === 0 || !t[prev] ? null : Math.round((t[col] / t[prev]) * 1000) / 10, t.leads_count ? Math.round((t[col] / t.leads_count) * 1000) / 10 : null]),
            } }
          }} />
        <ChartCard title="Leads por mes: digital vs. presencial" files={[CH]} source="sem_crm_funnel_channel_monthly" formula="Σ leads_count por mes de creación y grupo de canal"
          render={([s]) => { const m = monthly(s.doc, s.rows, 'lead_month', 'leads_count', digitalLabel); return lines(m.data, m.keys, 'count') }} />
        <ChartCard title="Conversión de lead a reserva por canal" files={[CH]} source="sem_crm_funnel_channel_monthly" formula="Σ reservation_count / Σ leads_count por canal" tall
          note="Cohortes recientes pueden seguir abiertas. El CRM y las ventas no comparten llave: no se concilian."
          render={([s]) => bars(byDim(s, (r) => r.channel_id, 'global_reservation_rate', cl), 'pct')} />
        <ChartCard title="Días de lead a reserva por canal" files={[CH]} source="sem_crm_funnel_channel_monthly" formula="Σ días de creación a reserva / leads con reserva, por canal" tall
          render={([s]) => bars(byDim(s, (r) => r.channel_id, 'average_lead_to_reservation_days', cl), 'days', { color: 1 })} />
        <ChartCard title="Conversión de lead a reserva por zona de interés" files={['crm_funnel_zone_monthly.json']} source="sem_crm_funnel_zone_monthly" formula="Σ reservation_count / Σ leads_count por zona" tall
          render={([s]) => bars(byDim(s, (r) => r.zone_id, 'global_reservation_rate', (k) => (k === 'sin_dato' ? 'Sin dato' : label('zone', k))), 'pct', { color: 2 })} />
        <ChartCard title="Conversión por etapa y canal" files={[CH]} source="sem_crm_funnel_channel_monthly" formula="visit / contacted, proposal / visit, reservation / proposal por canal" tall
          render={([s]) => {
            const data: Bar[] = byDim(s, (r) => r.channel_id, 'visit_rate', cl)
            const rows = [...new Set(s.rows.map((r) => r.channel_id as string))].map((c) => {
              const t = sum(s.rows.filter((r) => r.channel_id === c), ['leads_count', 'contacted_count', 'visit_count', 'proposal_count', 'reservation_count'])
              const r = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null)
              return [cl(c), r(t.contacted_count, t.leads_count), r(t.visit_count, t.contacted_count), r(t.proposal_count, t.visit_count), r(t.reservation_count, t.proposal_count)]
            })
            const out = bars(data, 'pct', { color: 3 })
            return { ...out, table: { columns: ['Canal', '% contactado', '% visita', '% propuesta', '% reserva'], rows } }
          }} />
      </div>
      <SectionTitle hint="Mes del evento; sin filtros de canal o zona">Tiempos y pérdida</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Tiempo promedio en etapa (días)" files={['crm_activity_monthly.json']} source="sem_crm_activity_monthly" formula="Σ días hasta el siguiente evento / eventos con siguiente evento, por etapa"
          note="La etapa «Perdido» no tiene siguiente evento."
          render={([s]) => bars(byDim(s, (r) => r.stage, 'average_days_in_stage', (k) => STAGE_LABEL[k] ?? k, false), 'days', { color: 4 })} />
        <ChartCard title="Motivos de pérdida" files={['crm_loss_reasons_monthly.json']} source="sem_crm_loss_reasons_monthly" formula="leads perdidos por motivo / leads perdidos" tall
          render={([s]) => bars(shareBars(s, (r) => r.loss_reason, 'lost_count', otherLabel), 'pct', { color: 2 })} />
      </div>
      <SectionTitle hint="Campos obligatorios completos y duplicados">Calidad de datos del CRM</SectionTitle>
      <div className={GRID2}>
        <ChartCard title="Completitud por canal" files={['crm_quality_monthly.json']} source="sem_crm_quality_monthly" formula="leads con zona, segmento y presupuesto / leads, por canal" tall
          render={([s]) => bars(byDim(s, (r) => r.channel_id, 'complete_rate', cl), 'pct', { color: 0 })} />
        <ChartCard title="Duplicados por canal" files={['crm_quality_monthly.json']} source="sem_crm_quality_monthly" formula="leads con contact_token ya visto / leads, por canal" tall
          render={([s]) => bars(byDim(s, (r) => r.channel_id, 'duplicate_rate', cl), 'pct', { color: 2 })} />
        <ChartCard title="Completitud y duplicados por mes" files={['crm_quality_monthly.json']} source="sem_crm_quality_monthly" formula="Σ componentes por mes de creación"
          render={([s]) => {
            const a = monthly(s.doc, s.rows, 'lead_month', 'complete_rate').data
            const b = monthly(s.doc, s.rows, 'lead_month', 'duplicate_rate').data
            const data = a.map((d, i) => ({ x: d.x, 'Completitud': d.complete_rate as number | null, 'Duplicados': b[i]?.duplicate_rate as number | null }))
            return lines(data, ['Completitud', 'Duplicados'], 'pct')
          }} />
      </div>
      <p className="text-xs text-slate-500">Los leads son sintéticos y no contienen datos personales. Un duplicado es un lead posterior con el mismo token de contacto sintético.</p>
    </Page>
  )
}
