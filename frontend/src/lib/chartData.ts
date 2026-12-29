// Construcción de series para los gráficos a partir de celdas exportadas (suma de componentes, tasas recalculadas).
import { latestRows, series } from './aggregate'
import { monthShort } from './format'
import type { ExportDoc, Row } from './types'
import type { Scoped } from './aggregate'

export type Datum = Record<string, string | number | null>

/** Serie temporal por mes, con una columna por valor de `split` (p. ej. digital/presencial). */
export function monthly(doc: ExportDoc, rows: Row[], monthCol: string, metric: string, split?: (r: Row) => string): { data: Datum[]; keys: string[] } {
  const pts = series(doc, rows, (r) => `${r[monthCol]}|${split ? split(r) : metric}`, metric)
  const keys = [...new Set(pts.map((p) => p.key.split('|')[1]))].sort()
  const months = [...new Set(pts.map((p) => p.key.split('|')[0]))].sort()
  const data = months.map((m) => {
    const d: Datum = { x: monthShort(m), month: m }
    for (const k of keys) d[k] = pts.find((p) => p.key === `${m}|${k}`)?.value ?? null
    return d
  })
  return { data, keys }
}

export interface Bar { name: string; value: number | null; small: boolean; suppressed?: boolean }

/** Barras por una dimensión. Orden descendente por valor (nulos al final). */
export function byDim(scope: Scoped & { doc: ExportDoc }, dim: (r: Row) => string, metric: string, label: (k: string) => string, sort = true): Bar[] {
  const out: Bar[] = series(scope.doc, scope.rows, dim, metric).map((p) => ({ name: label(p.key), value: p.value, small: p.small }))
  const have = new Set(series(scope.doc, scope.rows, dim, metric).map((p) => p.key))
  // categorías con todas sus celdas suprimidas: se listan como "Suprimido", nunca como 0
  for (const k of new Set(scope.suppressedRows.map(dim))) if (!have.has(k)) out.push({ name: label(k), value: null, small: false, suppressed: true })
  const sorted = sort ? out.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity)) : out
  return sorted
}

export const digitalLabel = (r: Row) => (r.is_digital === true ? 'Digital' : r.is_digital === false ? 'Presencial' : 'Sin clasificar (Otros)')
export { otherLabel } from './labels'
/** Alcance reducido al último mes del rango (para columnas SNAPSHOT). */
export function latestScope<T extends Scoped & { doc: ExportDoc }>(s: T): T {
  return { ...s, rows: latestRows(s.doc, s.rows) }
}
/** Participación de cada grupo en el total (suma de componentes de las mismas filas). */
export function shareBars(scope: Scoped & { doc: ExportDoc }, dim: (r: Row) => string, metric: string, label: (k: string) => string): Bar[] {
  const pts = series(scope.doc, scope.rows, dim, metric)
  const tot = pts.reduce((a, p) => a + (p.sums[metric] ?? 0), 0)
  return pts.map((p) => ({ name: label(p.key), value: tot ? (p.sums[metric] ?? 0) / tot : null, small: p.small })).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
}
/** Variación mensual de una serie ya calculada (cada valor viene de componentes sumados). Nula si falta alguno de los dos meses. */
export function momChange(data: Datum[], key: string): Datum[] {
  return data.map((d, i) => {
    const prev = i > 0 ? (data[i - 1][key] as number | null) : null
    const cur = d[key] as number | null
    return { x: d.x, [key]: prev && cur !== null ? cur / prev - 1 : null }
  })
}
