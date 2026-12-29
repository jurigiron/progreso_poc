# Real Estate Market Intelligence

**Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso**

por Ricardo Girón · POC para Coordinador de Inteligencia de Negocio

Caso de estudio interactivo de BI sobre el mercado inmobiliario (comercio, oficinas y vivienda): oferta y precios del mercado, competencia, inventario y ventas de proyectos propios ficticios, escenarios de precio simulados y un CRM de comercialización. Es un proyecto independiente y no oficial, sin afiliación con Cementos Progreso. Es un caso conceptual: no describe la organización de la empresa ni afirma que tenga una unidad inmobiliaria. Todos los datos son sintéticos y no representan a ninguna empresa. Índice de demanda, elasticidad y proyecciones son simulados. El ingreso proyectado es un escenario, no ingreso real; no hay costos ni márgenes.

> Marca: el repositorio incluirá una marca registrada (el logo que coloque el autor en `frontend/public/brand/`). Este proyecto no tiene relación con su titular.

## Estado
Pipeline completo (generador, ingesta, staging, calidad, marts, capa semántica, exportación JSON con supresión y auditoría entre archivos). Frontend: ver `docs/frontend.md`. Despliegue: ver `docs/deployment.md` y `docs/deployment_readiness.md`.

## Requisitos
Python 3.12+ y Node 20+ (frontend).

```bash
python3.12 -m venv .venv && .venv/bin/pip install "duckdb>=1.1,<3" "pytest>=8,<10"
.venv/bin/python -m pipeline.build --synth     # genera data/raw, construye la base, valida, audita y publica data/exports
.venv/bin/python -m pipeline.build             # reconstruye desde data/raw existente
.venv/bin/python -m pipeline.model_meta        # regenera frontend/src/lib/model.json
.venv/bin/python -m pipeline.contracts         # regenera docs/json_contracts.md
.venv/bin/python -m pytest -q                  # pruebas
cd frontend && npm ci && npm run dev           # http://localhost:5173
cd frontend && npm run e2e                     # build + E2E con el Chrome del sistema
```

## Documentación
`docs/kpi_dictionary.md`, `docs/assumptions_limitations.md`, `docs/json_contracts.md`, `docs/frontend.md`, `docs/deployment.md`, `docs/deployment_readiness.md`, `README_DICCIONARIO.md`. Reglas del proyecto en `.kiro/steering/` y la especificación en `.kiro/specs/`.
