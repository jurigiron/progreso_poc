import type { LucideIcon } from 'lucide-react'
import { useId, useMemo, useState, type KeyboardEvent } from 'react'

export type Side = 'l' | 'r' | 't' | 'b'
export interface FNode {
  id: string
  x: number
  y: number
  w?: number
  h?: number
  kind?: 'step' | 'decision' | 'terminal' | 'store' | 'stop'
  title: string
  sub?: string
  icon?: LucideIcon
  color?: string
  detail?: string
}
export interface FEdge {
  from: string
  to: string
  fromSide?: Side
  toSide?: Side
  label?: string
  kind?: 'main' | 'stop' | 'loop' | 'ok'
  via?: [number, number][]
  toX?: number // desplazamiento horizontal del ancla de entrada respecto al centro del nodo
  fromX?: number
}

const EDGE_COLOR = { main: 'var(--color-flow-main)', stop: 'var(--color-flow-stop)', loop: 'var(--color-flow-loop)', ok: 'var(--color-flow-ok)' }

/** Ajuste de línea: corta en espacios y, para identificadores, después de «_» o «.» (nunca a media palabra si se puede evitar). */
function wrap(text: string, max: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const word of text.split(' ')) {
    const pieces = word.split(/(?<=[_.])/).flatMap((p) => (p.length > max ? (p.match(new RegExp(`.{1,${Math.max(4, max)}}`, 'g')) ?? [p]) : [p]))
    pieces.forEach((piece, i) => {
      const glue = i === 0 && cur ? ' ' : ''
      if (cur && (cur + glue + piece).length > max) { out.push(cur); cur = piece } else cur = cur + glue + piece
    })
  }
  if (cur) out.push(cur)
  return out
}

type N = Required<Pick<FNode, 'x' | 'y' | 'w' | 'h'>> & FNode

function anchor(n: N, side: Side, dx = 0) {
  return { x: side === 'l' ? n.x : side === 'r' ? n.x + n.w : n.x + n.w / 2 + dx, y: side === 't' ? n.y : side === 'b' ? n.y + n.h : n.y + n.h / 2 }
}

function route(a: N, b: N, e: FEdge): { x: number; y: number }[] {
  const s1 = e.fromSide ?? (b.x > a.x + a.w ? 'r' : b.x + b.w < a.x ? 'l' : b.y > a.y ? 'b' : 't')
  const s2 = e.toSide ?? (s1 === 'r' ? 'l' : s1 === 'l' ? 'r' : s1 === 'b' ? 't' : 'b')
  const p1 = anchor(a, s1, e.fromX)
  const p2 = anchor(b, s2, e.toX)
  if (e.via) return [p1, ...e.via.map(([x, y]) => ({ x, y })), p2]
  const h1 = s1 === 'l' || s1 === 'r'
  const h2 = s2 === 'l' || s2 === 'r'
  if (h1 && h2) { const mx = (p1.x + p2.x) / 2; return p1.y === p2.y ? [p1, p2] : [p1, { x: mx, y: p1.y }, { x: mx, y: p2.y }, p2] }
  if (!h1 && !h2) { const my = (p1.y + p2.y) / 2; return p1.x === p2.x ? [p1, p2] : [p1, { x: p1.x, y: my }, { x: p2.x, y: my }, p2] }
  return h1 ? [p1, { x: p2.x, y: p1.y }, p2] : [p1, { x: p1.x, y: p2.y }, p2]
}

function rounded(pts: { x: number; y: number }[], r = 12): string {
  let d = `M${pts[0].x} ${pts[0].y}`
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = pts[i - 1], b = pts[i + 1]
    const la = Math.hypot(p.x - a.x, p.y - a.y), lb = Math.hypot(b.x - p.x, b.y - p.y)
    const k = Math.min(r, la / 2, lb / 2)
    d += ` L${p.x - ((p.x - a.x) / la) * k} ${p.y - ((p.y - a.y) / la) * k} Q${p.x} ${p.y} ${p.x + ((b.x - p.x) / lb) * k} ${p.y + ((b.y - p.y) / lb) * k}`
  }
  return `${d} L${pts[pts.length - 1].x} ${pts[pts.length - 1].y}`
}

/** Punto de la etiqueta: centro del tramo más largo; si es corto, se desplaza para no tapar la flecha. */
function mid(pts: { x: number; y: number }[]) {
  let best = 0, bi = 0
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); if (l > best) { best = l; bi = i } }
  const a = pts[bi], b = pts[bi + 1]
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2
  if (best >= 70) return { x, y }
  return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { x, y: y - 19 } : { x: x + 24, y }
}

const onKey = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() } }

export default function FlowChart({ id, label, width, height, nodes, edges, lanes = [], minWidth = 900 }: {
  id: string
  label: string
  width: number
  height: number
  nodes: FNode[]
  edges: FEdge[]
  lanes?: { x: number; y: number; text: string }[]
  minWidth?: number
}) {
  const uid = useId().replace(/:/g, '')
  const [hov, setHov] = useState<string | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const active = hov ?? sel
  const N_ = useMemo<N[]>(() => nodes.map((n) => {
    const kind = n.kind ?? 'step'
    return { ...n, w: n.w ?? (kind === 'terminal' || kind === 'stop' ? 168 : 168), h: n.h ?? (kind === 'decision' ? 104 : kind === 'terminal' || kind === 'stop' ? 46 : 88) }
  }), [nodes])
  const by = Object.fromEntries(N_.map((n) => [n.id, n]))
  const near = useMemo(() => {
    if (!active) return null
    const s = new Set([active])
    for (const e of edges) { if (e.from === active) s.add(e.to); if (e.to === active) s.add(e.from) }
    return s
  }, [active, edges])
  const shown = N_.find((n) => n.id === active)

  return (
    <figure className="space-y-2" data-flow={id}>
      <div className="overflow-x-auto rounded-2xl bg-slate-50 p-2 ring-1 ring-slate-200">
        <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth }} className="w-full" role="group" aria-label={label} onClick={() => setSel(null)}>
          <defs>
            {(Object.keys(EDGE_COLOR) as (keyof typeof EDGE_COLOR)[]).map((k) => (
              <marker key={k} id={`${uid}-${k}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill={EDGE_COLOR[k]} /></marker>
            ))}
            <pattern id={`${uid}-dots`} width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="var(--color-slate-200)" /></pattern>
          </defs>
          <rect width={width} height={height} fill={`url(#${uid}-dots)`} />
          {lanes.map((l) => <text key={l.text} x={l.x} y={l.y} fontSize="11" fontWeight="700" letterSpacing="1.6" fill="var(--color-slate-400)">{l.text.toUpperCase()}</text>)}
          {edges.map((e, i) => {
            const a = by[e.from], b = by[e.to]
            if (!a || !b) return null
            const pts = route(a, b, e)
            const kind = e.kind ?? 'main'
            const on = !!active && (e.from === active || e.to === active)
            const m = mid(pts)
            return (
              <g key={i} opacity={active ? (on ? 1 : 0.12) : 1} data-fedge={`${e.from}>${e.to}`} data-on={on ? 'true' : 'false'}>
                <path d={rounded(pts)} fill="none" stroke={EDGE_COLOR[kind]} strokeWidth={on ? 3 : 2} strokeDasharray={kind === 'main' || kind === 'ok' ? '7 6' : kind === 'loop' ? '3 5' : '2 5'}
                  className={kind === 'main' || kind === 'ok' ? 'flow-dash' : undefined} markerEnd={`url(#${uid}-${kind})`} strokeLinecap="round" />
                {e.label && (
                  <g>
                    <rect x={m.x - 15} y={m.y - 10} width="30" height="20" rx="10" fill="white" stroke={EDGE_COLOR[kind]} />
                    <text x={m.x} y={m.y + 4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={EDGE_COLOR[kind]}>{e.label}</text>
                  </g>
                )}
              </g>
            )
          })}
          {N_.map((n) => {
            const kind = n.kind ?? 'step'
            const c = n.color ?? 'var(--color-slate-700)'
            const dim = !!near && !near.has(n.id)
            const Icon = n.icon
            const go = () => setSel((s) => (s === n.id ? null : n.id))
            const tl = wrap(n.title, kind === 'decision' ? Math.floor((n.w * 0.62) / 6.6) : kind === 'terminal' || kind === 'stop' ? Math.floor((n.w - 24) / 6.6) : Math.floor((n.w - (Icon ? 52 : 22)) / 6.4))
            const sl = n.sub ? wrap(n.sub, Math.floor((n.w - 28) / 5.4)) : []
            return (
              <g key={n.id} data-fnode={n.id} data-kind={kind} data-dim={dim ? 'true' : 'false'} tabIndex={0} role="button" aria-pressed={sel === n.id} aria-label={`${n.title}${n.sub ? `. ${n.sub}` : ''}`}
                opacity={dim ? 0.2 : 1} className="cursor-pointer outline-none transition-opacity" onClick={(ev) => { ev.stopPropagation(); go() }} onKeyDown={onKey(go)}
                onMouseEnter={() => setHov(n.id)} onMouseLeave={() => setHov(null)} onFocus={() => setHov(n.id)} onBlur={() => setHov(null)}>
                {kind === 'decision' ? (
                  <>
                    <polygon points={`${n.x + n.w / 2},${n.y} ${n.x + n.w},${n.y + n.h / 2} ${n.x + n.w / 2},${n.y + n.h} ${n.x},${n.y + n.h / 2}`} fill="var(--color-notice-bg)" stroke={sel === n.id ? 'var(--color-navy-700)' : 'var(--color-chart-3)'} strokeWidth={sel === n.id ? 3.5 : 2.25} />
                    {tl.map((t, i) => <text key={i} x={n.x + n.w / 2} y={n.y + n.h / 2 + (i - (tl.length - 1) / 2) * 14 + 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--color-notice-fg)">{t}</text>)}
                  </>
                ) : kind === 'terminal' || kind === 'stop' ? (
                  <>
                    <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={n.h / 2} fill={kind === 'stop' ? 'white' : 'var(--color-navy-950)'} stroke={sel === n.id ? 'var(--color-navy-700)' : kind === 'stop' ? 'var(--color-flow-stop)' : 'var(--color-navy-950)'} strokeWidth={sel === n.id ? 3.5 : 2} />
                    {tl.map((t, i) => <text key={i} x={n.x + n.w / 2} y={n.y + n.h / 2 + (i - (tl.length - 1) / 2) * 14 + 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={kind === 'stop' ? 'var(--color-flow-stop)' : 'var(--color-slate-50)'}>{t}</text>)}
                  </>
                ) : (
                  <>
                    <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="14" fill="white" stroke={sel === n.id ? 'var(--color-navy-700)' : kind === 'store' ? c : 'var(--color-slate-300)'} strokeWidth={sel === n.id ? 3.5 : kind === 'store' ? 2 : 1.5} />
                    <rect x={n.x} y={n.y} width={n.w} height="6" rx="3" fill={c} />
                    {Icon && (
                      <g>
                        <circle cx={n.x + 24} cy={n.y + 30} r="13" fill={c} opacity="0.12" />
                        <Icon x={n.x + 15} y={n.y + 21} width={18} height={18} stroke={c} strokeWidth={2} />
                      </g>
                    )}
                    {tl.map((t, i) => <text key={i} x={n.x + (Icon ? 46 : 14)} y={n.y + 28 + i * 15} fontSize="11.5" fontWeight="700" fill="var(--color-navy-950)">{t}</text>)}
                    {sl.map((t, i) => <text key={i} x={n.x + 14} y={n.y + (tl.length > 1 ? 62 : 52) + i * 13} fontSize="10.5" fill="var(--color-slate-600)">{t}</text>)}
                  </>
                )}
              </g>
            )
          })}
        </svg>
      </div>
      <figcaption className="min-h-12 rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200" aria-live="polite" data-testid={`flow-detail-${id}`}>
        {shown ? <><span className="font-mono font-semibold text-slate-900">{shown.title}</span>{' · '}{shown.detail ?? shown.sub}</> : 'Pasa el cursor, haz clic o usa Tab sobre un paso para ver su detalle y las conexiones.'}
      </figcaption>
    </figure>
  )
}

