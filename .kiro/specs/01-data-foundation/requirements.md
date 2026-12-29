# Spec 01-data-foundation: Requisitos (EARS)

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso. Caso conceptual; no describe la organización real.

Notación: `WHEN <evento>, THE SYSTEM SHALL <respuesta>` / `THE SYSTEM SHALL ...` / `IF <condición>, THEN THE SYSTEM SHALL ...`. Cada criterio nombra su verificación (`pytest`, `e2e`).

## R1 Generación sintética determinista
- R1.1 THE SYSTEM SHALL generar 14 CSV en `data/raw/` con BOM UTF-8 desde una semilla fija. Verif: `tests/test_synth.py` (mismos bytes en dos ejecuciones).
- R1.2 THE SYSTEM SHALL cubrir 36 meses (2022-01 a 2024-12) con eventos en cada hecho mensual. Verif: `DQ-COV-*`.
- R1.3 THE SYSTEM SHALL inyectar anomalías con conteo exacto por tipo (5 tipos por tabla como máximo, cada tipo 2 % de la tabla o menos) en registros disjuntos, y registrarlas en `_synth_manifest.json`. Verif: el conteo de `dq_exceptions` por `rule_id` = conteo del manifiesto.
- R1.4 THE SYSTEM SHALL NOT incluir datos personales, nombres reales de empresas, proyectos o precios reales. Verif: `test_repo_hygiene`.

## R2 Ingesta y staging
- R2.1 WHEN se ingiere un CSV, THE SYSTEM SHALL tolerar el BOM, validar encabezados exactos, conteos y SHA-256. Verif: `test_ingestion_staging`.
- R2.2 THE SYSTEM SHALL cargar todo como VARCHAR y tipar de forma estricta en `stg_*`, con `is_valid` y `dq_issue`, sin eliminar filas. Verif: conteo csv = raw = stg.
- R2.3 IF falta un archivo o un encabezado difiere, THEN THE SYSTEM SHALL salir con `ExitCode.SOURCES` sin publicar.

## R3 Calidad de datos
- R3.1 THE SYSTEM SHALL escribir una fila por registro afectado en `dq_exceptions` y un PASS/FAIL por regla en `dq_results`.
- R3.2 THE SYSTEM SHALL separar reglas BLOCKING de WARNING (umbral 2 %). WHEN una regla BLOCKING falla, THE SYSTEM SHALL NOT publicar JSON.
- R3.3 THE SYSTEM SHALL invalidar en cascada por etapas a los hijos cuyo padre existe pero es inválido. Verif: `DQ-FKM-*` sin huérfanos en marts.
- R3.4 THE SYSTEM SHALL coincidir fila a fila con un oráculo Python independiente. Verif: `test_dq`.

## R4 Modelo dimensional
- R4.1 THE SYSTEM SHALL construir `dim_date`, `dim_zone`, `dim_project`, `dim_typology`, `dim_competitor`, `dim_channel`, `dim_source`, `dim_unit` y los hechos listados en `tech.md`, cada uno con `-- GRAIN:`.
- R4.2 THE SYSTEM SHALL NOT unir hechos con hechos. Verif: `test_sql_static`.
- R4.3 THE SYSTEM SHALL tener PK única y FK resueltas en cada mart. Verif: `DQ-MART-*`, `DQ-FKM-*`.

## R5 Capa semántica y KPIs
- R5.1 THE SYSTEM SHALL exponer cada KPI desde una vista `sem_*` documentada en `docs/kpi_dictionary.md` con fórmula, numerador, denominador, grano, tiempo, unidad y limitaciones. Verif: `test_kpi_dictionary`.
- R5.2 THE SYSTEM SHALL calcular precio por m² como Σ precio / Σ m² (nunca promedio de promedios) y descuento como 1 − Σ cierre / Σ lista vigente.
- R5.3 THE SYSTEM SHALL tratar `unit_status_snapshots` como no aditivo entre meses y declararlo en el contrato.
- R5.4 THE SYSTEM SHALL calcular los escenarios de precio (−10 %, −5 %, base, +5 %, +10 %) en SQL con elasticidad supuesta de `plausibility.toml`, con sufijo `_simulated`.
- R5.5 IF un denominador es 0, THEN THE SYSTEM SHALL devolver tasa nula.
- R5.6 Verif de valores: `test_semantic` recalcula cada KPI desde los CSV con código independiente, más bordes (denominador 0, mes sin datos, celda pequeña).

## R6 Exportación JSON y privacidad
- R6.1 THE SYSTEM SHALL exportar un JSON por contrato (hasta 3 dimensiones) con `columns`, `ratios` (numerador/denominador), `snapshot_columns`, `filters`, `warnings`, `suppressed_cell_count`.
- R6.2 THE SYSTEM SHALL suprimir celdas con menos de 10 registros, con fila "Otros" y supresión complementaria, y NOT incluir identificadores ni atributos por registro. Verif: `test_privacy`.
- R6.3 THE SYSTEM SHALL auditar entre archivos con Gauss-Jordan; WHEN una celda suprimida es recuperable, THE SYSTEM SHALL bloquear (`ExitCode.AUDIT_FAIL`). Verif: `test_audit_canary` (canarios sintéticos y uno sobre datos reales).
- R6.4 THE SYSTEM SHALL exportar a carpeta temporal y publicar por intercambio con reversión. Verif: `test_build` (build fallido no cambia lo publicado).
- R6.5 WHEN se reconstruye desde cero, THE SYSTEM SHALL producir el mismo `content_sha256` (sin `generated_at`).
- R6.6 THE SYSTEM SHALL generar `docs/json_contracts.md` desde el código y fallar una prueba si se desvía.

## R7 Frontend (spec posterior, resumido)
Estados carga/vacío/error con reintento, "Suprimido", filtros funcionales, descarga CSV es-GT, disclaimer en móvil, logo con respaldo, sin solicitudes a terceros. Verif: E2E.

## R8 Códigos de salida
`0` OK, `2` fuentes, `3` SQL, `4` integridad de ingesta, `5` síntesis, `6` exportación inválida, `8` BLOCKING, `9` auditoría, `1` interno.
