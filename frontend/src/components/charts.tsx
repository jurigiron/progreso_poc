import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS, COLORS, DASHES, GRID, makeTip } from '../lib/chartKit'
import type { Bar as BarDatum, Datum } from '../lib/chartData'
import { fmt, type Kind } from '../lib/format'
import type { ChartOut, TableData } from './ChartCard'

const axisFmt = (kind: Kind) => (v: number) => (kind === 'pct' ? `${Math.round(v * 100)}%` : fmt(v, kind))
const legend = <Legend verticalAlign="top" align="right" iconType="plainline" wrapperStyle={{ fontSize: 12, paddingBottom: 8 }} />

export function lines(data: Datum[], keys: string[], kind: Kind): ChartOut {
  const table: TableData = { columns: ['Mes', ...keys], rows: data.map((d) => [d.x as string, ...keys.map((k) => d[k] as number | null)]), kinds: [null, ...keys.map(() => kind)] }
  const common = (
    <>
      <CartesianGrid stroke={GRID} strokeDasharray="3 4" vertical={false} />
      <XAxis dataKey="x" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={22} />
      <YAxis tick={AXIS} tickLine={false} axisLine={false} width={64} tickFormatter={axisFmt(kind)} />
      <Tooltip content={makeTip((v) => fmt(v, kind)) as never} cursor={{ stroke: 'var(--color-slate-300)', strokeDasharray: '3 3' }} />
    </>
  )
  if (keys.length === 1) {
    return {
      table,
      chart: (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id="area0" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLORS[0]} stopOpacity={0.25} />
                <stop offset="100%" stopColor={COLORS[0]} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {common}
            <Area type="monotone" dataKey={keys[0]} name={keys[0]} stroke={COLORS[0]} strokeWidth={2.25} fill="url(#area0)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} isAnimationActive={false} connectNulls={false} />
          </AreaChart>
        </ResponsiveContainer>
      ),
    }
  }
  return {
    table,
    chart: (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
          {common}
          {legend}
          {keys.map((k, i) => (
            <Line key={k} type="monotone" dataKey={k} name={k} stroke={COLORS[i % COLORS.length]} strokeDasharray={DASHES[i % DASHES.length]} strokeWidth={2.25} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} connectNulls={false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    ),
  }
}

export function bars(data: BarDatum[], kind: Kind, opts: { horizontal?: boolean; color?: number; ref?: number; refLabel?: string } = {}): ChartOut {
  const rows = data.filter((d) => d.value !== null)
  const h = opts.horizontal ?? true
  const color = COLORS[opts.color ?? 0]
  return {
    table: { columns: ['Categoría', 'Valor', 'Muestra pequeña'], rows: data.map((d) => [d.name, d.suppressed ? 'Suprimido' : d.value, d.small ? 'Sí' : 'No']), kinds: [null, kind, null] },
    chart: (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout={h ? 'vertical' : 'horizontal'} margin={{ top: 8, right: kind === 'gtq' || kind === 'months' ? 104 : 72, bottom: 0, left: 4 }} barCategoryGap={h ? '28%' : '20%'}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 4" horizontal={!h} vertical={h} />
          {h ? <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={axisFmt(kind)} /> : <XAxis dataKey="name" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />}
          {h ? <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: 'var(--color-slate-700)' }} tickLine={false} axisLine={false} width={122} /> : <YAxis tick={AXIS} tickLine={false} axisLine={false} width={64} />}
          <Tooltip content={makeTip((v) => fmt(v, kind)) as never} cursor={{ fill: 'var(--color-slate-100)' }} />
          {opts.ref !== undefined && <ReferenceLine x={h ? opts.ref : undefined} y={h ? undefined : opts.ref} stroke="var(--color-flow-stop)" strokeDasharray="4 4" label={{ value: opts.refLabel ?? '', fontSize: 10, fill: 'var(--color-flow-stop)', position: 'insideTopRight' }} />}
          <Bar dataKey="value" name="Valor" fill={color} radius={h ? [0, 8, 8, 0] : [8, 8, 0, 0]} background={{ fill: 'var(--color-slate-100)', radius: 8 }} isAnimationActive={false}>
            <LabelList dataKey="value" position={h ? 'right' : 'top'} formatter={(v: unknown) => (typeof v === 'number' ? fmt(v, kind) : '')} style={{ fontSize: 11, fontWeight: 600, fill: 'var(--color-slate-700)' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    ),
  }
}

export function stacked(data: Datum[], keys: string[], kind: Kind, horizontal = false): ChartOut {
  return {
    table: { columns: ['Categoría', ...keys], rows: data.map((d) => [d.x as string, ...keys.map((k) => d[k] as number | null)]), kinds: [null, ...keys.map(() => kind)] },
    chart: (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 12, bottom: 0, left: 4 }} barCategoryGap="28%">
          <CartesianGrid stroke={GRID} strokeDasharray="3 4" horizontal={!horizontal} vertical={horizontal} />
          {horizontal ? <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={axisFmt(kind)} /> : <XAxis dataKey="x" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />}
          {horizontal ? <YAxis type="category" dataKey="x" tick={{ ...AXIS, fill: 'var(--color-slate-700)' }} tickLine={false} axisLine={false} width={122} /> : <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} />}
          <Tooltip content={makeTip((v) => fmt(v, kind)) as never} cursor={{ fill: 'var(--color-slate-100)' }} />
          {legend}
          {keys.map((k, i) => <Bar key={k} dataKey={k} name={k} stackId="a" fill={COLORS[[0, 2, 1][i % 3]]} radius={i === keys.length - 1 ? [0, 6, 6, 0] : 0} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    ),
  }
}
