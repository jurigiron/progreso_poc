// Descarga de un agregado como CSV listo para Excel en es-GT: UTF-8 con BOM, separador «;» y coma decimal.
import type { TableData } from '../components/ChartCard'
const esc = (s: string) => (/[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
export function toCsv(t: TableData): string {
  const cell = (v: string | number | null) => (v === null || v === undefined ? '' : typeof v === 'number' ? String(v).replace('.', ',') : esc(v))
  return '\ufeff' + [t.columns.map(esc).join(';'), ...t.rows.map((r) => r.map(cell).join(';'))].join('\r\n') + '\r\n'
}
export function downloadCsv(name: string, t: TableData): void {
  const blob = new Blob([toCsv(t)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${name.replace(/[^\w]+/g, '_').toLowerCase()}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
