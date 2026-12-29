// Capturas de revisión visual: node e2e/shots.mjs [carpeta]. Requiere `npm run build` y el Chrome del sistema.
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
const root = dirname(dirname(fileURLToPath(import.meta.url)))
const out = process.argv[2] ?? '/tmp/rem-shots'
mkdirSync(out, { recursive: true })
const PORT = 4181
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${PORT}`)).ok) break } catch { /* espera */ } await new Promise((r) => setTimeout(r, 500)) }
const browser = await chromium.launch({ channel: 'chrome', headless: true })
for (const [w, h] of [[1440, 900], [390, 844]]) {
  for (const p of ['resumen', 'mercado', 'proyectos', 'crm', 'proyecto']) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: 'es-GT' })
    const page = await ctx.newPage()
    await page.goto(`http://localhost:${PORT}/#/${p}`)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${out}/${p}-${w}.png`, fullPage: true })
    await ctx.close()
  }
}
await browser.close()
server.kill()
console.log('capturas en', out)
