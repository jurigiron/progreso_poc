# Spec 01-data-foundation: Diseño

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso.

## Fuentes (14 CSV, BOM UTF-8)
| CSV | PK | Descripción |
|---|---|---|
| zones | zone_id | Zona y municipio (geografía genérica) |
| projects | project_id | Proyecto propio ficticio: segmento, zona, lanzamiento, entrega, estado |
| typologies | typology_id | Tipología por proyecto, m², recámaras (opcional) |
| price_list | price_list_id | Versiones de precio de lista con vigencia (`valid_to` nulo = vigente) |
| units | unit_id | Inventario por unidad (tipología, nivel) |
| unit_status_snapshots | snapshot_id | Estado de cierre de mes por unidad |
| sales | sale_id | Venta (reserva) de una unidad: precio de cierre, fecha de escritura opcional |
| competitors | competitor_id | Competidores ficticios |
| market_sources | source_id | Fuentes ficticias: frecuencia, última actualización, confiabilidad A/B/C |
| market_listings | listing_id | Oferta observada de la competencia |
| demand_signals | signal_id | Índice mensual **simulado** por zona y segmento |
| channels | channel_id | Canal de captación CRM, `is_digital` |
| leads | lead_id | Lead sin datos personales (rango de presupuesto, zona y segmento de interés, `contact_token` sintético para duplicados) |
| crm_stage_events | event_id | Cambio de etapa; `loss_reason` solo en `perdido` |

## Decisiones de definición (valores por defecto)
- Snapshot del mes M = estado al cierre del último día de M. Disponibles al inicio de M = disponibles del snapshot M−1.
- Venta = reserva (`sale_date`). `deed_date` (escritura) es opcional. Se cuenta una venta por unidad.
- Estado de unidad en el snapshot: `disponible` antes de la reserva, `reservada` desde la reserva hasta la escritura, `vendida` desde la escritura, `entregada` desde la entrega del proyecto si ya está escriturada. El oráculo de DQ verifica que ninguna unidad vendida aparezca disponible después de su reserva (informativo).
- Descuento implícito = 1 − precio de cierre / precio de lista vigente a `sale_date` (`valid_from <= sale_date` y `valid_to` nulo o `>= sale_date`).
- El CRM no concilia con `sales` (sin clave compartida, por privacidad): se reporta una conciliación informativa de volúmenes.
- Contratos de CRM por cohorte del mes de creación del lead. Etapas secuenciales: nuevo, contactado, visita, propuesta, reserva, escritura; `perdido` termina el recorrido.
- Elasticidad supuesta de precio: −1.2 (simulada), horizonte 12 meses, venta esperada = min(1, ritmo base × horizonte × (1+Δ)^elasticidad / disponibles).
- Absorción y snapshots: ver `analytics-standards.md`.
- Supresión: min 10. Archivos de metadatos, fuentes, índice de demanda simulado y escenarios son agregados sin personas y se exportan sin supresión (`exempt`), documentado en `assumptions_limitations.md`.

## Marts
`dim_date`, `dim_zone`, `dim_project`, `dim_typology`, `dim_competitor`, `dim_channel`, `dim_source`, `dim_unit`; hechos `fct_price_list`, `fct_unit_status_snapshot`, `fct_sales`, `fct_market_listing`, `fct_demand_signal`, `fct_lead`, `fct_crm_stage_event`.

## Capa semántica y contratos (grano → archivo JSON)
| Dominio | Archivo | Grano | Base de supresión |
|---|---|---|---|
| market | market_supply_monthly | mes, zona, segmento | listados activos |
| market | market_competitors_monthly | mes, competidor, segmento | listados activos |
| market | own_offer_monthly | mes, zona, segmento | unidades disponibles |
| market | demand_signals_simulated_monthly | mes, zona, segmento | exento |
| market | market_sources | fuente | exento |
| projects | inventory_monthly | mes, segmento, estado | unidades |
| projects | inventory_by_project_monthly | mes, proyecto, estado | unidades |
| projects | sales_segment_monthly | mes, segmento | ventas |
| projects | sales_zone_monthly | mes, zona | ventas |
| projects | project_summary | proyecto | exento |
| projects | typology_summary | tipología | exento |
| projects | pricing_scenarios_simulated | proyecto, escenario | exento |
| crm | crm_funnel_channel_monthly | mes de lead, canal, segmento | leads |
| crm | crm_funnel_zone_monthly | mes de lead, zona | leads |
| crm | crm_loss_reasons_monthly | mes de lead, motivo | perdidos |
| crm | crm_quality_monthly | mes de lead, canal | leads |
| metadata | dq_results, dq_metrics, dq_exception_counts, filter_options | | exento |

## Pipeline
`ingest.land_raw` → `sql/staging` → `dq.run_dq` (cascada y oráculo) → `sql/marts` → `dq.run_mart_checks` → `sql/semantic` → `export_json.build_all` → `export_validate` → `audit.run` → publicación atómica a `data/exports/` (y copia a `frontend/public/data/` con `scripts/sync-data.mjs`).

## Riesgos
- Mucha supresión en celdas pequeñas: se eligieron granos con bases ≥ 10 en su mayoría; lo restante cae en "Otros".
- La auditoría puede encontrar fugas por identidades entre archivos: se declaran las identidades y se ajustan los granos hasta que pase.
