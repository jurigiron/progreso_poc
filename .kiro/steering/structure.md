---
inclusion: always
---
# Real Estate Market Intelligence: Estructura del repositorio

```
progreso_poc/
├── .kiro/{steering,specs}/
├── data/{raw,processed,exports}/     # processed ignorado por git
├── sql/
│   ├── staging/                      # stg_*
│   ├── marts/                        # dim_* y fct_*
│   └── semantic/{market,projects,crm,metadata}/   # sem_*
├── pipeline/                         # build, ingest, dq, contracts, export_json, export_validate, audit, model_meta, config
│   └── synth/                        # generador determinista
├── tests/
├── docs/
├── frontend/                         # React + TS + Vite + Tailwind + Recharts + Lucide
│   └── public/{data,brand}/
└── README.md, README_DICCIONARIO.md
```
Crear carpetas solo cuando se necesiten. Sin andamiaje vacío.

## Nombres
### SQL
- `snake_case`, inglés, singular en dimensiones. Prefijos `stg_`, `dim_`, `fct_`, `sem_`.
- Un objeto por archivo, con prefijo numérico de orden y comentario `-- GRAIN:` (excepción documentada: archivos de macros).
- Moneda `_gtq`, superficie `_m2`, fechas `_date`, meses `_month`, tasas `_rate`, conteos `_count`, sumas `_sum`.
- **Todo resultado de modelo o escenario lleva `_simulated`** (incluidos sus conteos): `demand_index_sum_simulated`, `projected_revenue_gtq_simulated`.
- Ninguna columna usa lenguaje de ingreso real (`revenue`, `income`, `profit`, `margin`) salvo escenarios con `projected` y `simulated`.
- Llaves: `<entidad>_id`.
### Python
`snake_case`, clases `PascalCase`, type hints.
### React / TypeScript
Componentes `PascalCase`, hooks `useXxx`, utilidades `camelCase`. Carpetas `components/`, `views/`, `hooks/`, `lib/`, `theme/`. Etiquetas de interfaz en español en `lib/labels.ts`. Colores solo desde tokens.

## Responsabilidades
- **SQL:** toda la lógica de negocio y KPIs.
- **Pipeline Python:** orquesta SQL, ejecuta DQ, exporta y valida. Sin cálculo de KPIs.
- **Frontend:** formato, filtros, visualización; tasas recalculadas sumando componentes.

## Documentación
`README.md` (disclaimer, crédito, comandos), `docs/kpi_dictionary.md`, `docs/assumptions_limitations.md`, `docs/json_contracts.md` (generado desde el código), `docs/frontend.md`, `docs/deployment.md`, `docs/deployment_readiness.md` (READY o BLOCKED con evidencia).
