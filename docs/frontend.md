# Frontend

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso. por Ricardo Girón. POC para Coordinador de Inteligencia de Negocio.

React + TypeScript + Vite + Tailwind + Recharts + Lucide. Solo lee JSON estáticos de `public/data/` (copia versionada de `data/exports/`, sincronizada con `npm run sync-data`).

## Comandos
`npm ci`, `npm run dev` (http://localhost:5173), `npm run build`, `npm run e2e` (build + pruebas con el Chrome del sistema), `node e2e/shots.mjs` (capturas a 1440 y 390 px).

## Estructura
`src/lib` (agregación, formato, CSV, etiquetas), `src/hooks` (`useDocs`, `useFilters`), `src/components` (Layout, Kpi, ChartCard, FilterBar, FlowChart), `src/views` (cinco páginas, `kpis.tsx`, `Flows.tsx`, `ModelExplorer.tsx`), `src/theme/tokens.css` (único archivo de colores).

## Reglas
- Tasas: se suman componentes y se divide; nunca se promedian porcentajes ni precios por m². Tasa nula si el denominador es 0.
- Snapshots (`snapshot_columns` de cada JSON): `series()` lanza un error si se intenta sumarlos entre meses; se usa el último mes o la serie por mes.
- Celdas suprimidas: «Suprimido», nunca 0. Filtros no admitidos por una vista: «No aplica».
- Cada gráfico tiene «Ver tabla de datos» y descarga CSV para Excel (UTF-8 con BOM, `;` y coma decimal).
- Logo: `public/brand/logo.svg` o `logo.png`; si no existen se muestra una marca neutra «REM». Siempre junto a la leyenda «Proyecto no oficial · sin afiliación con Cementos Progreso».
- Paleta estimada (no verificada contra el sitio de empleo): se cambia en `tokens.css`.
