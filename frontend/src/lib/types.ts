// Contrato de los JSON exportados (ver docs/json_contracts.md). Sin lógica de negocio.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any> & { suppressed: boolean; is_other_bucket: boolean; small_sample: boolean | null }
export interface Column { name: string; type: string; unit: string | null; role: string; simulated: boolean }
export interface RatioDef { numerator: { column: string; sign: number }[]; denominator: string; scale: number }
export interface Warning { code: string; text: string }
export interface ExportDoc {
  schema_version: number
  file: string
  source_view: string
  generated_at: string
  synthetic: boolean
  disclaimer: string
  period: { start_month: string; end_month: string }
  grain: string[]
  min_cell_size: number
  small_sample_threshold: number | null
  small_sample_on: string | null
  columns: Column[]
  ratios: Record<string, RatioDef>
  filters: { supported: Record<string, string>; not_applicable: string[] }
  warnings: Warning[]
  snapshot_columns: string[]
  assumptions: Record<string, unknown> | null
  suppressed_cell_count: number
  rows: Row[]
}
export interface Manifest {
  generated_at: string
  suppressed_cell_count_total: number
  min_cell_size: number
  small_sample_threshold: number
  dq_summary: { severity: string; status: string; rules: number }[]
  source_row_counts: { entity: string; data_rows: number }[]
  files: { file: string; row_count: number; suppressed_cell_count: number; sha256: string; content_sha256: string }[]
}
export interface Filters {
  from: string
  to: string
  zone: string
  segment: string
  project: string
  competitor: string
  channel: string
  channelGroup: '' | 'digital' | 'presencial'
}
