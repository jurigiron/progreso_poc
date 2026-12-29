import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useFilters } from '../hooks/useFilters'
import { activeFilterNames } from '../lib/aggregate'
import { monthShort } from '../lib/format'
import { SEGMENT_LABEL } from '../lib/labels'
import { ErrorState } from './States'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
      {label}
      {children}
    </label>
  )
}
const sel = 'w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-medium normal-case tracking-normal text-slate-800 transition hover:border-slate-300 focus:bg-white'

export default function FilterBar() {
  const { filters: f, set, reset, options, optionsError, retry } = useFilters()
  const [open, setOpen] = useState(false)
  if (optionsError) return <div className="px-4 pt-4 sm:px-8"><ErrorState message={optionsError} retry={retry} /></div>
  if (!options) return <div className="mx-4 mt-4 h-14 animate-pulse rounded-2xl bg-white/70 motion-reduce:animate-none sm:mx-8" role="status" aria-label="Cargando filtros" />
  const visible = options.channels.filter((c) => !f.channelGroup || c.group === f.channelGroup)
  const projects = options.projects.filter((p) => !f.segment || p.segment === f.segment)
  const active = activeFilterNames(f).length + (f.from !== options.months[0]?.value || f.to !== options.months[options.months.length - 1]?.value ? 1 : 0)
  return (
    <section aria-label="Filtros" className="z-30 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur sm:px-8 lg:sticky lg:top-8" data-testid="filters">
      <div className="flex items-center justify-between gap-3 lg:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filtros{active > 0 ? ` (${active})` : ''}
        </button>
        <span className="text-xs text-slate-500">{monthShort(f.from)} – {monthShort(f.to)}</span>
      </div>
      <div className={`${open ? 'grid' : 'hidden'} mt-3 grid-cols-2 gap-3 sm:grid-cols-4 lg:mt-0 lg:grid lg:grid-cols-[repeat(4,minmax(0,1fr))] xl:grid-cols-[repeat(8,minmax(0,1fr))_auto] lg:items-end`}>
        <Field label="Desde (mes)">
          <select aria-label="Desde (mes)" className={sel} value={f.from} onChange={(e) => set({ from: e.target.value, to: e.target.value > f.to ? e.target.value : f.to })}>
            {options.months.map((m) => <option key={m.value} value={m.value}>{monthShort(m.value)}</option>)}
          </select>
        </Field>
        <Field label="Hasta (mes)">
          <select aria-label="Hasta (mes)" className={sel} value={f.to} onChange={(e) => set({ to: e.target.value, from: e.target.value < f.from ? e.target.value : f.from })}>
            {options.months.map((m) => <option key={m.value} value={m.value}>{monthShort(m.value)}</option>)}
          </select>
        </Field>
        <Field label="Zona">
          <select aria-label="Zona" className={sel} value={f.zone} onChange={(e) => set({ zone: e.target.value })}>
            <option value="">Todas</option>
            {options.zones.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
          </select>
        </Field>
        <Field label="Segmento">
          <select aria-label="Segmento" className={sel} value={f.segment} onChange={(e) => set({ segment: e.target.value, project: '' })}>
            <option value="">Todos</option>
            {options.segments.map((s) => <option key={s} value={s}>{SEGMENT_LABEL[s] ?? s}</option>)}
          </select>
        </Field>
        <Field label="Proyecto">
          <select aria-label="Proyecto" className={sel} value={f.project} onChange={(e) => set({ project: e.target.value })}>
            <option value="">Todos</option>
            {projects.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </Field>
        <Field label="Competidor">
          <select aria-label="Competidor" className={sel} value={f.competitor} onChange={(e) => set({ competitor: e.target.value })}>
            <option value="">Todos</option>
            {options.competitors.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="Grupo de canal">
          <select aria-label="Grupo de canal" className={sel} value={f.channelGroup} onChange={(e) => set({ channelGroup: e.target.value as typeof f.channelGroup, channel: '' })}>
            <option value="">Todos</option><option value="digital">Digital</option><option value="presencial">Presencial</option>
          </select>
        </Field>
        <Field label="Canal">
          <select aria-label="Canal" className={sel} value={f.channel} onChange={(e) => set({ channel: e.target.value })}>
            <option value="">Todos</option>
            {visible.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        <button type="button" onClick={reset} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100">
          <RotateCcw className="h-4 w-4" aria-hidden /> Restablecer
        </button>
      </div>
      <p className="mt-2 hidden text-[11px] text-slate-500 lg:block">Los filtros seleccionan agregados ya exportados. Cada gráfico indica los filtros que no aplican a su vista.</p>
    </section>
  )
}
