// Agregación sobre celdas exportadas. Solo suma componentes y recalcula tasas; no hay otra lógica de negocio.
import type { ExportDoc, Filters, RatioDef, Row } from './types'

import { FILTER_LABEL, OTHER } from './labels'
export { OTHER }

export interface Scoped {
  rows: Row[]
  /** celdas suprimidas que cumplen los filtros (sus valores no se publican) */
  suppressedRows: Row[]
  /** filtros activos que esta vista no admite (se muestran como "No aplica") */
  ignored: string[]
  /** celdas suprimidas que no se pueden sumar */
  suppressed: number
}

export function activeFilterNames(f: Filters): string[] {
  const out: string[] = []
  if (f.zone) out.push('zone')
  if (f.segment) out.push('segment')
  if (f.project) out.push('project')
  if (f.competitor) out.push('competitor')
  if (f.channel) out.push('channel')
  if (f.channelGroup) out.push('channel_group')
  return out
}
export function applyFilters(doc: ExportDoc, f: Filters): Scoped {
  const sup = doc.filters.supported
  const ignored = activeFilterNames(f).filter((n) => !(n in sup))
  let rows = doc.rows
  const fullRange = f.from <= doc.period.start_month && f.to >= doc.period.end_month
  // una fila "Otros" sin mes (serie absorbida) solo se incluye cuando el rango de meses es completo
  if (sup.month) rows = rows.filter((r) => (r[sup.month] === null ? fullRange : r[sup.month] >= f.from && r[sup.month] <= f.to))
  if (sup.zone && f.zone) rows = rows.filter((r) => r[sup.zone] === f.zone)
  if (sup.segment && f.segment) rows = rows.filter((r) => r[sup.segment] === f.segment)
  if (sup.project && f.project) rows = rows.filter((r) => r[sup.project] === f.project)
  if (sup.competitor && f.competitor) rows = rows.filter((r) => r[sup.competitor] === f.competitor)
  if (sup.channel && f.channel) rows = rows.filter((r) => r[sup.channel] === f.channel)
  if (sup.channel_group && f.channelGroup) rows = rows.filter((r) => r[sup.channel_group] === (f.channelGroup === 'digital'))
  return {
    rows: rows.filter((r) => !r.suppressed),
    suppressedRows: rows.filter((r) => r.suppressed),
    ignored: ignored.map((n) => FILTER_LABEL[n] ?? n),
    suppressed: rows.filter((r) => r.suppressed).length,
  }
}
/** Mes más reciente presente en las filas (para columnas SNAPSHOT: se usa un solo mes, nunca la suma entre meses). */
export function lastMonth(doc: ExportDoc, rows: Row[]): string | null {
  const col = doc.filters.supported.month
  if (!col) return null
  const ms = rows.map((r) => r[col]).filter((m): m is string => typeof m === 'string')
  return ms.length ? ms.reduce((a, b) => (a > b ? a : b)) : null
}
/** Filas del último mes del rango. */
export function latestRows(doc: ExportDoc, rows: Row[]): Row[] {
  const col = doc.filters.supported.month
  const m = lastMonth(doc, rows)
  return col && m ? rows.filter((r) => r[col] === m) : rows
}
export type Sums = Record<string, number>

export function sum(rows: Row[], cols: string[]): Sums {
  const out: Sums = Object.fromEntries(cols.map((c) => [c, 0]))
  for (const r of rows) for (const c of cols) out[c] += Number(r[c] ?? 0)
  return out
}

/** Tasa recalculada desde componentes: nula si el denominador es 0 (nunca 0). */
export function ratio(def: RatioDef, s: Sums): number | null {
  const den = s[def.denominator]
  if (!den) return null
  return (def.numerator.reduce((acc, t) => acc + t.sign * (s[t.column] ?? 0), 0) * def.scale) / den
}

export function ratioCols(def: RatioDef): string[] {
  return [...new Set([...def.numerator.map((t) => t.column), def.denominator])]
}

export function groupBy<T>(rows: T[], key: (r: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const r of rows) {
    const k = key(r)
    const g = m.get(k)
    if (g) g.push(r)
    else m.set(k, [r])
  }
  return m
}

export interface Point { key: string; sums: Sums; value: number | null; small: boolean }

/** Agrupa por una dimensión, suma componentes y evalúa una tasa (o una suma directa si es una medida). */
export function series(doc: ExportDoc, rows: Row[], key: (r: Row) => string, metric: string): Point[] {
  const def = doc.ratios[metric]
  const cols = def ? ratioCols(def) : [metric]
  const snap = cols.some((c) => doc.snapshot_columns.includes(c))
  const monthCol = doc.filters.supported.month
  const sn = doc.small_sample_on
  const thr = doc.small_sample_threshold ?? 0
  return [...groupBy(rows, key)].map(([k, g]) => {
    if (snap && monthCol && new Set(g.map((r) => r[monthCol])).size > 1) {
      throw new Error(`${doc.file}: ${metric} es un snapshot y no se suma entre meses (use un mes o la serie por mes)`)
    }
    const sums = sum(g, sn && !cols.includes(sn) ? [...cols, sn] : cols)
    return { key: k, sums, value: def ? ratio(def, sums) : sums[metric], small: sn ? sums[sn] < thr : false }
  })
}

export function pointValue(doc: ExportDoc, rows: Row[], metric: string): { value: number | null; sums: Sums; small: boolean } {
  const [p] = series(doc, rows, () => 'all', metric)
  return p ?? { key: 'all', sums: {}, value: null, small: false }
}
