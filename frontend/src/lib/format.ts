// Formato es-GT. Valores nulos se muestran como "Sin dato" (nunca 0).
const gtq = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 })
const gtq2 = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const int = new Intl.NumberFormat('es-GT', { maximumFractionDigits: 0 })
const dec1 = new Intl.NumberFormat('es-GT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const dec2 = new Intl.NumberFormat('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct = new Intl.NumberFormat('es-GT', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })

export type Kind = 'count' | 'gtq' | 'gtq2' | 'pct' | 'days' | 'points' | 'pp' | 'index' | 'ratio' | 'm2' | 'months' | 'units'
export const NO_DATA = 'Sin dato'
export const SUPPRESSED = 'Suprimido'

export function fmt(v: number | null | undefined, kind: Kind): string {
  if (v === null || v === undefined || Number.isNaN(v)) return NO_DATA
  switch (kind) {
    case 'count': return int.format(v)
    case 'gtq': return gtq.format(v)
    case 'gtq2': return gtq2.format(v)
    case 'pct': return pct.format(v)
    case 'days': return `${dec1.format(v)} d`
    case 'months': return `${dec1.format(v)} meses`
    case 'ratio': return dec2.format(v)
    case 'm2': return `${int.format(v)} m²`
    case 'units': return dec1.format(v)
    case 'points': return dec1.format(v)
    case 'pp': return `${v >= 0 ? '+' : ''}${dec2.format(v)} pp`
    case 'index': return dec2.format(v)
  }
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export function monthShort(iso: string): string {
  const [y, m] = iso.split('-')
  return `${MONTHS[Number(m) - 1]} ${y.slice(2)}`
}
export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-GT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC'
}
