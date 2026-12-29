// Los colores salen de los tokens (theme/tokens.css). Trazos distintos: el significado no depende solo del color.
export const COLORS = ['var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-3)', 'var(--color-chart-4)', 'var(--color-chart-5)', 'var(--color-chart-6)']
export const DASHES = ['', '6 4', '2 4', '8 3 2 3', '1 5', '10 4']
export const AXIS = { fontSize: 11, fill: 'var(--color-chart-axis)' }
export const GRID = 'var(--color-chart-grid)'
export interface TipProps { active?: boolean; payload?: { name?: string; value?: number | string | null; color?: string; stroke?: string; payload?: { x?: string; name?: string } }[]; label?: string }
/** Tooltip con tarjeta propia (sin estilos por defecto de Recharts). */
export function makeTip(formatter: (v: number) => string) {
  // Recharts inyecta las props en tiempo de ejecución; el contrato de tipos de `content` es más estrecho que lo que usamos.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function Tip({ active, payload, label }: TipProps & Record<string, any>) {
    if (!active || !payload?.length) return null
    return (
      <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
        {(label ?? payload[0].payload?.name) && <p className="mb-1 font-semibold text-slate-900">{label ?? payload[0].payload?.name}</p>}
        {payload.map((p, i) => (
          <p key={i} className="flex items-center gap-2 text-slate-700">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.stroke }} aria-hidden />
            {p.name && p.name !== 'Valor' && <span>{p.name}:</span>}
            <span className="font-semibold tabular-nums text-slate-900">{typeof p.value === 'number' ? formatter(p.value) : 'Sin dato'}</span>
          </p>
        ))}
      </div>
    )
  }
}
