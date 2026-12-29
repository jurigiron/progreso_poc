---
inclusion: always
---
# Real Estate Market Intelligence: Stack técnico y arquitectura

## Stack aprobado
| Capa | Tecnología |
|---|---|
| Motor analítico | DuckDB (archivo local `data/processed/rem_poc.duckdb`) |
| Pipeline | Python 3.12 (síntesis, ingesta, build, DQ, exportación JSON). Sin backend en runtime |
| Pruebas Python | pytest (únicas dependencias Python: `duckdb` y `pytest`) |
| Frontend | React + TypeScript + Vite |
| Estilos | Tailwind CSS |
| Gráficos | Recharts |
| Iconos | Lucide |
| Transformaciones y KPIs | SQL |
| E2E | `playwright-core` (devDependency aprobada) con el Chrome del sistema |
| Datos del dashboard | JSON estático pre-agregado, validado, exportado desde vistas `sem_` |
| Despliegue | Hosting estático en Vercel |

No agregar dependencias, frameworks ni servicios fuera de esta lista sin preguntar. Sin servicios de pago, sin APIs externas, sin terceros desde el frontend (sin CDN, fuentes ni analítica). Exportar `.xlsx` requiere dependencia: preguntar antes; se usa CSV UTF-8 con BOM.

## Capas
`raw` → `staging` → `data quality` → `marts` → `semantic` → `export JSON` → `React`

| Capa | Contenido | Ubicación |
|---|---|---|
| raw | CSV sintéticos con BOM, solo lectura | `data/raw/` |
| staging | Todo VARCHAR en carga, tipado estricto, `is_valid` / `dq_issue` | `sql/staging/` |
| data quality | `dq_results`, `dq_exceptions`, `dq_metrics`, `dq_config` | `pipeline/dq.py` |
| marts | Dimensiones conformadas y hechos | `sql/marts/` |
| semantic | Vistas `sem_*` por dominio (`market`, `projects`, `crm`, `metadata`) | `sql/semantic/<dominio>/` |
| export | JSON estático validado | `data/exports/` → `frontend/public/data/` |
| presentation | Frontend que consume solo los JSON | `frontend/` |

Cada capa lee solo de la anterior. El frontend nunca lee raw, staging, marts ni DuckDB. Sin lógica de KPIs en Python ni en React (el frontend solo suma componentes para recalcular tasas).

## Modelo dimensional (constelación)
Dimensiones conformadas: `dim_date`, `dim_zone`, `dim_project`, `dim_typology`, `dim_competitor`, `dim_channel`, `dim_source` (más `dim_unit` como dimensión degenerada de inventario).

| Hecho | Grano |
|---|---|
| `fct_unit_status_snapshot` | 1 fila por unidad y mes (estado al cierre del mes). **No aditivo entre meses** |
| `fct_sales` | 1 fila por venta (reserva de una unidad), con precio de lista vigente |
| `fct_market_listing` | 1 fila por listado observado de la competencia |
| `fct_demand_signal` | 1 fila por zona, segmento y mes (índice **simulado**) |
| `fct_lead` | 1 fila por lead |
| `fct_crm_stage_event` | 1 fila por cambio de etapa |
| `fct_price_list` | 1 fila por versión de precio de lista de una tipología (vigencia) |

## Reglas de consulta
- **Prohibido unir hechos con hechos.** Agregar cada hecho a un grano común y combinar vía dimensiones conformadas.
- Tasas: siempre numerador y denominador exportados; nula si el denominador es 0. Promedios como suma y conteo. Precio por m² = Σ precio / Σ m².
- Un snapshot se usa en un solo mes, como serie por mes, con promedio declarado o como último snapshot.

## Pipeline
- Un comando reconstruye todo: `python -m pipeline.build [--synth]`.
- Códigos de salida distintos por clase de falla (ver `pipeline/config.py::ExitCode`).
- **No publica si falla una regla BLOCKING, un contrato o la auditoría.** Exporta a carpeta temporal y publica con intercambio de carpeta con reversión. Reconstruir desde cero produce el mismo contenido (hash sin `generated_at`).
- Los JSON se versionan en `frontend/public/data/` (Vercel no ve `../data`).

## Privacidad en JSON público
Sin identificadores de registro ni atributos por registro. Supresión de celdas con menos de 10 registros, fila "Otros" y supresión complementaria. Un JSON por combinación de hasta 3 dimensiones. Auditoría Gauss-Jordan entre archivos antes de publicar, con canarios.

## Frontend
Estados de carga, vacío y error con reintento. "Suprimido", nunca 0. Filtros funcionales (mes, zona, segmento, proyecto, canal); los que una vista no admite muestran "No aplica". `vercel.json` con CSP, cabeceras y rewrite SPA que excluye `/data` y `/assets`. Root Directory `frontend`.

## Entorno
`.venv` local (no usar Python global). Verificar que cada ruta exista antes de escribir. Un solo repositorio git con commits por hito; sin push ni despliegues sin aprobación. Git local es 2.15: no usar `git init -b`; para pushes grandes `git config http.postBuffer 524288000`.
Variables de entorno con prefijo `REM_`; `.env` fuera de git. Parámetros en `pipeline/plausibility.toml`.
