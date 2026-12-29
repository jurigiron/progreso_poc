import { ArrowRight, Database, GitBranch, MousePointerClick, Network } from 'lucide-react'
import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useDocs } from '../hooks/useDocs'
import { fmt } from '../lib/format'
import model from '../lib/model.json'

// Los nodos, relaciones y vistas vienen de model.json, generado por el pipeline desde el SQL y la base real.
interface Mart { id: string; kind: 'dimension' | 'fact'; domain: string; grain: string; pk: string[]; time_column: string | null; source_csv: string | null; source_table: string | null; columns: string[] }
interface Edge { from: string; to: string; column: string; kind: 'dimension' | 'reference'; optional: boolean; cardinality: string }
interface View { id: string; domain: string; marts: string[]; uses_dq: boolean; json: string | null; kpis: string[]; grain: string }
const MARTS = model.marts as Mart[]
const EDGES = model.edges as Edge[]
const VIEWS = model.views as View[]
const SOURCES = model.sources as { id: string; table: string; pk: string[]; columns: string[]; optional: string[] }[]

const DOMAIN_COLOR: Record<string, string> = { Inventario: 'var(--color-chart-1)', Ventas: 'var(--color-chart-2)', Pricing: 'var(--color-chart-3)', Mercado: 'var(--color-chart-4)', CRM: 'var(--color-chart-5)', Conformada: 'var(--color-navy-950)' }
const DOMAINS = ['Todos', 'Inventario', 'Ventas', 'Pricing', 'Mercado', 'CRM'] as const
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'

// Posiciones de la constelación (solo presentación)
const POS: Record<string, { x: number; y: number }> = {
  dim_date: { x: 500, y: 48 },
  fct_price_list: { x: 110, y: 170 }, fct_unit_status_snapshot: { x: 320, y: 170 }, fct_sales: { x: 560, y: 170 }, fct_market_listing: { x: 830, y: 170 },
  dim_typology: { x: 110, y: 300 }, dim_unit: { x: 440, y: 300 }, dim_competitor: { x: 660, y: 300 }, dim_source: { x: 890, y: 300 },
  dim_project: { x: 110, y: 410 }, dim_zone: { x: 500, y: 410 },
  dim_channel: { x: 110, y: 540 }, fct_lead: { x: 330, y: 540 }, fct_demand_signal: { x: 700, y: 540 }, fct_crm_stage_event: { x: 330, y: 650 },
}
const NW = 176
const NH = 62

function clip(a: { x: number; y: number }, b: { x: number; y: number }, gap = 3) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.min((NW / 2 + gap) / Math.abs(dx || 1e-9), (NH / 2 + gap) / Math.abs(dy || 1e-9))
  return { x: a.x + dx * t, y: a.y + dy * t }
}

const onKey = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } }

function useCounts() {
  const st = useDocs(['dq_results.json'])
  return useMemo(() => {
    if (st.status !== 'ready') return null
    const rows = st.docs[0].rows
    const get = (id: string) => rows.find((r) => r.rule_id === id)?.total_rows as number | undefined
    return (table: string) => ({ csv: get(`DQ-PK-${table}`), valid: get(`DQ-PKV-${table}`) })
  }, [st])
}

// ------------------------------------------------------------------ modelo estrella
function Star() {
  const [sel, setSel] = useState<string | null>(null)
  const [hov, setHov] = useState<string | null>(null)
  const [dom, setDom] = useState<(typeof DOMAINS)[number]>('Todos')
  const counts = useCounts()
  const panel = useRef<HTMLElement>(null)
  const active = hov ?? sel
  const rel = (id: string) => EDGES.filter((e) => e.from === id || e.to === id)
  const near = useMemo(() => {
    if (!active) return null
    const s = new Set([active])
    for (const e of EDGES) { if (e.from === active) s.add(e.to); if (e.to === active) s.add(e.from) }
    return s
  }, [active])
  const inDom = (m: Mart) => dom === 'Todos' || m.domain === dom || (m.kind === 'dimension' && EDGES.some((e) => e.to === m.id && MARTS.find((x) => x.id === e.from)?.domain === dom))
  const dimmed = (m: Mart) => (near ? !near.has(m.id) : !inDom(m))
  const m = MARTS.find((x) => x.id === sel) ?? null
  const cnt = m?.source_table && counts ? counts(m.source_table) : null
  const used = m ? VIEWS.filter((v) => v.marts.includes(m.id)) : []

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 2xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Resaltar por dominio">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Dominio</span>
          {DOMAINS.map((d) => (
            <button key={d} type="button" aria-pressed={dom === d} onClick={() => setDom(d)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${dom === d ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-100'}`}>
              {d !== 'Todos' && <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: DOMAIN_COLOR[d] }} aria-hidden />}{d}
            </button>
          ))}
          {(sel || dom !== 'Todos') && <button type="button" onClick={() => { setSel(null); setDom('Todos') }} className="text-xs font-medium text-brand-800 underline">Limpiar</button>}
        </div>
        <div className="overflow-x-auto rounded-2xl bg-slate-950 p-2 ring-1 ring-slate-800">
          <svg viewBox="0 0 1000 700" className="min-w-[640px] w-full" role="group" aria-label="Modelo estrella: constelación de hechos con dimensiones conformadas" data-testid="star-svg" onClick={() => setSel(null)}>
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--color-slate-400)" /></marker>
              <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="var(--color-navy-900)" /></pattern>
            </defs>
            <rect width="1000" height="700" fill="url(#dots)" />
            {EDGES.map((e, i) => {
              const a = POS[e.from]
              const b = POS[e.to]
              const p1 = clip(a, b)
              const p2 = clip(b, a)
              const on = !!active && (e.from === active || e.to === active)
              const fromM = MARTS.find((x) => x.id === e.from)!
              const op = active ? (on ? 1 : 0.07) : dom === 'Todos' ? 0.5 : (fromM.domain === dom ? 0.9 : 0.07)
              const col = on || (!active && dom !== 'Todos' && fromM.domain === dom) ? (DOMAIN_COLOR[fromM.domain] ?? 'var(--color-slate-400)') : 'var(--color-slate-600)'
              return (
                <g key={i} opacity={op} data-edge={`${e.from}>${e.to}`} data-on={on ? 'true' : 'false'}>
                  <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={on ? col : 'var(--color-slate-600)'} strokeWidth={on ? 2.5 : 1.5} strokeDasharray={e.kind === 'reference' ? '6 5' : undefined} markerEnd={e.kind === 'reference' ? 'url(#arr)' : undefined} />
                  {on && (
                    <g>
                      <rect x={(p1.x + p2.x) / 2 - 62} y={(p1.y + p2.y) / 2 - 11} width="124" height="22" rx="11" fill="var(--color-navy-950)" stroke={col} />
                      <text x={(p1.x + p2.x) / 2} y={(p1.y + p2.y) / 2 + 4} textAnchor="middle" fontSize="11" fill="var(--color-slate-200)" fontFamily={MONO}>{e.column}{e.optional ? ' (opc.)' : ''}</text>
                    </g>
                  )}
                </g>
              )
            })}
            {MARTS.map((n) => {
              const p = POS[n.id]
              const c = DOMAIN_COLOR[n.domain]
              const dim = dimmed(n)
              const dimension = n.kind === 'dimension'
              const label = `${n.id}: ${dimension ? 'dimensión conformada' : `hecho de ${n.domain}`}. ${n.grain}`
              const go = () => { setSel((s) => (s === n.id ? null : n.id)); setTimeout(() => panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50) }
              return (
                <g key={n.id} data-node={n.id} data-dim={dim ? 'true' : 'false'} data-sel={sel === n.id ? 'true' : 'false'} tabIndex={0} role="button" aria-pressed={sel === n.id} aria-label={label}
                  opacity={dim ? 0.22 : 1} className="cursor-pointer outline-none transition-opacity focus-visible:[&>rect]:stroke-sky-300"
                  onClick={(e) => { e.stopPropagation(); go() }} onKeyDown={onKey(go)} onMouseEnter={() => setHov(n.id)} onMouseLeave={() => setHov(null)} onFocus={() => setHov(n.id)} onBlur={() => setHov(null)}>
                  <rect x={p.x - NW / 2} y={p.y - NH / 2} width={NW} height={NH} rx="14" fill={dimension ? 'var(--color-navy-900)' : 'white'} stroke={sel === n.id ? 'var(--color-brand-300)' : dimension ? 'var(--color-slate-600)' : c} strokeWidth={sel === n.id ? 3.5 : 2} />
                  {!dimension && <rect x={p.x - NW / 2} y={p.y - NH / 2} width="8" height={NH} rx="4" fill={c} />}
                  <text x={p.x - NW / 2 + 22} y={p.y - 6} fontSize="12" fontWeight="700" fontFamily={MONO} fill={dimension ? 'var(--color-slate-50)' : 'var(--color-navy-950)'}>{n.id}</text>
                  <text x={p.x - NW / 2 + 22} y={p.y + 14} fontSize="11" fill={dimension ? 'var(--color-slate-400)' : 'var(--color-slate-600)'}>{dimension ? 'Dimensión conformada' : `Hecho · ${n.domain}`}</text>
                </g>
              )
            })}
          </svg>
        </div>
        <p className="mt-2 min-h-5 text-xs text-slate-700" aria-live="polite" data-testid="star-caption">
          {active ? <><span className="font-mono font-semibold">{active}</span> · {MARTS.find((x) => x.id === active)?.grain}</> : 'Pasa el cursor o selecciona un nodo para ver su grano.'}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-6 bg-slate-500" aria-hidden /> Llave a dimensión conformada (N:1)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-6 border-t-2 border-dashed border-slate-500" aria-hidden /> Referencia de llave: no se unen hechos con hechos</span>
          <span className="inline-flex items-center gap-1.5"><MousePointerClick className="h-3.5 w-3.5" aria-hidden /> Pasa el cursor, haz clic o usa Tab y Enter</span>
        </p>
      </div>

      <aside ref={panel} className="card p-5" aria-live="polite" data-testid="star-panel">
        {!m ? (
          <div className="space-y-2 text-sm text-slate-600">
            <p className="font-semibold text-slate-900">Selecciona un nodo</p>
            <p>Verás su grano, su llave, de qué CSV viene, cuántos registros pasan a la capa de análisis, con qué se relaciona y qué vistas y KPIs lo usan.</p>
            <p className="text-xs text-slate-500">Las relaciones se derivan del esquema real de la base, no de un dibujo manual.</p>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <div>
              <p className="font-mono text-base font-bold text-slate-900">{m.id}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <span className="chip bg-slate-100 text-slate-700">{m.kind === 'dimension' ? 'Dimensión conformada' : 'Tabla de hechos'}</span>
                {m.kind === 'fact' && <span className="chip text-white" style={{ background: DOMAIN_COLOR[m.domain] }}>{m.domain}</span>}
              </div>
            </div>
            <dl className="space-y-2 text-xs">
              <div><dt className="font-semibold text-slate-500">Grano</dt><dd className="text-slate-800" data-testid="star-grain">{m.grain}</dd></div>
              <div><dt className="font-semibold text-slate-500">Llave</dt><dd className="font-mono text-slate-800">{m.pk.join(' + ')}</dd></div>
              {m.time_column && <div><dt className="font-semibold text-slate-500">Dimensión de tiempo</dt><dd className="font-mono text-slate-800">{m.time_column} → dim_date</dd></div>}
              {m.source_csv && <div><dt className="font-semibold text-slate-500">Origen</dt><dd className="font-mono text-slate-800">{m.source_csv}</dd></div>}
            </dl>
            {cnt && cnt.csv !== undefined && cnt.valid !== undefined && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs" data-testid="star-counts">
                <p className="font-semibold text-slate-700">Del CSV al mart</p>
                <p className="mt-1 text-slate-800">{fmt(cnt.csv, 'count')} filas en el CSV → <strong>{fmt(cnt.valid, 'count')}</strong> válidas en el mart</p>
                <p className="text-slate-500">{fmt(cnt.csv - cnt.valid, 'count')} marcadas inválidas y excluidas (no se borran en silencio).</p>
              </div>
            )}
            <div>
              <p className="text-xs font-semibold text-slate-500">Relaciones</p>
              <ul className="mt-1 space-y-1" data-testid="star-relations">
                {rel(m.id).map((e, i) => {
                  const other = e.from === m.id ? e.to : e.from
                  return (
                    <li key={i}>
                      <button type="button" onClick={() => setSel(other)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-slate-100">
                        <ArrowRight className={`h-3 w-3 flex-none ${e.from === m.id ? '' : 'rotate-180'}`} aria-hidden />
                        <span className="font-mono">{other}</span>
                        <span className="ml-auto font-mono text-slate-500">{e.column}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
            {used.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500">Vistas semánticas que lo usan</p>
                <ul className="mt-1 flex flex-wrap gap-1.5" data-testid="star-views">
                  {used.map((v) => <li key={v.id} className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-[11px] text-brand-800" title={`${v.kpis.length} KPI`}>{v.id}</li>)}
                </ul>
              </div>
            )}
            <details className="text-xs">
              <summary className="cursor-pointer font-semibold text-brand-800">Columnas ({m.columns.length})</summary>
              <p className="mt-1.5 flex flex-wrap gap-1">{m.columns.map((c) => <code key={c} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px]">{c}</code>)}</p>
            </details>
          </div>
        )}
      </aside>
    </div>
  )
}

// ------------------------------------------------------------------ linaje
type LNode = { id: string; col: 0 | 1 | 2 | 3; label: string; sub?: string; color: string; x: number; y: number }
const COLX = [10, 330, 650, 970]
const LW = 290
const LH = 30

function Lineage() {
  const [hov, setHov] = useState<string | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const active = hov ?? sel
  const { nodes, links } = useMemo(() => {
    const dq = 'dq_*'
    const cols: { id: string; label: string; sub?: string; color: string }[][] = [
      SOURCES.map((s) => ({ id: s.id, label: s.id, color: 'var(--color-slate-600)' })),
      [...MARTS.filter((x) => x.kind === 'dimension'), ...MARTS.filter((x) => x.kind === 'fact')].map((x) => ({ id: x.id, label: x.id, color: DOMAIN_COLOR[x.domain] })).concat([{ id: dq, label: 'dq_* (calidad)', color: 'var(--color-notice)' }]),
      VIEWS.map((v) => ({ id: v.id, label: v.id.replace(/^sem_/, 'sem_'), sub: v.json ? undefined : 'no se exporta', color: 'var(--color-slate-700)' })),
      VIEWS.filter((v) => v.json).map((v) => ({ id: v.json!, label: v.json!, color: 'var(--color-brand-700)' })),
    ]
    const nodes: LNode[] = cols.flatMap((c, ci) => c.map((n, i) => ({ ...n, col: ci as 0 | 1 | 2 | 3, x: COLX[ci], y: 56 + i * 36 })))
    const links: [string, string][] = []
    for (const m of MARTS) if (m.source_csv) links.push([m.source_csv, m.id])
    for (const v of VIEWS) {
      for (const m of v.marts) links.push([m, v.id])
      if (v.uses_dq) links.push([dq, v.id])
      if (v.json) links.push([v.id, v.json])
    }
    return { nodes, links }
  }, [])
  const hi = useMemo(() => {
    if (!active) return null
    const s = new Set([active])
    const walk = (dir: 0 | 1) => {
      const q = [active]
      while (q.length) {
        const x = q.pop()!
        for (const l of links) { const [from, to] = dir ? [l[0], l[1]] : [l[1], l[0]]; if (from === x && !s.has(to)) { s.add(to); q.push(to) } }
      }
    }
    walk(0); walk(1)
    return s
  }, [active, links])
  const by = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const height = 56 + Math.max(...[0, 1, 2, 3].map((c) => nodes.filter((n) => n.col === c).length)) * 36 + 10
  const view = VIEWS.find((v) => v.id === active)
  const heads = ['Origen: CSV sintético', 'Marts (modelo)', 'Capa semántica', 'JSON publicado']
  return (
    <div>
      <p className="mb-3 text-xs text-slate-600">Pasa el cursor sobre cualquier nodo para ver todo su recorrido, aguas arriba y aguas abajo. Haz clic para fijarlo.</p>
      <div className="overflow-x-auto rounded-2xl bg-slate-950 p-2 ring-1 ring-slate-800">
        <svg viewBox={`0 0 1300 ${height}`} className="min-w-[1100px] w-full" role="group" aria-label="Linaje de datos: del CSV al JSON publicado" data-testid="lineage-svg" onClick={() => setSel(null)}>
          {heads.map((h, i) => <text key={h} x={COLX[i]} y={26} fontSize="12" fontWeight="700" fill="var(--color-slate-400)" letterSpacing="1.5">{h.toUpperCase()}</text>)}
          {links.map(([a, b], i) => {
            const A = by[a]
            const B = by[b]
            if (!A || !B) return null
            const x1 = A.x + LW, y1 = A.y + LH / 2, x2 = B.x, y2 = B.y + LH / 2
            const on = !!hi && hi.has(a) && hi.has(b)
            return <path key={i} d={`M${x1} ${y1} C${x1 + 45} ${y1} ${x2 - 45} ${y2} ${x2} ${y2}`} fill="none" stroke={on ? 'var(--color-slate-50)' : 'var(--color-slate-600)'} strokeWidth={on ? 2 : 1} opacity={hi ? (on ? 0.95 : 0.06) : 0.35} data-link-on={on ? 'true' : 'false'} />
          })}
          {nodes.map((n) => {
            const lit = !hi || hi.has(n.id)
            const go = () => setSel((s) => (s === n.id ? null : n.id))
            return (
              <g key={n.id} data-lnode={n.id} data-hi={hi ? (hi.has(n.id) ? 'true' : 'false') : 'none'} tabIndex={0} role="button" aria-pressed={sel === n.id} aria-label={`${n.label}${n.sub ? `, ${n.sub}` : ''}`}
                opacity={lit ? 1 : 0.15} className="cursor-pointer outline-none transition-opacity" onClick={(e) => { e.stopPropagation(); go() }} onKeyDown={onKey(go)}
                onMouseEnter={() => setHov(n.id)} onMouseLeave={() => setHov(null)} onFocus={() => setHov(n.id)} onBlur={() => setHov(null)}>
                <rect x={n.x} y={n.y} width={LW} height={LH} rx="9" fill="var(--color-navy-950)" stroke={sel === n.id ? 'var(--color-brand-300)' : n.color} strokeWidth={sel === n.id ? 3 : 1.75} />
                <rect x={n.x} y={n.y} width="6" height={LH} rx="3" fill={n.color} />
                <text x={n.x + 15} y={n.y + 19} fontSize="11.5" fontFamily={MONO} fill="var(--color-slate-200)">{(() => { const max = n.sub ? 30 : 40; return n.label.length > max ? `${n.label.slice(0, max - 1)}…` : n.label })()}</text>
                {n.sub && <text x={n.x + LW - 8} y={n.y + 19} fontSize="9" textAnchor="end" fill="var(--color-chart-3)">{n.sub}</text>}
              </g>
            )
          })}
        </svg>
      </div>
      <div className="mt-3 min-h-14 rounded-xl bg-slate-50 p-3 text-xs text-slate-700" aria-live="polite" data-testid="lineage-info">
        {view ? (
          <p><span className="font-mono font-semibold">{view.id}</span> · {view.grain} {view.kpis.length > 0 && <>· KPIs: {view.kpis.map((k) => <code key={k} className="mr-1 rounded bg-white px-1">{k}</code>)}</>}</p>
        ) : active ? <p>Recorrido completo de <span className="font-mono font-semibold">{active}</span> resaltado.</p> : <p>Sin selección.</p>}
      </div>
    </div>
  )
}

export default function ModelExplorer() {
  const [tab, setTab] = useState<'star' | 'lineage'>('star')
  return (
    <div className="space-y-4" data-testid="model-explorer">
      <div role="tablist" aria-label="Explorador del modelo" className="inline-flex rounded-xl bg-slate-100 p-1">
        {([['star', 'Modelo estrella', Network], ['lineage', 'Linaje de datos', GitBranch]] as const).map(([id, label, Icon]) => (
          <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-semibold transition ${tab === id ? 'bg-white text-slate-900 shadow' : 'text-slate-600 hover:text-slate-900'}`}>
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
      {tab === 'star' ? <Star /> : <Lineage />}
      <p className="flex items-center gap-2 text-xs text-slate-500"><Database className="h-3.5 w-3.5" aria-hidden /> {SOURCES.length} CSV · {MARTS.length} tablas del modelo · {VIEWS.length} vistas semánticas · {VIEWS.filter((v) => v.json).length} JSON. Generado desde el código y la base reales.</p>
    </div>
  )
}
