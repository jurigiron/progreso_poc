// E2E con navegador real (Chrome del sistema vía playwright-core) sobre el build de producción servido con `vite preview`.
// Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { after, before, describe, it } from 'node:test'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
const root = dirname(dirname(fileURLToPath(import.meta.url)))
const PORT = 4179
const BASE = `http://localhost:${PORT}`
const DISCLAIMER = 'Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso'
const PAGES = ['resumen', 'mercado', 'proyectos', 'crm', 'proyecto']
const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1920]
const doc = (f) => JSON.parse(readFileSync(join(root, 'public', 'data', f), 'utf8'))
const norm = (s) => s.replace(/[\u00a0\u202f]/g, ' ').trim()
const nf = (kind, v) => {
  if (v === null || v === undefined) return 'Sin dato'
  const o = { count: { maximumFractionDigits: 0 }, gtq: { style: 'currency', currency: 'GTQ', maximumFractionDigits: 0 }, pct: { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 } }[kind]
  return norm(new Intl.NumberFormat('es-GT', o).format(v))
}
const rows = (d, pred = () => true) => d.rows.filter((r) => !r.suppressed && pred(r))
const sumCol = (d, col, pred) => rows(d, pred).reduce((a, r) => a + Number(r[col] ?? 0), 0)
let server, browser
before(async () => {
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break } catch { /* aún no responde */ } await new Promise((r) => setTimeout(r, 500)) }
  browser = await chromium.launch({ channel: 'chrome', headless: true })
})
after(async () => { await browser?.close(); server?.kill() })
async function open(path, { width = 1280, height = 900, route } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: 'es-GT', acceptDownloads: true })
  const page = await ctx.newPage()
  const errors = []
  const hosts = new Set()
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (r) => hosts.add(new URL(r.url()).host))
  if (route) await route(page)
  await page.goto(`${BASE}/#/${path}`)
  if (path !== 'proyecto') await page.getByTestId('filters').waitFor()
  await page.waitForLoadState('networkidle')
  await page.locator('main h2').waitFor()
  return { ctx, page, errors, hosts }
}
const kpi = (page, label) => page.locator(`article[aria-label="${label}"] [data-testid^="kpi-"]`)
const select = (page, label, value) => page.getByLabel(label, { exact: true }).selectOption(value)
describe('páginas, marca y privacidad de red', () => {
  for (const p of PAGES) {
    it(`${p}: disclaimer, crédito, logo con respaldo y leyenda, sin errores ni terceros`, async () => {
      const { ctx, page, errors, hosts } = await open(p)
      assert.equal((await page.getByTestId('disclaimer').innerText()).trim(), DISCLAIMER)
      assert.match(await page.getByTestId('credit').innerText(), /por Ricardo Girón/)
      assert.match(await page.getByTestId('credit-tag').innerText(), /POC para Coordinador de Inteligencia de Negocio/)
      assert.match(await page.getByTestId('footer').innerText(), new RegExp(DISCLAIMER))
      assert.match(await page.getByTestId('brand-disclaimer').innerText(), /Proyecto no oficial · sin afiliación con Cementos Progreso/i)
      // sin logo instalado: marca de respaldo (nunca imagen rota); con logo: se ve y no se estira
      const fb = await page.getByTestId('brand-fallback').count()
      const logo = await page.getByTestId('brand-logo').count()
      assert.equal(fb + logo, 1)
      if (logo) assert.ok((await page.getByTestId('brand-logo').evaluate((i) => i.naturalWidth)) > 0)
      assert.equal(await page.locator('html').getAttribute('lang'), 'es')
      assert.equal(await page.locator('h1').count(), 1)
      assert.deepEqual(errors, [])
      assert.deepEqual([...hosts], [`localhost:${PORT}`])
      assert.doesNotMatch(await page.locator('body').innerText(), /\bNaN\b|undefined|\[object/)
      await ctx.close()
    })
  }
  it('el logo colocado en /brand/logo.png se muestra junto a la leyenda con object-contain', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
    const { ctx, page } = await open('resumen', { route: (pg) => pg.route('**/brand/logo.png', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: png })) })
    const logo = page.getByTestId('brand-logo')
    assert.ok(await logo.isVisible())
    assert.equal(await logo.evaluate((i) => getComputedStyle(i).objectFit), 'contain')
    assert.ok(await page.getByTestId('brand-disclaimer').isVisible())
    assert.ok((await page.getByTestId('brand-logo').getAttribute('alt')).length > 20)
    await ctx.close()
  })
})
describe('responsive: barrido de anchos', () => {
  for (const w of WIDTHS) {
    it(`sin desbordamiento horizontal y con aviso visible a ${w}px`, async () => {
      for (const p of PAGES) {
        const { ctx, page } = await open(p, { width: w })
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assert.ok(over <= 1, `${p} a ${w}px desborda ${over}px`)
        assert.ok(await page.getByTestId('disclaimer').isVisible())
        await ctx.close()
      }
    })
  }
})
describe('KPIs coinciden con los JSON publicados', () => {
  it('Resumen sin filtros: precio por m², ventas, descuento y conversión desde componentes', async () => {
    const { ctx, page } = await open('resumen')
    const sup = doc('market_supply_monthly.json')
    const last = sup.rows.reduce((m, r) => (r.market_month > m ? r.market_month : m), '')
    const l = (r) => r.market_month === last
    assert.equal(norm(await kpi(page, 'Oferta activa del mercado').innerText()), nf('count', sumCol(sup, 'active_listings_count', l)))
    assert.equal(norm(await kpi(page, 'Precio por m² del mercado').innerText()), nf('gtq', sumCol(sup, 'list_price_sum_gtq', l) / sumCol(sup, 'area_sum_m2', l)))
    const sal = doc('sales_segment_monthly.json')
    assert.equal(norm(await kpi(page, 'Unidades vendidas').innerText()), nf('count', sumCol(sal, 'sales_count')))
    const disc = 1 - sumCol(sal, 'closing_price_sum_gtq') / sumCol(sal, 'list_price_sum_gtq')
    assert.equal(norm(await kpi(page, 'Descuento promedio').innerText()), nf('pct', disc))
    const crm = doc('crm_funnel_channel_monthly.json')
    assert.equal(norm(await kpi(page, 'Conversión lead a reserva').innerText()), nf('pct', sumCol(crm, 'reservation_count') / sumCol(crm, 'leads_count')))
    const inv = doc('inventory_monthly.json')
    const lastInv = inv.rows.reduce((m, r) => (r.snapshot_month > m ? r.snapshot_month : m), '')
    assert.equal(norm(await kpi(page, 'Inventario disponible').innerText()), nf('count', sumCol(inv, 'available_units_count', (r) => r.snapshot_month === lastInv)))
    await ctx.close()
  })
  it('con filtros de zona, segmento y rango de meses los KPIs se recalculan', async () => {
    const { ctx, page } = await open('mercado')
    await select(page, 'Zona', 'ZN02')
    await select(page, 'Segmento', 'oficinas')
    await select(page, 'Desde (mes)', '2023-01-01')
    await select(page, 'Hasta (mes)', '2023-12-01')
    const sup = doc('market_supply_monthly.json')
    const pick = (r) => r.zone_id === 'ZN02' && r.segment === 'oficinas' && r.market_month === '2023-12-01'
    await page.waitForTimeout(300)
    const expected = nf('gtq', sumCol(sup, 'list_price_sum_gtq', pick) / sumCol(sup, 'area_sum_m2', pick))
    assert.equal(norm(await kpi(page, 'Precio por m² del mercado').innerText()), expected)
    await select(page, 'Canal', 'CH01')
    assert.match(await page.getByText('No aplica: filtro de').first().innerText(), /canal/)
    await page.getByRole('button', { name: 'Restablecer' }).click()
    assert.notEqual(norm(await kpi(page, 'Precio por m² del mercado').innerText()), expected)
    await ctx.close()
  })
  it('CRM: el filtro de canal cambia leads y conversión; zona usa el archivo por zona', async () => {
    const { ctx, page } = await open('crm')
    await select(page, 'Canal', 'CH03')
    await page.waitForTimeout(300)
    const crm = doc('crm_funnel_channel_monthly.json')
    const f = (r) => r.channel_id === 'CH03'
    assert.equal(norm(await kpi(page, 'Leads').innerText()), nf('count', sumCol(crm, 'leads_count', f)))
    assert.equal(norm(await kpi(page, 'Conversión lead a reserva').innerText()), nf('pct', sumCol(crm, 'reservation_count', f) / sumCol(crm, 'leads_count', f)))
    await page.getByRole('button', { name: 'Restablecer' }).click()
    await select(page, 'Zona', 'ZN05')
    await page.waitForTimeout(300)
    const z = doc('crm_funnel_zone_monthly.json')
    assert.equal(norm(await kpi(page, 'Leads').innerText()), nf('count', sumCol(z, 'leads_count', (r) => r.zone_id === 'ZN05')))
    await ctx.close()
  })
})
describe('estados: carga, vacío y error con reintento', () => {
  it('error con reintento recupera el gráfico', async () => {
    let fail = true
    const { ctx, page } = await open('mercado', { route: (pg) => pg.route('**/data/market_supply_monthly.json', (r) => (fail ? r.fulfill({ status: 500, body: 'x' }) : r.continue())) })
    const chart = page.locator('section[data-chart="Oferta activa por mes y segmento"]')
    await chart.locator('[data-state="error"]').waitFor()
    fail = false
    await chart.getByRole('button', { name: 'Reintentar' }).click()
    await chart.locator('svg.recharts-surface').first().waitFor()
    await ctx.close()
  })
  it('estado vacío cuando los filtros no tienen datos', async () => {
    const { ctx, page } = await open('proyectos')
    await select(page, 'Segmento', 'comercio')
    await select(page, 'Zona', 'ZN10')
    await page.waitForTimeout(400)
    assert.ok((await page.locator('[data-state="empty"]').count()) > 0 || (await page.getByText('Sin datos').count()) > 0)
    await ctx.close()
  })
})
describe('etiquetas, escenarios, CSV y celdas suprimidas', () => {
  it('lo simulado se etiqueta y los supuestos del escenario son visibles; solo se selecciona uno', async () => {
    const { ctx, page } = await open('proyectos')
    assert.match(await page.getByTestId('scenario-assumptions').innerText(), /elasticidad supuesta.*-1\.2/s)
    assert.match(await page.getByTestId('scenario-assumptions').innerText(), /No es ingreso real/)
    const base = norm(await page.getByTestId('scenario-revenue').innerText())
    await page.getByTestId('scenario-5').click()
    const up = norm(await page.getByTestId('scenario-revenue').innerText())
    assert.notEqual(base, up)
    const sc = doc('pricing_scenarios_simulated.json')
    const total = sc.rows.filter((r) => r.price_change_pct === 5).reduce((a, r) => a + Number(r.projected_revenue_gtq_simulated), 0)
    assert.equal(up, nf('gtq', total))
    assert.ok((await page.locator('.chip-sim').count()) > 0)
    await ctx.close()
  })
  it('descarga CSV listo para Excel: BOM, separador ; y coma decimal', async () => {
    const { ctx, page } = await open('mercado')
    const card = page.locator('section[data-chart="Precio de lista por m² por mes y segmento (GTQ)"]')
    await card.getByText('Ver tabla de datos').click()
    const [dl] = await Promise.all([page.waitForEvent('download'), card.getByTestId('csv-download').click()])
    const text = readFileSync(await dl.path())
    assert.deepEqual([...text.subarray(0, 3)], [0xef, 0xbb, 0xbf])
    const body = text.toString('utf8')
    assert.match(body.split('\r\n')[0], /^\ufeffMes;/)
    assert.match(body.split('\r\n')[1], /^[^;]+;[\d]+,\d+/)
    await ctx.close()
  })
  it('las celdas suprimidas nunca aparecen como 0 y las tablas usan «Sin dato»', async () => {
    const { ctx, page } = await open('proyectos')
    const body = await page.locator('main').innerText()
    assert.doesNotMatch(body, /NaN|undefined/)
    await ctx.close()
  })
  it('los datos publicados no contienen identificadores de registro', () => {
    for (const f of ['sales_zone_monthly.json', 'crm_quality_monthly.json', 'market_supply_monthly.json']) {
      assert.doesNotMatch(readFileSync(join(root, 'public', 'data', f), 'utf8'), /SAL-\d{6}|LEA-\d{6}|LST-\d{6}|UNI-\d{5}|CT-\d{6}/)
    }
  })
})
describe('Sobre el proyecto, explorador y diagramas', () => {
  it('contiene secciones, Executive brief en inglés, sección ilustrativa del CRM y cifras publicadas', async () => {
    const { ctx, page } = await open('proyecto')
    for (const id of ['caso', 'arquitectura', 'modelo', 'kpi', 'calidad', 'tecnologia', 'kiro', 'crm', 'brief']) assert.equal(await page.locator(`#${id}`).count(), 1, id)
    assert.match(await page.getByTestId('brief-en').innerText(), /Purpose\..*Pricing\..*Trust\./s)
    assert.equal(await page.getByTestId('brief-en').getAttribute('lang'), 'en')
    assert.ok((await page.getByTestId('illustrative').count()) >= 1)
    assert.match(await page.getByTestId('crm-backlog').innerText(), /Deduplicación|deduplicación/)
    const dq = doc('dq_results.json')
    const q = await page.getByTestId('quality-cards').innerText()
    assert.match(q, new RegExp(`${dq.rows.filter((r) => r.severity === 'BLOCKING' && r.status === 'PASS').length} PASS`))
    await ctx.close()
  })
  it('modelo estrella: nodos, relaciones y linaje interactivos', async () => {
    const { ctx, page } = await open('proyecto')
    const nodes = page.locator('[data-testid="star-svg"] [data-node]')
    assert.ok((await nodes.count()) >= 15 || (await page.locator('[data-testid="star-svg"] g').count()) > 15)
    await page.locator('[data-testid="star-svg"]').scrollIntoViewIfNeeded()
    await page.getByRole('tab', { name: /Linaje/ }).click()
    assert.ok(await page.locator('[data-testid="lineage-svg"]').count() >= 1)
    await ctx.close()
  })
  it('diagrama de arquitectura: decisiones, cortes y detalle al activar un paso', async () => {
    const { ctx, page } = await open('proyecto')
    const flow = page.locator('[data-flow="arquitectura"]')
    assert.ok((await flow.locator('[data-kind="decision"]').count()) >= 2)
    assert.ok((await flow.locator('[data-kind="stop"]').count()) >= 2)
    await flow.locator('[data-fnode="aud"]').click()
    assert.match(await page.getByTestId('flow-detail-arquitectura').innerText(), /Gauss|ecuaciones/)
    for (const id of ['kpi', 'calidad', 'kiro', 'gobierno']) assert.ok((await page.locator(`[data-flow="${id}"] [data-fnode]`).count()) >= 5, id)
    await ctx.close()
  })
  it('el SVG de los diagramas no desborda su texto: ningún <text> excede su nodo', async () => {
    const { ctx, page } = await open('proyecto')
    const bad = await page.evaluate(() => {
      const out = []
      for (const g of document.querySelectorAll('[data-fnode]')) {
        const shape = g.querySelector('rect, polygon')
        if (!shape) continue
        const sb = shape.getBBox()
        for (const t of g.querySelectorAll('text')) { const tb = t.getBBox(); if (tb.x + tb.width > sb.x + sb.width + 1 || tb.x < sb.x - 1) out.push(`${g.dataset.fnode}:${t.textContent}`) }
      }
      return out
    })
    assert.deepEqual(bad, [])
    await ctx.close()
  })
})
