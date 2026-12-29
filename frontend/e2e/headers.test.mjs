// Sirve dist/ aplicando las cabeceras y los rewrites de vercel.json y verifica que la CSP no bloquea nada.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { extname, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, before, describe, it } from 'node:test'
import { chromium } from 'playwright-core'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const dist = join(root, 'dist')
const cfg = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'))
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }
const globalHeaders = Object.fromEntries(cfg.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]))

let server, base, browser
before(async () => {
  server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let file = join(dist, path)
    const isAsset = path.startsWith('/data/') || path.startsWith('/assets/') || path.startsWith('/brand/')
    if (!existsSync(file) || statSync(file).isDirectory()) file = isAsset ? '' : join(dist, 'index.html') // rewrite SPA de vercel.json
    for (const [k, v] of Object.entries(globalHeaders)) res.setHeader(k, v)
    if (!file || !existsSync(file)) { res.statusCode = 404; return res.end('no encontrado') }
    res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream')
    res.end(readFileSync(file))
  })
  await new Promise((r) => server.listen(0, r))
  base = `http://localhost:${server.address().port}`
  browser = await chromium.launch({ channel: 'chrome', headless: true })
})
after(async () => { await browser?.close(); server?.close() })

describe('vercel.json', () => {
  it('declara el despliegue esperado y cabeceras de seguridad', () => {
    assert.equal(cfg.framework, 'vite'); assert.equal(cfg.installCommand, 'npm ci'); assert.equal(cfg.buildCommand, 'npm run build'); assert.equal(cfg.outputDirectory, 'dist')
    for (const k of ['X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options', 'Permissions-Policy', 'Content-Security-Policy', 'Strict-Transport-Security'])
      assert.ok(globalHeaders[k], k)
    const csp = globalHeaders['Content-Security-Policy']
    assert.match(csp, /default-src 'self'/); assert.match(csp, /connect-src 'self'/); assert.match(csp, /frame-ancestors 'none'/); assert.doesNotMatch(csp, /https?:\/\//)
    assert.ok(cfg.rewrites.some((r) => r.destination === '/index.html' && r.source.includes('(?!data/|assets/|brand/)')))
  })

  it('la app funciona bajo la CSP: sin violaciones y sin recursos externos, en todas las páginas', async () => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
    const problems = []
    const hosts = new Set()
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && problems.push(m.text()))
    page.on('pageerror', (e) => problems.push(String(e)))
    page.on('request', (r) => hosts.add(new URL(r.url()).host))
    for (const p of ['resumen', 'mercado', 'proyectos', 'crm', 'proyecto']) {
      await page.goto(`${base}/#/${p}`)
      await page.waitForLoadState('networkidle')
      await page.locator('main h2').waitFor()
      if (p !== 'proyecto') assert.ok(await page.locator('svg.recharts-surface').first().isVisible(), p)
    }
    assert.deepEqual(problems, [])
    assert.deepEqual([...hosts], [new URL(base).host])
  })

  it('la ruta profunda responde con la app (rewrite SPA) y /data no cae en el rewrite', async () => {
    const res = await fetch(`${base}/alguna/ruta`)
    assert.equal(res.status, 200); assert.match(await res.text(), /<div id="root">/)
    assert.equal((await fetch(`${base}/data/no-existe.json`)).status, 404)
    assert.equal((await fetch(`${base}/brand/logo.png`)).status, 404) // sin logo instalado no se sirve HTML como imagen
    const ok = await fetch(`${base}/data/manifest.json`)
    assert.equal(ok.status, 200); assert.equal((await ok.json()).synthetic, true)
    assert.equal(ok.headers.get('x-content-type-options'), 'nosniff')
  })
})
