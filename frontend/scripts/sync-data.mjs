// Copia los JSON validados de data/exports/ a public/data/ (misma ruta en dev, build y Vercel).
// Si no existe ../data/exports (p. ej. build con raíz = frontend/), usa el public/data versionado.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const src = join(root, '..', 'data', 'exports')
const dst = join(root, 'public', 'data')

if (existsSync(src) && readdirSync(src).some((f) => f.endsWith('.json'))) {
  rmSync(dst, { recursive: true, force: true })
  mkdirSync(dst, { recursive: true })
  for (const f of readdirSync(src).filter((f) => f.endsWith('.json'))) cpSync(join(src, f), join(dst, f))
  console.log(`sync-data: ${readdirSync(dst).length} JSON copiados a public/data`)
} else if (existsSync(dst)) {
  console.log('sync-data: data/exports no disponible; se usa public/data existente')
} else {
  console.error('sync-data: no hay JSON en data/exports ni en public/data')
  process.exit(1)
}
