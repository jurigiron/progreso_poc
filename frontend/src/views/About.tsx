import { useEffect, useState, type ReactNode } from 'react'
import { LoadingState, ErrorState } from '../components/States'
import { Page } from '../components/Layout'
import { useDocs } from '../hooks/useDocs'
import { loadManifest } from '../lib/data'
import { dateTime, fmt } from '../lib/format'
import { applyFilters, lastMonth, latestRows, pointValue, sum } from '../lib/aggregate'
import type { Filters, Manifest, Row } from '../lib/types'
import { ArchitectureFlow, GovernanceFlow, KiroFlow, KpiFlow, QualityFlow } from './Flows'
import ModelExplorer from './ModelExplorer'
const ALL: Filters = { from: '', to: '', zone: '', segment: '', project: '', competitor: '', channel: '', channelGroup: '' }
function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="card rise scroll-mt-24 p-6">
      <h3 id={`${id}-t`} className="flex items-center gap-3 text-lg font-semibold tracking-tight text-slate-900"><span className="h-6 w-1.5 rounded-full bg-brand-700" aria-hidden />{title}</h3>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">{children}</div>
    </section>
  )
}

const Box = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70">
    <p className="text-sm font-semibold text-slate-900">{title}</p>
    <div className="mt-1 text-xs text-slate-700">{children}</div>
  </div>
)

const Illustrative = () => (
  <p className="inline-block rounded bg-amber-100 px-2 py-1 text-xs font-bold text-amber-950" data-testid="illustrative">
    ILUSTRATIVO: propuesta de trabajo, sin métricas ni datos reales. No describe a ninguna empresa.
  </p>
)

const LAYERS = [
  ['raw', 'CSV sintéticos con BOM, generados de forma determinista (semilla fija). Solo lectura.'],
  ['staging', 'Todo como texto en la carga; tipado estricto; banderas is_valid y dq_issue. Nada se borra en silencio.'],
  ['calidad de datos', 'Reglas PASS/FAIL (BLOCKING y WARNING), excepciones por registro y cascada de invalidez.'],
  ['marts', 'Dimensiones conformadas y hechos con grano explícito. Solo registros válidos.'],
  ['semántica', 'Vistas sem_* con KPIs, numerador y denominador. Única fuente de las métricas.'],
  ['exportación JSON', 'Agregados validados, con supresión de celdas pequeñas y auditoría entre archivos antes de publicar.'],
  ['React', 'Formato, filtros y gráficos sobre JSON estático. Recalcula tasas sumando componentes.'],
]
const FACTS = [
  ['fct_unit_status_snapshot', '1 fila por unidad y mes (estado al cierre)', 'snapshot_month', 'unidad (dim_unit → tipología → proyecto → zona)'],
  ['fct_sales', '1 fila por venta (reserva)', 'sale_date', 'unidad, con precio de lista vigente'],
  ['fct_price_list', '1 fila por versión de precio de lista', 'valid_from', 'tipología'],
  ['fct_market_listing', '1 fila por listado observado', 'published_date', 'competidor, fuente, zona'],
  ['fct_demand_signal', '1 fila por zona, segmento y mes (simulado)', 'signal_month', 'zona'],
  ['fct_lead', '1 fila por lead', 'created_date', 'canal, zona'],
  ['fct_crm_stage_event', '1 fila por cambio de etapa', 'event_date', 'lead (referencia de llave)'],
]
function Quality() {
  const st = useDocs(['dq_results.json', 'dq_metrics.json', 'dq_exception_counts.json'])
  const [man, setMan] = useState<Manifest | null>(null)
  useEffect(() => { loadManifest().then(setMan).catch(() => setMan(null)) }, [])
  if (st.status === 'loading') return <LoadingState />
  if (st.status === 'error') return <ErrorState message={st.message} retry={st.retry} />
  const [res, met, exc] = st.docs.map((d) => d.rows as Row[])
  const count = (sev: string, status: string) => res.filter((r) => r.severity === sev && r.status === status).length
  const excluded = exc.filter((r) => /^DQ-(PK|NUL|CAT|TYP|FK|DATE|RNG|CON|CAS)/.test(r.rule_id))
  const warn = res.filter((r) => r.severity === 'WARNING' && r.affected_rows > 0 && r.threshold !== null).sort((a, b) => b.affected_rows - a.affected_rows)
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-4" data-testid="quality-cards">
        <Box title="Reglas BLOCKING">{count('BLOCKING', 'PASS')} PASS · {count('BLOCKING', 'FAIL')} FAIL. Un FAIL impide publicar.</Box>
        <Box title="Reglas WARNING">{count('WARNING', 'PASS')} PASS · {count('WARNING', 'FAIL')} FAIL. Marcan y excluyen registros.</Box>
        <Box title="Excepciones por regla y columna">{excluded.length} combinaciones con registros excluidos (sin identificadores).</Box>
        <Box title="Celdas suprimidas">{man ? `${man.suppressed_cell_count_total} celdas con menos de ${man.min_cell_size} registros` : 'No disponible'}.</Box>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-left text-xs">
          <caption className="pb-1 text-left font-semibold text-slate-800">Reglas WARNING con registros afectados (anomalías controladas del generador)</caption>
          <thead><tr className="border-b border-slate-200"><th className="py-1 pr-2">Regla</th><th className="px-2">Afectados</th><th className="px-2">Total</th><th className="px-2">Resultado</th></tr></thead>
          <tbody>{warn.map((r) => (
            <tr key={r.rule_id + r.table_name} className="border-b border-slate-100">
              <td className="py-1 pr-2 font-mono">{r.rule_id}</td><td className="px-2">{fmt(r.affected_rows, 'count')}</td><td className="px-2">{fmt(r.total_rows, 'count')}</td><td className="px-2">{r.status}</td>
            </tr>))}</tbody>
        </table>
      </div>
      <p><span className="font-semibold">Casos válidos informativos</span> (se reportan, no son error): {met.map((m) => `${m.description}: ${fmt(m.record_count, 'count')} de ${fmt(m.total_rows, 'count')}`).join('; ')}.</p>
      {man && <p className="text-xs text-slate-500">Generado el {dateTime(man.generated_at)}. {man.files.length} archivos JSON. Mínimo de celda: {man.min_cell_size}. Muestra pequeña: menos de {man.small_sample_threshold} registros.</p>}
    </>
  )
}

function EndToEnd() {
  const st = useDocs(['market_supply_monthly.json'])
  if (st.status === 'loading') return <LoadingState />
  if (st.status === 'error') return <ErrorState message={st.message} retry={st.retry} />
  const doc = st.docs[0]
  const rows = applyFilters(doc, { ...ALL, from: doc.period.start_month, to: doc.period.end_month }).rows
  const m = lastMonth(doc, rows)
  const l = latestRows(doc, rows)
  const t = sum(l, ['list_price_sum_gtq', 'area_sum_m2', 'active_listings_count'])
  const ppm2 = pointValue(doc, l, 'price_per_m2_gtq').value
  return (
    <>
      <KpiFlow />
      <details className="rounded-xl bg-slate-50 p-3 text-xs">
        <summary className="cursor-pointer font-semibold text-brand-800">Ver los pasos como lista</summary>
        <ol className="mt-2 space-y-2" data-testid="e2e-steps">
          {[
            ['Fuente', 'market_listings.csv: competitor_id, source_id, zone_id, segment, area_m2, list_price_gtq, published_date y withdrawn_date.'],
            ['Staging', 'stg_market_listings: precio con 2 decimales y área tipados. Reglas: precio y área positivos, llave única, FK a competidores, fuentes y zonas.'],
            ['Mart', 'fct_market_listing (grano: 1 fila por listado), con el mes de publicación y el de retiro.'],
            ['Vista semántica', 'sem_market_supply_monthly (mes × zona × segmento): listados activos al cierre del mes, Σ precio de lista y Σ m².'],
            ['JSON', 'market_supply_monthly.json con celdas de menos de 10 listados suprimidas y agrupadas en «Otros». Nunca se exporta un precio por m² por celda para promediar.'],
            ['Tablero', 'El frontend suma componentes del último mes y calcula Σ precio / Σ m². El snapshot nunca se suma entre meses.'],
          ].map(([a, b], i) => (
            <li key={a} className="flex gap-2"><span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{i + 1}</span><span><strong>{a}.</strong> {b}</span></li>
          ))}
        </ol>
      </details>
      <div className="rounded-xl bg-brand-50 p-4 ring-1 ring-brand-200" data-testid="e2e-example">
        <p className="font-semibold text-brand-900">Ejemplo con los datos publicados (último mes con datos: {m ?? 'sin dato'}, celdas publicadas)</p>
        <p>Listados activos: {fmt(t.active_listings_count, 'count')} · Σ precio de lista: {fmt(t.list_price_sum_gtq, 'gtq')} · Σ superficie: {fmt(t.area_sum_m2, 'm2')}</p>
        <p>Precio por m² = {fmt(t.list_price_sum_gtq, 'gtq')} / {fmt(t.area_sum_m2, 'm2')} = <strong>{fmt(ppm2, 'gtq')}</strong> por m²</p>
        <p className="text-xs text-slate-600">Valor de un dataset sintético y precio de lista. No representa el mercado real.</p>
      </div>
    </>
  )
}
function Brief() {
  const st = useDocs(['market_supply_monthly.json', 'sales_segment_monthly.json', 'crm_funnel_channel_monthly.json', 'project_summary.json'])
  if (st.status === 'loading') return <LoadingState />
  if (st.status === 'error') return <ErrorState message={st.message} retry={st.retry} />
  const [sup, sal, crm, ps] = st.docs
  const f = (d: typeof sup) => applyFilters(d, { ...ALL, from: d.period.start_month, to: d.period.end_month }).rows
  const l = latestRows(sup, f(sup))
  const absorption = pointValue(sal, latestRows(sal, f(sal)), 'absorption_rate')
  const conv = pointValue(crm, f(crm), 'global_reservation_rate')
  const disc = pointValue(sal, f(sal), 'average_discount_rate').value
  const mo = pointValue(ps, f(ps), 'months_of_inventory').value
  return (
    <div lang="en" className="space-y-3" data-testid="brief-en">
      <p className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">Synthetic data — unofficial conceptual project, not affiliated with Cementos Progreso.</p>
      <p><strong>Purpose.</strong> A conceptual case study for the Business Intelligence Coordinator role: it shows how to monitor a real estate market (retail, offices and housing), compare it with a fictitious own portfolio, and run a CRM improvement agenda, using only synthetic data. It does not model cement or materials sales and does not describe the company&apos;s organization.</p>
      <p><strong>What the data shows (last published month, synthetic).</strong></p>
      <ul className="list-disc space-y-1 pl-5">
        <li>The observed market sample had {fmt(pointValue(sup, l, 'active_listings_count').value, 'count')} active listings at a list price of {fmt(pointValue(sup, l, 'price_per_m2_gtq').value, 'gtq')} per m² (sum of prices over sum of m², never an average of averages). List price is not closing price.</li>
        <li>Monthly absorption in the last month was {fmt(absorption.value, 'pct')} ({fmt(absorption.sums.sales_count, 'count')} sales over {fmt(absorption.sums.opening_available_units_count, 'count')} units available at the start of the month). Average discount to the list price in force was {fmt(disc, 'pct')} over the whole period.</li>
        <li>Portfolio inventory stands at {fmt(mo, 'months')} of sales (declared 6-month average rate). The CRM funnel converts {fmt(conv.value, 'pct')} of leads to a reservation over the period; recent cohorts may still be open.</li>
      </ul>
      <p><strong>Pricing.</strong> Five price scenarios (−10 %, −5 %, base, +5 %, +10 %) are computed in SQL with an assumed elasticity of −1.2 and a 12-month horizon. They are simulated list-price values, not real revenue. There are no costs or margins, so no profitability is calculated.</p>
      <p><strong>Trust.</strong> Every figure comes from an executed query. Records are validated (BLOCKING and WARNING rules), cells under 10 records are suppressed and cross-file audited before publishing, and snapshots are never summed across months.</p>
      <p><strong>Decisions this supports.</strong> Where list prices sit against the market by zone and segment, how fast each project absorbs inventory, which sources are stale, and where the CRM loses leads or data quality. These are descriptions of a synthetic dataset, not recommendations about any real market.</p>
    </div>
  )
}
function CrmDiagnosis() {
  const st = useDocs(['crm_quality_monthly.json', 'crm_funnel_channel_monthly.json', 'dq_metrics.json'])
  if (st.status === 'loading') return <LoadingState />
  if (st.status === 'error') return <ErrorState message={st.message} retry={st.retry} />
  const [q, fn] = st.docs
  const f = (d: typeof q) => applyFilters(d, { ...ALL, from: d.period.start_month, to: d.period.end_month }).rows
  const comp = pointValue(q, f(q), 'complete_rate')
  const dup = pointValue(q, f(q), 'duplicate_rate')
  const loss = pointValue(fn, f(fn), 'lost_rate')
  return (
    <ul className="list-disc space-y-1 pl-5" data-testid="crm-diagnosis">
      <li>Completitud de campos (zona, segmento y presupuesto): {fmt(comp.value, 'pct')} de los leads, medida sobre el CRM sintético del caso.</li>
      <li>Duplicados por token de contacto: {fmt(dup.value, 'pct')} de los leads.</li>
      <li>Tasa de pérdida del embudo: {fmt(loss.value, 'pct')} de los leads de las cohortes.</li>
      <li>El CRM y el registro de ventas no comparten llave: sus volúmenes no se concilian (regla informativa DQ-REC-crm-sales).</li>
    </ul>
  )
}

const BACKLOG: [string, string, string, string][] = [
  ['1', 'Validación en captura de zona, segmento y rango de presupuesto', 'Mejora la completitud medida en el diagnóstico', 'Bajo'],
  ['2', 'Regla de deduplicación por clave de contacto antes de crear un lead', 'Reduce los duplicados medidos', 'Medio'],
  ['3', 'Llave compartida entre CRM y registro de ventas', 'Permite conciliar reservas del CRM con ventas', 'Medio'],
  ['4', 'Motivo de pérdida obligatorio y con catálogo cerrado', 'Hace comparable el análisis de pérdida', 'Bajo'],
  ['5', 'Fechas de hito automáticas por cambio de etapa', 'Tiempos por etapa sin captura manual', 'Medio'],
  ['6', 'Tablero de embudo y calidad sobre la capa semántica', 'Una sola definición de conversión para todos', 'Medio'],
]
const TOOLS: [string, string][] = [
  ['Captura con validación', 'Formularios con campos obligatorios y catálogos cerrados para zona, segmento, canal y motivo de pérdida.'],
  ['Deduplicación', 'Clave de contacto normalizada y regla de fusión antes de crear el lead.'],
  ['Integración con ventas', 'Identificador común entre lead, reserva y escritura, con conciliación periódica.'],
  ['Analítica sobre la capa semántica', 'Tablero de embudo, tiempos y calidad alimentado por las mismas vistas que ya existen en este caso.'],
  ['Alertas de calidad', 'Avisos cuando baja la completitud o sube la duplicidad por canal.'],
]
export default function About() {
  return (
    <Page eyebrow="Caso de estudio" title="Sobre el proyecto" subtitle="Caso conceptual para el puesto de Coordinador de Inteligencia de Negocio: cómo se construye una cadena analítica confiable del mercado inmobiliario, los proyectos propios y el CRM, de los datos al tablero.">
      <nav aria-label="Secciones" className="flex flex-wrap gap-2 text-sm">
        {[['caso', 'El caso'], ['arquitectura', 'Arquitectura'], ['modelo', 'Modelo estrella'], ['kpi', 'KPI de punta a punta'], ['calidad', 'Calidad y confianza'], ['tecnologia', 'Tecnología'], ['kiro', 'Kiro e IA'], ['crm', 'Liderazgo del CRM'], ['brief', 'Executive brief']].map(([id, l]) => (
          <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }) }} className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-brand-700 hover:text-white">{l}</a>
        ))}
      </nav>
      <Section id="caso" title="El caso">
        <p>El puesto pide administrar, investigar, monitorear y analizar el mercado inmobiliario (comercio, oficinas y vivienda), definir tipologías y estrategia de pricing y liderar la mejora de un CRM interno. Este proyecto demuestra cada función con evidencia ejecutable y datos <strong>100 % sintéticos</strong>.</p>
        <p>Es un proyecto independiente y no oficial, y un <strong>caso conceptual</strong>: no afirma que la empresa tenga una unidad inmobiliaria ni describe cómo está organizada. No usa datos, proyectos, precios, clientes, competidores, sistemas ni desempeño reales. Los nombres de proyectos, competidores y fuentes son ficticios y las zonas son geografía genérica. El contexto de negocio (cementos, concreto y soluciones de construcción) se usó solo para entender a la empresa; no se modelan ventas de cemento ni de materiales.</p>
        <p>Precio de lista no es precio de cierre. El ingreso proyectado es un escenario simulado con supuestos visibles, no ingreso real; no hay costos ni márgenes, así que no se calcula rentabilidad. Índice de demanda, elasticidad y proyecciones son simulados.</p>
        <div className="grid gap-3 sm:grid-cols-2" data-testid="role-map">
          <Box title="Funciones del puesto → evidencia">
            <ul className="list-disc space-y-1 pl-4">
              <li>Reportes y tableros para Junta Directiva: página «Resumen Ejecutivo» (imprimible).</li>
              <li>Tipologías y pricing: página «Proyectos y pricing», con escenarios simulados.</li>
              <li>CRM: página «CRM y comercialización» y la sección de liderazgo de esta página.</li>
            </ul>
          </Box>
          <Box title="Requisitos → evidencia">
            <ul className="list-disc space-y-1 pl-4">
              <li>BI y analítica: modelo dimensional, SQL, calidad y KPIs documentados.</li>
              <li>Excel avanzado y manejo de datos: cada gráfico descarga un CSV listo para Excel.</li>
              <li>Ventas inmobiliarias y análisis de proyectos: absorción, descuento, meses de inventario.</li>
              <li>Inglés avanzado: sección «Executive brief».</li>
            </ul>
          </Box>
        </div>
      </Section>
      <Section id="arquitectura" title="Arquitectura: diagrama de flujo">
        <p>Así viaja un dato desde el generador sintético hasta el navegador. Los rombos son puntos de control: si una regla bloqueante falla, si un contrato es inválido o si la auditoría detecta una fuga, <strong>no se publica nada</strong> y lo ya publicado queda intacto.</p>
        <ArchitectureFlow />
        <p>Un comando reconstruye todo (<code>python -m pipeline.build --synth</code>). Cada capa lee solo de la anterior, y el tablero nunca consulta la base: consume JSON estático.</p>
        <details className="rounded-xl bg-slate-50 p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-brand-800">Ver las capas como lista</summary>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" data-testid="layers">
            {LAYERS.map(([n, d], i) => <li key={n}><Box title={`${i + 1}. ${n}`}>{d}</Box></li>)}
          </ol>
        </details>
      </Section>
      <Section id="modelo" title="Modelo estrella y linaje (interactivo)">
        <p>Siete hechos comparten dimensiones conformadas (<code>dim_date</code>, <code>dim_zone</code>, <code>dim_project</code>, <code>dim_typology</code>, <code>dim_competitor</code>, <code>dim_channel</code>, <code>dim_source</code>). Está prohibido unir hechos con hechos: cada hecho se agrega a un grano común antes de combinarse. El modelo se genera desde el SQL y la base real (<code>model.json</code>), y una prueba verifica que está al día.</p>
        <ModelExplorer />
        <details className="rounded-xl bg-slate-50 p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-brand-800">Ver los hechos como tabla</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[32rem] border-collapse text-left" data-testid="facts-table">
              <thead><tr className="border-b border-slate-200"><th className="py-1 pr-2">Hecho</th><th className="px-2">Grano</th><th className="px-2">Tiempo</th><th className="px-2">Dimensiones</th></tr></thead>
              <tbody>{FACTS.map(([a, b, c, d]) => <tr key={a} className="border-b border-slate-100"><td className="py-1 pr-2 font-mono">{a}</td><td className="px-2">{b}</td><td className="px-2 font-mono">{c}</td><td className="px-2">{d}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
        <p>El CRM y el registro de ventas no comparten llave a propósito (privacidad): sus volúmenes se reportan por separado y su diferencia se documenta como regla informativa.</p>
      </Section>
      <Section id="kpi" title="Un KPI de punta a punta: precio de lista por m² del mercado"><EndToEnd /></Section>
      <Section id="calidad" title="Calidad y confianza">
        <QualityFlow />
        <p>Cada regla devuelve PASS o FAIL con el conteo de registros afectados y su umbral. Los registros inválidos se marcan (<code>is_valid</code>, <code>dq_issue</code>) y se excluyen de los marts, pero no se borran. Un oráculo independiente en Python recalcula la validez de cada fila y debe coincidir con el SQL. Antes de publicar se ataca el propio JSON: se intenta reconstruir celdas suprimidas por diferencia entre archivos (eliminación de Gauss-Jordan), con pruebas que incluyen «canarios» para demostrar que el ataque se detectaría.</p>
        <Quality />
      </Section>
      <Section id="tecnologia" title="Tecnología">
        <ul className="grid gap-2 sm:grid-cols-2">
          {[['Python 3.12 + DuckDB + SQL', 'Síntesis, ingesta, calidad, modelo dimensional y KPIs. SQL concentra la lógica de negocio.'], ['pytest', 'Valores esperados calculados de forma independiente desde los CSV, y pruebas de contrato, privacidad y auditoría.'],
            ['React + TypeScript + Vite', 'Presentación sobre JSON estático, con estados de carga, vacío y error con reintento.'], ['Tailwind CSS + Recharts + Lucide', 'Estilos, gráficos e iconos, sin recursos de terceros en tiempo de ejecución.'],
            ['Playwright (E2E)', 'Pruebas con el Chrome del sistema: páginas, anchos de pantalla, KPIs contra los JSON, errores y CSP.'], ['Vercel (estático)', 'Sin backend ni base desplegada. Cabeceras de seguridad y CSP restrictiva.']].map(([a, b]) => <li key={a}><Box title={a}>{b}</Box></li>)}
        </ul>
      </Section>
      <Section id="kiro" title="Kiro e IA: de la idea al prompt">
        <KiroFlow />
        <details className="rounded-xl bg-slate-50 p-3 text-xs"><summary className="cursor-pointer font-semibold text-brand-800">Ver los pasos explicados</summary>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
            <li><strong>La idea y las reglas inamovibles.</strong> Un prompt inicial fija el propósito, las reglas (datos sintéticos, sin ingreso real, salidas simuladas etiquetadas), el stack y las lecciones aprendidas de un proyecto anterior.</li>
            <li><strong>Steering persistente.</strong> Cuatro documentos (producto, tecnología, estructura y estándares analíticos) que el asistente lee siempre.</li>
            <li><strong>Requisitos en formato EARS.</strong> Cada requisito es verificable. Ejemplo: «Cuando el sistema ingiere un CSV, debe tolerar BOM UTF-8 y validar encabezados, conteos y checksums».</li>
            <li><strong>Diseño y tareas.</strong> Esquemas, grano de cada hecho, reglas de calidad, contratos JSON y algoritmo de auditoría, antes de escribir código.</li>
            <li><strong>Implementación por pasos con pruebas.</strong> Generador, modelo, KPIs, exportación y frontend, cada paso con su suite en verde y un reporte de lo creado.</li>
            <li><strong>Revisión humana.</strong> Todo SQL y código generado por IA se revisa y valida. Toda cifra proviene de una consulta ejecutada, no de texto redactado.</li>
          </ol>
        </details>
        <p>El asistente tomó decisiones de definición cuando se le delegaron (absorción, días en mercado, escenarios de precio, duplicados del CRM) y las dejó documentadas en <code>docs/assumptions_limitations.md</code>.</p>
      </Section>
      <Section id="crm" title="Cómo lideraría la implementación y mejora del CRM">
        <Illustrative />
        <p className="font-semibold text-slate-900">Diagnóstico (con las métricas de calidad de este caso sintético)</p>
        <CrmDiagnosis />
        <p className="font-semibold text-slate-900">Backlog priorizado</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-xs" data-testid="crm-backlog">
            <thead><tr className="border-b border-slate-200"><th className="py-1 pr-2">Prioridad</th><th className="px-2">Mejora</th><th className="px-2">Para qué</th><th className="px-2">Esfuerzo relativo</th></tr></thead>
            <tbody>{BACKLOG.map(([a, b, c, d]) => <tr key={a} className="border-b border-slate-100"><td className="py-1 pr-2 font-semibold">{a}</td><td className="px-2">{b}</td><td className="px-2">{c}</td><td className="px-2">{d}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="font-semibold text-slate-900">Propuesta de herramientas (capacidades, sin marcas)</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="crm-tools">{TOOLS.map(([a, b]) => <Box key={a} title={a}>{b}</Box>)}</div>
        <p className="font-semibold text-slate-900">Gobierno de datos de mercado</p>
        <GovernanceFlow />
        <p>El esfuerzo relativo es una estimación cualitativa de trabajo; no hay cifras de costo ni de plazo en este caso.</p>
        <Illustrative />
      </Section>
      <Section id="brief" title="Executive brief (English)"><Brief /></Section>
    </Page>
  )
}
