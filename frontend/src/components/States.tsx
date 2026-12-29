import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'

export function LoadingState({ label = 'Cargando datos…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-40 flex-col justify-center gap-3" data-state="loading">
      <div className="h-3 w-1/3 animate-pulse rounded-full bg-slate-100 motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
      <div className="h-3 w-1/2 animate-pulse rounded-full bg-slate-100 motion-reduce:animate-none" />
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl bg-amber-50/60 p-4 text-center" data-state="error">
      <AlertTriangle className="h-6 w-6 text-amber-700" aria-hidden />
      <p className="max-w-md text-sm text-slate-700">No se pudo cargar la información. {message}</p>
      <button type="button" onClick={retry} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800">
        <RefreshCw className="h-4 w-4" aria-hidden /> Reintentar
      </button>
    </div>
  )
}

export function EmptyState({ label = 'Sin datos para los filtros seleccionados.' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 p-4 text-center text-slate-500" data-state="empty">
      <Inbox className="h-6 w-6" aria-hidden />
      <p className="max-w-sm text-sm">{label}</p>
    </div>
  )
}
