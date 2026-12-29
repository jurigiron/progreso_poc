import type { ExportDoc, Manifest } from './types'
export const DISCLAIMER = 'Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso'
export const CREDIT = 'por Ricardo Girón'
export const CREDIT_TAG = 'POC para Coordinador de Inteligencia de Negocio'
export const BRAND_NOTICE = 'Proyecto no oficial · sin afiliación con Cementos Progreso'
const cache = new Map<string, Promise<unknown>>()
async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(`/data/${file}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`No se pudo cargar ${file} (HTTP ${res.status})`)
  return (await res.json()) as T
}
/** Carga un JSON exportado y valida el contrato mínimo. Las fallas no se cachean (permite reintentar). */
export function loadDoc(file: string): Promise<ExportDoc> {
  let p = cache.get(file) as Promise<ExportDoc> | undefined
  if (!p) {
    p = getJson<ExportDoc>(file).then((d) => {
      if (d.synthetic !== true || d.disclaimer !== DISCLAIMER || !Array.isArray(d.rows)) throw new Error(`${file}: contrato inválido`)
      return d
    })
    cache.set(file, p)
    p.catch(() => cache.delete(file))
  }
  return p
}
export function loadManifest(): Promise<Manifest> {
  let p = cache.get('manifest.json') as Promise<Manifest> | undefined
  if (!p) {
    p = getJson<Manifest>('manifest.json')
    cache.set('manifest.json', p)
    p.catch(() => cache.delete('manifest.json'))
  }
  return p
}
