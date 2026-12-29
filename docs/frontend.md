# Frontend

> Datos sintéticos — Proyecto conceptual no oficial de BAC. por Ricardo Girón. POC para Subgerente de Estrategia y Analytics.

React + TypeScript + Vite + Tailwind CSS + Recharts + Lucide. Solo consume JSON estático de `/data` (copiado desde `data/exports/` por `scripts/sync-data.mjs`). No consulta DuckDB ni calcula KPIs: suma componentes exportados y recalcula tasas.

## Estructura
- `src/lib/`: `types` (contrato JSON), `data` (carga y validación mínima), `aggregate` (filtros, sumas, tasas desde componentes), `chartData`, `format` (es-GT, GTQ, «Sin dato»/«Suprimido»), `router`.
- `src/hooks/`: `useDocs` (carga con reintento), `useFilters` (contexto de filtros y opciones desde `filter_options.json`).
- `src/components/`: `Layout` (aviso sintético fijo, crédito, navegación, pie), `FilterBar`, `Kpi`, `ChartCard` (fuente, fórmula, filtros que no aplican, celdas suprimidas, tabla de datos), `States`, `charts`.
- `src/views/`: `Executive`, `Channels`, `Nbo`, `Experience`, `About`.

## Explorador del modelo (Sobre el proyecto)
`src/views/ModelExplorer.tsx` dibuja la constelación de hechos y dimensiones (con relaciones, grano, llave, origen, conteos CSV → mart y vistas que los usan) y el linaje CSV → mart → vista semántica → JSON, con resaltado del recorrido completo. Es interactivo con ratón y teclado y filtra por dominio. Sus datos salen de `src/lib/model.json`, generado por `python -m pipeline.model_meta` desde el SQL y la base real. Una prueba verifica que está al día; los conteos se leen de `dq_results.json`.

## Diagramas de flujo (Sobre el proyecto)
`components/FlowChart.tsx` dibuja diagramas de flujo en SVG (pasos, decisiones, cortes por error, bucles y flechas animadas) y `views/Flows.tsx` define cinco: arquitectura, NPS de punta a punta, validación de un registro, trabajo con Kiro y ciclo de gobierno de un KPI. Son interactivos (cursor, clic y teclado): al seleccionar un paso se resaltan sus conexiones y se muestra su detalle. Cada sección conserva una alternativa en lista dentro de un desplegable.

## Reglas de la interfaz
- Aviso «Datos sintéticos — Proyecto conceptual no oficial de BAC» en una barra fija (también en móvil) y en el pie. Crédito «por Ricardo Girón» y «POC para Subgerente de Estrategia y Analytics» en el encabezado.
- Filtros: rango de meses, grupo de canal, canal, segmento y producto. Cada gráfico admite las dimensiones de su vista y muestra «No aplica a este gráfico» para las demás.
- Tasas: se suman numerador y denominador de las celdas visibles y se divide; nunca se promedian porcentajes. Denominador 0 es «Sin dato».
- Celdas suprimidas (menos de 10 registros): no se suman. Se informan con su conteo y, si una categoría entera está suprimida, aparece como «Suprimido», nunca como 0. La fila «Otros» sí se suma.
- Salidas simuladas (sentimiento, silencio, propensión, lift) llevan la etiqueta «simulado».
- Estados de carga, vacío y error con reintento en cada KPI y gráfico.
- Sin recursos de terceros. CSP restrictiva en `vercel.json`.
- Logotipo en `public/brand/logo.png` (aportado por el autor). Siempre va acompañado de la leyenda «Proyecto no oficial · sin afiliación con BAC» (`data-testid="brand-disclaimer"`), en todas las páginas y anchos, además del aviso fijo superior y el pie. Una prueba E2E verifica que el logo carga y que la leyenda está pegada a él.
- Paleta basada en el rojo del logotipo (valor estimado, tokens en `src/index.css`).

## Comandos
```bash
cd frontend
npm ci
npm run dev        # sincroniza los JSON y abre el servidor de desarrollo
npm run build      # tsc + vite build (salida en dist/)
npm run e2e        # build + pruebas E2E con navegador (Chrome del sistema vía playwright-core)
```
