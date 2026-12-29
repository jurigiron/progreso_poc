import { BadgeCheck, Boxes, Braces, ClipboardCheck, FileCheck2, FileCode2, FileSpreadsheet, FileText, FlaskConical, Globe, Layers3, LayoutDashboard, ListChecks, PackageCheck, RefreshCcw, Rocket, ScanSearch, ScrollText, ShieldCheck, Sparkles, Table2, Workflow } from 'lucide-react'
import FlowChart, { type FEdge, type FNode } from '../components/FlowChart'
const GREEN = 'var(--color-brand-700)'
const BLUE = 'var(--color-chart-2)'
const TEAL = 'var(--color-chart-5)'
const SLATE = 'var(--color-slate-700)'
const VIOLET = 'var(--color-chart-4)'
const AMBER = 'var(--color-chart-3)'
// ---------------------------------------------------------------- arquitectura
const A = (id: string, col: number, row: number): { id: string; x: number; y: number } => ({ id, x: 16 + col * 190, y: [100, 300, 480][row] })
const arch: FNode[] = [
  { ...A('gen', 0, 0), title: 'Generador sintético', sub: 'Python, semilla fija, anomalías controladas', icon: FlaskConical, color: SLATE, detail: 'pipeline/synth: produce los 14 CSV de forma determinista. Misma semilla, mismos bytes. Nada proviene de una empresa real.' },
  { ...A('raw', 1, 0), title: 'CSV raw (14)', sub: 'UTF-8 con BOM, solo lectura', icon: FileSpreadsheet, color: SLATE, kind: 'store', detail: 'zones, projects, typologies, price_list, units, unit_status_snapshots, sales, competitors, market_sources, market_listings, demand_signals, channels, leads y crm_stage_events. Se validan encabezados, conteos y checksums al ingerir.' },
  { ...A('stg', 2, 0), title: 'Staging', sub: 'todo texto, luego tipado estricto', icon: Layers3, color: TEAL, detail: 'Una tabla stg_* por CSV. Un valor que no convierte al tipo queda nulo y se reporta; la fila se conserva con is_valid y dq_issue.' },
  { ...A('dq', 3, 0), title: 'Calidad de datos', sub: 'PASS/FAIL, is_valid, cascada', icon: ShieldCheck, color: AMBER, detail: 'Reglas de tipado, obligatorios, llaves, categorías, FK, fechas, rangos, consistencia y cascada. Un oráculo independiente en Python recalcula la validez de cada fila.' },
  { ...A('d1', 4, 0), title: '¿Regla BLOCKING en FAIL?', kind: 'decision', detail: 'Reglas estructurales (encabezados, conteos, llaves únicas, integridad en marts, cobertura de 36 meses). Un FAIL detiene el build.' },
  { ...A('mart', 5, 0), title: 'Marts', sub: 'dim_* y fct_*, solo registros válidos', icon: Boxes, color: GREEN, detail: 'Constelación de 7 hechos con dimensiones conformadas. Grano explícito por hecho. Prohibido unir hechos con hechos.' },
  { id: 'stop1', x: 16 + 4 * 190, y: 218, title: 'Se detiene (código 8)', kind: 'stop', detail: 'No se publica nada y lo ya publicado queda intacto.' },
  { ...A('sem', 5, 1), title: 'Capa semántica', sub: 'sem_*: KPIs con numerador y denominador', icon: Table2, color: GREEN, detail: 'Vistas por dominio (market, projects, crm, metadata). Tasas nulas si el denominador es 0, precio por m² como Σ/Σ y snapshots que no se suman entre meses.' },
  { ...A('exp', 4, 1), title: 'Exportación temporal', sub: 'JSON agregado; celdas < 10 suprimidas', icon: Braces, color: BLUE, detail: 'Agregados sin identificadores ni atributos por registro. Se escribe en una carpeta temporal, nunca directo en data/exports.' },
  { ...A('val', 3, 1), title: 'Validación de contratos', sub: 'tipos, tasas y privacidad', icon: FileCheck2, color: BLUE, detail: 'Cada tasa se recalcula desde numerador y denominador; ninguna celda publicada tiene menos de 10 registros; sin identificadores.' },
  { ...A('aud', 2, 1), title: 'Auditoría entre archivos', sub: 'Gauss-Jordan e identidades', icon: ScanSearch, color: BLUE, detail: 'Resuelve un sistema de ecuaciones con las celdas suprimidas y las identidades entre archivos. Si alguna celda se puede recuperar, el build falla.' },
  { ...A('d2', 1, 1), title: '¿Contrato inválido o fuga?', kind: 'decision', detail: 'Cualquier error de contrato o fuga detectada impide publicar (código 6 o 9).' },
  { id: 'stop2', x: 6, y: 322, w: 150, title: 'No se publica (6 o 9)', kind: 'stop', detail: 'Lo ya publicado en data/exports no cambia.' },
  { ...A('pub', 1, 2), title: 'Publicación atómica', sub: 'intercambio de carpeta con reversión', icon: PackageCheck, color: TEAL, detail: 'Se reemplaza data/exports de una sola vez; si falla a mitad, se restaura lo anterior.' },
  { ...A('web', 2, 2), title: 'Frontend React', sub: 'suma componentes y recalcula tasas', icon: LayoutDashboard, color: TEAL, detail: 'Solo lee JSON estático. Nunca promedia porcentajes ni precios por m². Las celdas suprimidas se muestran como «Suprimido».' },
  { ...A('host', 3, 2), title: 'Hosting estático', sub: 'Vercel, CSP, sin backend', icon: Globe, color: TEAL, detail: 'Sin servidor de aplicación ni base desplegada. Cabeceras de seguridad y rewrites SPA en vercel.json.' },
  { ...A('user', 4, 2), title: 'Usuario en el navegador', kind: 'terminal', detail: 'Explora las 5 páginas con filtros, estados de carga, vacío y error, y el aviso permanente de datos sintéticos.' },
]
const archEdges: FEdge[] = [
  { from: 'gen', to: 'raw' }, { from: 'raw', to: 'stg' }, { from: 'stg', to: 'dq' }, { from: 'dq', to: 'd1' },
  { from: 'd1', to: 'mart', label: 'No', kind: 'ok' }, { from: 'd1', to: 'stop1', fromSide: 'b', toSide: 't', label: 'Sí', kind: 'stop' },
  { from: 'mart', to: 'sem', fromSide: 'b', toSide: 't' },
  { from: 'sem', to: 'exp' }, { from: 'exp', to: 'val' }, { from: 'val', to: 'aud' }, { from: 'aud', to: 'd2' },
  { from: 'd2', to: 'stop2', fromSide: 'l', toSide: 'r', label: 'Sí', kind: 'stop' },
  { from: 'd2', to: 'pub', fromSide: 'b', toSide: 't', label: 'No', kind: 'ok' },
  { from: 'pub', to: 'web' }, { from: 'web', to: 'host' }, { from: 'host', to: 'user' },
]
export function ArchitectureFlow() {
  return (
    <FlowChart id="arquitectura" label="Diagrama de flujo de la arquitectura: del generador sintético al navegador, con dos puntos de control que impiden publicar" width={1150} height={590} minWidth={1000}
      nodes={arch} edges={archEdges}
      lanes={[{ x: 16, y: 78, text: '1 · Construcción del modelo (Python + SQL)' }, { x: 16, y: 278, text: '2 · Exportación y control de privacidad' }, { x: 16, y: 458, text: '3 · Publicación y consumo' }]} />
  )
}
// ---------------------------------------------------------------- KPI de punta a punta: precio por m² del mercado
const K = (col: number) => ({ x: 8 + col * 158, y: 30, w: 130, h: 100 })
const kpi: FNode[] = [
  { id: 'csv', ...K(0), title: 'market_listings.csv', sub: 'precio de lista y m²', icon: FileSpreadsheet, color: SLATE, kind: 'store', detail: 'listing_id, competitor_id, source_id, zone_id, segment, area_m2, list_price_gtq, published_date y withdrawn_date. Precio publicado, no de cierre.' },
  { id: 'stg', ...K(1), title: 'stg_market_listings', sub: 'precio y área tipados', icon: Layers3, color: TEAL, detail: 'Tipado estricto de montos con 2 decimales y áreas. El texto original se conserva en raw.' },
  { id: 'chk', ...K(2), title: '¿Rango, llave y FK válidos?', kind: 'decision', h: 100, detail: 'Precio y área positivos y plausibles, listing_id único, competidor, fuente y zona existentes y válidos. Si no, el registro se marca inválido.' },
  { id: 'fct', ...K(3), title: 'fct_market_listing', sub: '1 fila por listado', icon: Boxes, color: GREEN, detail: 'Grano: 1 fila por listado observado, con mes de publicación y de retiro.' },
  { id: 'sem', ...K(4), title: 'sem_market_supply_monthly', sub: 'Σ precio y Σ m² de activos', icon: Table2, color: GREEN, detail: 'Mes × zona × segmento: listados activos al cierre del mes (snapshot), Σ precio de lista y Σ m². Nunca exporta un precio por m² para promediar.' },
  { id: 'json', ...K(5), title: 'market_supply_monthly.json', sub: 'celdas < 10 suprimidas', icon: Braces, color: BLUE, detail: 'Las celdas pequeñas se agrupan en «Otros» o se suprimen. Se audita contra el archivo por competidor.' },
  { id: 'ui', ...K(6), title: 'Tablero', sub: 'Σ precio / Σ m² del último mes', icon: LayoutDashboard, color: TEAL, detail: 'El frontend suma los componentes visibles según los filtros y divide. Un snapshot nunca se suma entre meses. Con menos de 30 listados marca «Muestra pequeña».' },
  { id: 'bad', x: 311, y: 172, w: 156, title: 'Inválido: se excluye', kind: 'stop', detail: 'is_valid = false, dq_issue y registro en dq_exceptions. No pasa al mart ni a ningún KPI, pero no se borra.' },
]
const kpiEdges: FEdge[] = [
  { from: 'csv', to: 'stg' }, { from: 'stg', to: 'chk' }, { from: 'chk', to: 'fct', label: 'Sí', kind: 'ok' }, { from: 'chk', to: 'bad', fromSide: 'b', toSide: 't', label: 'No', kind: 'stop' },
  { from: 'fct', to: 'sem' }, { from: 'sem', to: 'json' }, { from: 'json', to: 'ui' },
]
export function KpiFlow() {
  return <FlowChart id="kpi" label="Diagrama de flujo del precio por m² del mercado: del CSV al tablero" width={1100} height={240} minWidth={980} nodes={kpi} edges={kpiEdges} />
}
// ---------------------------------------------------------------- calidad: validación de un registro
const Q = (col: number) => ({ x: 8 + col * 160, y: 30, w: 144, h: 104 })
const qual: FNode[] = [
  { id: 'rec', x: 8, y: 58, w: 110, h: 48, title: 'Registro del CSV', kind: 'terminal', detail: 'Cada fila del CSV entra a staging; ninguna se descarta antes de evaluarla.' },
  { id: 'q1', ...Q(1), x: 140, title: '¿Tipo y obligatorios?', kind: 'decision', detail: 'Fechas ISO, enteros y montos convertibles; campos obligatorios no vacíos. Los vacíos válidos (retiro de un listado activo, escritura pendiente, datos opcionales del lead) no cuentan como error.' },
  { id: 'q2', ...Q(2), x: 300, title: '¿Llave única?', kind: 'decision', detail: 'Se conserva la primera ocurrencia de cada llave primaria; las siguientes se marcan.' },
  { id: 'q3', ...Q(3), x: 460, title: '¿Categoría en el perfil?', kind: 'decision', detail: 'Se normalizan espacios y mayúsculas; un valor fuera del perfil (por ejemplo un segmento inexistente) se marca inválido.' },
  { id: 'q4', ...Q(4), x: 620, title: '¿FK, fechas y rangos?', kind: 'decision', detail: 'La llave existe en el padre; no hay fechas futuras ni en orden ilógico; precios y áreas dentro de rango; un lead perdido tiene motivo.' },
  { id: 'q5', ...Q(5), x: 780, title: '¿Su padre es válido?', kind: 'decision', detail: 'Cascada por etapas: un hijo cuyo padre existe pero es inválido también se excluye, para que toda llave del mart se resuelva.' },
  { id: 'ok', x: 944, y: 58, w: 146, h: 48, title: 'Mart: is_valid', kind: 'terminal', detail: 'Solo los registros que pasan todo llegan a dimensiones y hechos y, de ahí, a los KPI.' },
  { id: 'bad', x: 160, y: 208, w: 640, h: 70, kind: 'store', title: 'Se marca is_valid = false con dq_issue y dq_exceptions', sub: 'No se borra en silencio: se conserva en staging y se cuenta en las reglas PASS/FAIL', icon: ClipboardCheck, color: 'var(--color-flow-stop)', detail: 'Cada regla devuelve PASS o FAIL con registros afectados y umbral. Las anomalías son WARNING (no bloquean, umbral 2 %); los fallos estructurales son BLOCKING.' },
]
const qualEdges: FEdge[] = [
  { from: 'rec', to: 'q1' }, { from: 'q1', to: 'q2', label: 'Sí', kind: 'ok' }, { from: 'q2', to: 'q3', label: 'Sí', kind: 'ok' }, { from: 'q3', to: 'q4', label: 'Sí', kind: 'ok' },
  { from: 'q4', to: 'q5', label: 'Sí', kind: 'ok' }, { from: 'q5', to: 'ok', label: 'Sí', kind: 'ok' },
  ...['q1', 'q2', 'q3', 'q4', 'q5'].map((q): FEdge => ({ from: q, to: 'bad', fromSide: 'b', toSide: 't', label: 'No', kind: 'stop', toX: ({ q1: -280, q2: -140, q3: 0, q4: 140, q5: 280 } as Record<string, number>)[q] })),
]
export function QualityFlow() {
  return <FlowChart id="calidad" label="Diagrama de flujo de validación de un registro: cinco controles y un único destino para los inválidos" width={1100} height={300} minWidth={980} nodes={qual} edges={qualEdges} />
}
// ---------------------------------------------------------------- Kiro e IA
const R1 = (col: number) => ({ x: 16 + col * 214, y: 30, w: 190, h: 88 })
const kiro: FNode[] = [
  { id: 'idea', ...R1(0), title: 'Idea y reglas inamovibles', sub: 'propósito, límites y lecciones', icon: Sparkles, color: VIOLET, detail: 'Un prompt fija datos 100 % sintéticos, reglas de privacidad, stack y las lecciones aprendidas de un proyecto anterior.' },
  { id: 'steer', ...R1(1), title: 'Steering persistente', sub: '4 documentos que el asistente lee siempre', icon: ScrollText, color: VIOLET, detail: 'Producto, tecnología, estructura y estándares analíticos.' },
  { id: 'req', ...R1(2), title: 'Requisitos en EARS', sub: 'cada uno con criterio verificable', icon: ListChecks, color: VIOLET, detail: 'Ejemplo: «Cuando el sistema ingiere un CSV, debe tolerar BOM UTF-8 y validar encabezados, conteos y checksums».' },
  { id: 'des', ...R1(3), title: 'Diseño', sub: 'esquemas, grano y algoritmos', icon: FileText, color: VIOLET, detail: 'Granos, reglas de calidad, contratos JSON, supresión y auditoría, antes de escribir código.' },
  { id: 'task', ...R1(4), title: 'Tareas por pasos', sub: 'fases con reporte', icon: Workflow, color: VIOLET, detail: 'Generador y staging, modelo, KPIs, exportación y frontend.' },
  { id: 'impl', x: 16 + 4 * 214, y: 230, w: 190, h: 88, title: 'Implementación del paso', sub: 'SQL, Python y React generados con IA', icon: FileCode2, color: GREEN, detail: 'Todo el SQL y el código generado por IA se revisa y valida. Edición dirigida, sin reescrituras repetidas.' },
  { id: 'test', x: 674, y: 224, w: 168, h: 100, kind: 'decision', title: '¿Pruebas en verde?', detail: 'pytest con esperados calculados de forma independiente, pruebas de privacidad con canarios y E2E con navegador.' },
  { id: 'rep', x: 454, y: 230, w: 190, h: 88, title: 'Reporte del paso', sub: 'archivos, tablas, conteos, límites', icon: ClipboardCheck, color: TEAL, detail: 'Toda cifra reportada proviene de una consulta o una prueba ejecutada, nunca de texto redactado.' },
  { id: 'rev', x: 234, y: 230, w: 190, h: 88, title: 'Revisión de despliegue', sub: 'READY o BLOCKED', icon: Rocket, color: TEAL, detail: 'Funcional, KPIs contra JSON, privacidad entre archivos, responsive y errores. No se despliega sin aprobación.' },
  { id: 'done', x: 16, y: 252, w: 190, h: 46, kind: 'terminal', title: 'Listo para publicar', detail: 'Repositorio privado y hosting estático, con pasos documentados.' },
]
const kiroEdges: FEdge[] = [
  { from: 'idea', to: 'steer' }, { from: 'steer', to: 'req' }, { from: 'req', to: 'des' }, { from: 'des', to: 'task' },
  { from: 'task', to: 'impl', fromSide: 'b', toSide: 't' },
  { from: 'impl', to: 'test', fromSide: 'l', toSide: 'r' },
  { from: 'test', to: 'rep', fromSide: 'l', toSide: 'r', label: 'Sí', kind: 'ok' },
  { from: 'test', to: 'impl', fromSide: 'b', toSide: 'b', label: 'No', kind: 'loop', via: [[674 + 84, 362], [16 + 4 * 214 + 95, 362]] },
  { from: 'rep', to: 'rev', fromSide: 'l', toSide: 'r' }, { from: 'rev', to: 'done', fromSide: 'l', toSide: 'r' },
]
export function KiroFlow() {
  return <FlowChart id="kiro" label="Diagrama de flujo del trabajo con Kiro: de la idea al repositorio listo para publicar" width={1100} height={390} minWidth={980} nodes={kiro} edges={kiroEdges} />
}
// ---------------------------------------------------------------- gobierno de datos de mercado (ilustrativo)
const G = (col: number) => ({ x: 16 + col * 214, y: 70, w: 190, h: 88 })
const gov: FNode[] = [
  { id: 'def', ...G(0), title: 'Definir la fuente', sub: 'cobertura, frecuencia, dueño', icon: ScrollText, color: AMBER, detail: 'Qué se observa, con qué frecuencia y quién responde por la fuente. Se registra en el catálogo de fuentes.' },
  { id: 'imp', ...G(1), title: 'Ingerir y validar', sub: 'reglas de calidad y unicidad', icon: FileCode2, color: AMBER, detail: 'Validación de rangos, duplicados y fechas antes de que el listado llegue a un KPI.' },
  { id: 'val', ...G(2), title: 'Calificar', sub: 'confiabilidad A, B o C', icon: BadgeCheck, color: AMBER, detail: 'La calificación se revisa con la evidencia de frescura y de contraste con otras fuentes.' },
  { id: 'pub', ...G(3), title: 'Publicar', sub: 'versión y aviso del cambio', icon: PackageCheck, color: AMBER, detail: 'Cambios de definición con versión del diccionario y aviso a quienes usan el tablero.' },
  { id: 'rev', ...G(4), title: 'Revisar', sub: 'vencidas, huecos, retiros', icon: RefreshCcw, color: AMBER, detail: 'Fuentes vencidas o sin cobertura se corrigen o se retiran del cálculo.' },
]
const govEdges: FEdge[] = [
  { from: 'def', to: 'imp' }, { from: 'imp', to: 'val' }, { from: 'val', to: 'pub' }, { from: 'pub', to: 'rev' },
  { from: 'rev', to: 'def', fromSide: 't', toSide: 't', kind: 'loop', label: '↻', via: [[16 + 4 * 214 + 95, 30], [16 + 95, 30]] },
]
export function GovernanceFlow() {
  return <FlowChart id="gobierno" label="Ciclo ilustrativo de gobierno de datos de mercado: definir, ingerir, calificar, publicar y revisar" width={1100} height={190} minWidth={980} nodes={gov} edges={govEdges} />
}
