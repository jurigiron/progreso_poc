import { useEffect, useState } from 'react'
export type Page = 'resumen' | 'mercado' | 'proyectos' | 'crm' | 'proyecto'
export const PAGES: { id: Page; label: string }[] = [
  { id: 'resumen', label: 'Resumen Ejecutivo' },
  { id: 'mercado', label: 'Mercado y competencia' },
  { id: 'proyectos', label: 'Proyectos y pricing' },
  { id: 'crm', label: 'CRM y comercialización' },
  { id: 'proyecto', label: 'Sobre el proyecto' },
]
function parse(): Page {
  const h = window.location.hash.replace(/^#\/?/, '')
  return (PAGES.find((p) => p.id === h)?.id ?? 'resumen') as Page
}
export function usePage(): [Page, (p: Page) => void] {
  const [page, setPage] = useState<Page>(parse)
  useEffect(() => {
    const on = () => setPage(parse())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return [page, (p) => { window.location.hash = `/${p}`; window.scrollTo({ top: 0 }) }]
}
