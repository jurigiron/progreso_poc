import { BookOpen, Building2, LayoutDashboard, LineChart, Menu, Printer, Users, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useFilters } from '../hooks/useFilters'
import { BRAND_NOTICE, CREDIT, CREDIT_TAG, DISCLAIMER } from '../lib/data'
import { monthShort } from '../lib/format'
import { PAGES, type Page as PageId } from '../lib/router'
const ICONS: Record<PageId, typeof LineChart> = { resumen: LayoutDashboard, mercado: LineChart, proyectos: Building2, crm: Users, proyecto: BookOpen }
const LOGOS = ['/brand/logo.svg', '/brand/logo.png']
/** Logo que coloca el autor en public/brand/. Si no existe, se muestra una marca neutra (nunca una imagen rota). Siempre va junto a la leyenda. */
function Logo() {
  const [i, setI] = useState(0)
  if (i >= LOGOS.length) {
    return (
      <span className="flex h-9 w-9 flex-none items-center justify-center self-start rounded-lg bg-brand-700 text-[11px] font-bold tracking-wider text-white" data-testid="brand-fallback" role="img" aria-label="Marca de respaldo: logotipo no instalado">
        REM
      </span>
    )
  }
  return (
    <img key={LOGOS[i]} src={LOGOS[i]} alt="Logotipo de la marca del autor del caso, mostrado con fines ilustrativos (proyecto no oficial)" className="h-9 w-auto max-w-full flex-none self-start object-contain"
      onError={() => setI((n) => n + 1)} data-testid="brand-logo" />
  )
}
export function DisclaimerBar() {
  return (
    <div className="sticky top-0 z-50 flex min-h-8 items-center justify-center border-b border-amber-300/60 bg-amber-100 px-3 py-1 text-center text-[11px] font-semibold leading-tight text-amber-950 sm:text-xs" role="note" data-testid="disclaimer">
      {DISCLAIMER}
    </div>
  )
}
export function Header({ page, go }: { page: PageId; go: (p: PageId) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <header className="no-print border-r border-brand-100 bg-brand-50 text-slate-700 lg:sticky lg:top-8 lg:flex lg:h-[calc(100vh-2rem)] lg:w-72 lg:flex-none lg:flex-col lg:overflow-y-auto">
      <div className="flex items-start justify-between gap-3 px-5 py-4 lg:flex-col lg:py-6">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="inline-flex w-fit max-w-full flex-col gap-1.5 rounded-xl border border-brand-200 bg-white p-3 shadow-sm">
            <Logo />
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-tight tracking-wide text-amber-950" data-testid="brand-disclaimer">
              {BRAND_NOTICE}
            </span>
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold leading-tight tracking-tight text-brand-800">Real Estate Market Intelligence</h1>
            <p className="mt-1.5 text-xs text-slate-600" data-testid="credit">{CREDIT}</p>
            <p className="mt-1.5 inline-block rounded-md bg-brand-100 px-2 py-1 text-[11px] font-medium leading-snug text-brand-900" data-testid="credit-tag">{CREDIT_TAG}</p>
          </div>
        </div>
        <button type="button" className="rounded-lg border border-brand-300 p-2 text-brand-800 lg:hidden" aria-expanded={open} aria-controls="main-nav" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setOpen((o) => !o)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      <nav id="main-nav" aria-label="Principal" className={`${open ? 'block' : 'hidden'} px-3 pb-5 lg:block`}>
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-700">Navegación</p>
        <ul className="flex flex-col gap-1">
          {PAGES.map((p) => {
            const Icon = ICONS[p.id]
            const active = p.id === page
            return (
              <li key={p.id}>
                <a
                  href={`#/${p.id}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => { e.preventDefault(); go(p.id); setOpen(false) }}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? 'bg-brand-700 text-white shadow-lg shadow-brand-700/30' : 'text-slate-700 hover:bg-brand-100 hover:text-brand-900'}`}
                >
                  <Icon className="h-4 w-4 flex-none" aria-hidden /> {p.label}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </header>
  )
}
export function Footer() {
  return (
    <footer className="mt-4 border-t border-slate-200 bg-white/70 px-4 py-6 text-xs text-slate-600 sm:px-8" data-testid="footer">
      <div className="max-w-5xl space-y-1">
        <p className="font-semibold text-slate-800">{DISCLAIMER}</p>
        <p>{CREDIT} · {CREDIT_TAG}</p>
        <p>{BRAND_NOTICE}. Es un caso conceptual: no describe la organización de la empresa. El logotipo, si se instala, pertenece a su titular y se muestra solo con fines ilustrativos. Todos los datos son sintéticos. Precio de lista no es precio de cierre. El ingreso proyectado es un escenario simulado, no ingreso real, y no hay costos ni márgenes.</p>
      </div>
    </footer>
  )
}
export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
      <span className="h-6 w-1.5 flex-none rounded-full bg-brand-700" aria-hidden />
      <h3 className="min-w-0 text-lg font-semibold tracking-tight text-slate-900">{children}</h3>
      {hint && <span className="min-w-0 pb-0.5 text-xs text-slate-500">{hint}</span>}
    </div>
  )
}
export const GRID3 = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3'
export const GRID4 = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'
export const GRID2 = 'grid gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]'
export function Page({ title, subtitle, eyebrow = 'Real Estate Market Intelligence', printable, children }: { title: string; subtitle: string; eyebrow?: string; printable?: boolean; children: ReactNode }) {
  const { filters, options } = useFilters()
  const range = options && filters.from ? `${monthShort(filters.from)} – ${monthShort(filters.to)}` : null
  return (
    <main className="min-w-0 px-4 pb-10 pt-6 sm:px-8" id="contenido">
      <div className="rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-300/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-400/20 blur-3xl" aria-hidden />
        <p className="relative text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-200">{eyebrow}</p>
        <h2 className="relative mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
        <p className="relative mt-2 max-w-3xl text-sm leading-relaxed text-slate-200">{subtitle}</p>
        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          {range && <span className="chip bg-white/10 text-slate-100">Periodo: {range}</span>}
          <span className="chip bg-white/10 text-slate-100">Datos 100 % sintéticos</span>
          <span className="chip bg-amber-300/90 text-amber-950">Proyecto no oficial</span>
          {printable && (
            <button type="button" onClick={() => window.print()} className="no-print chip bg-white text-slate-900 hover:bg-slate-100" data-testid="print">
              <Printer className="h-3.5 w-3.5" aria-hidden /> Imprimir o guardar PDF
            </button>
          )}
        </div>
      </div>
      <p data-print-only className="mt-3 hidden text-xs font-semibold" aria-hidden>{DISCLAIMER} · {CREDIT} · {CREDIT_TAG}</p>
      <div className="mt-8 space-y-8">{children}</div>
    </main>
  )
}
