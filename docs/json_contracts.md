# Contratos JSON

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso. por Ricardo Girón. POC para Coordinador de Inteligencia de Negocio.

Generado con `python -m pipeline.contracts` desde `pipeline/contracts.py`. No editar a mano.

Cada archivo de `data/exports/` es un JSON estático pre-agregado desde una vista `sem_*`. Estructura común: `schema_version`, `file`, `source_view`, `generated_at`, `synthetic`, `disclaimer`, `period`, `grain`, `min_cell_size`, `small_sample_threshold`, `small_sample_on`, `columns`, `ratios`, `filters`, `warnings`, `suppressed_cell_count`, `rows`.

Cada fila lleva además `suppressed` (celda con menos de 10 registros: medidas nulas, mostrar "Suprimido"), `is_other_bucket` (fila "Otros": dimensión de categoría `__other__`, tasas nulas, recalcular desde componentes) y `small_sample` (denominador menor que 30; nulo si la celda está suprimida). Las tasas se recalculan en el frontend sumando componentes (`ratios`): nunca se promedian porcentajes. Tasa nula = denominador 0 ("Sin dato").

No hay identificadores ni atributos por registro. El resto de los archivos (`dq_*`, `filter_options`) son metadatos exentos de supresión.

| Archivo | Vista fuente | Grano | Medidas aditivas | Snapshot (no se suman entre meses) | Tasas (numerador / denominador) | Base de supresión | Filtros que aplican | No aplican |
|---|---|---|---|---|---|---|---|---|
| `market_supply_monthly.json` | `sem_market_supply_monthly` | `market_month`, `zone_id`, `segment` | `active_listings_count`, `list_price_sum_gtq`, `area_sum_m2`, `new_listings_count`, `withdrawn_listings_count`, `days_on_market_sum` | `active_listings_count`, `list_price_sum_gtq`, `area_sum_m2` | `price_per_m2_gtq` = (`list_price_sum_gtq`) / `area_sum_m2`; `average_days_on_market` = (`days_on_market_sum`) / `withdrawn_listings_count` | `active_listings_count` | month, zone, segment | project, channel, competitor |
| `market_competitors_monthly.json` | `sem_market_competitors_monthly` | `market_month`, `competitor_id`, `segment` | `active_listings_count`, `list_price_sum_gtq`, `area_sum_m2` | `active_listings_count`, `list_price_sum_gtq`, `area_sum_m2` | `price_per_m2_gtq` = (`list_price_sum_gtq`) / `area_sum_m2` | `active_listings_count` | month, competitor, segment | zone, project, channel |
| `own_offer_monthly.json` | `sem_own_offer_monthly` | `snapshot_month`, `zone_id`, `segment` | `available_units_count`, `available_list_price_sum_gtq`, `available_area_sum_m2` | `available_units_count`, `available_list_price_sum_gtq`, `available_area_sum_m2` | `own_price_per_m2_gtq` = (`available_list_price_sum_gtq`) / `available_area_sum_m2` | `available_units_count` | month, zone, segment | project, channel, competitor |
| `demand_signals_simulated_monthly.json` | `sem_demand_signals_simulated_monthly` | `signal_month`, `zone_id`, `segment` | `demand_index_sum_simulated`, `demand_index_count_simulated` | - | `average_demand_index_simulated` = (`demand_index_sum_simulated`) / `demand_index_count_simulated` | exento | month, zone, segment | project, channel, competitor |
| `market_sources.json` | `sem_market_sources` | `source_id` | `active_listings_count`, `zones_covered_count`, `zones_total_count`, `days_since_update`, `update_frequency_days` | - | `freshness_ratio` = (`days_since_update`) / `update_frequency_days` | exento | - | month, zone, segment, project, channel, competitor |
| `inventory_monthly.json` | `sem_inventory_monthly` | `snapshot_month`, `segment` | `units_count`, `available_units_count`, `reserved_units_count`, `sold_units_count`, `delivered_units_count` | `units_count`, `available_units_count`, `reserved_units_count`, `sold_units_count`, `delivered_units_count` | - | `units_count` | month, segment | zone, project, channel, competitor |
| `inventory_by_project_monthly.json` | `sem_inventory_by_project_monthly` | `snapshot_month`, `project_id` | `units_count`, `available_units_count`, `reserved_units_count`, `sold_units_count`, `delivered_units_count` | `units_count`, `available_units_count`, `reserved_units_count`, `sold_units_count`, `delivered_units_count` | - | `units_count` | month, project | zone, segment, channel, competitor |
| `sales_segment_monthly.json` | `sem_sales_segment_monthly` | `sale_month`, `segment` | `sales_count`, `closing_price_sum_gtq`, `list_price_sum_gtq`, `area_sum_m2`, `opening_available_units_count` | `opening_available_units_count` | `absorption_rate` = (`sales_count`) / `opening_available_units_count`; `average_discount_rate` = (`list_price_sum_gtq` + -`closing_price_sum_gtq`) / `list_price_sum_gtq` | `sales_count` | month, segment | zone, project, channel, competitor |
| `sales_zone_monthly.json` | `sem_sales_zone_monthly` | `sale_month`, `zone_id` | `sales_count`, `closing_price_sum_gtq`, `list_price_sum_gtq`, `area_sum_m2` | - | `average_discount_rate` = (`list_price_sum_gtq` + -`closing_price_sum_gtq`) / `list_price_sum_gtq` | `sales_count` | month, zone | segment, project, channel, competitor |
| `project_summary.json` | `sem_project_summary` | `project_id` | `units_total_count`, `available_units_count`, `sales_count`, `closing_price_sum_gtq`, `list_price_sum_gtq`, `sales_last_window_count`, `active_months_count` | `available_units_count` | `sell_through_rate` = (`sales_count`) / `units_total_count`; `sales_velocity` = (`sales_count`) / `active_months_count`; `months_of_inventory` = (`available_units_count`) x 6 / `sales_last_window_count`; `average_discount_rate` = (`list_price_sum_gtq` + -`closing_price_sum_gtq`) / `list_price_sum_gtq` | `units_total_count` | project, segment, zone | month, channel, competitor |
| `typology_summary.json` | `sem_typology_summary` | `typology_id` | `units_total_count`, `available_units_count` | `available_units_count` | - | exento | project, segment | month, zone, channel, competitor |
| `pricing_scenarios_simulated.json` | `sem_pricing_scenarios_simulated` | `project_id`, `price_change_pct` | `available_units_count`, `available_list_price_sum_gtq`, `sales_last_window_count`, `projected_units_sold_simulated`, `projected_revenue_gtq_simulated` | `available_units_count`, `available_list_price_sum_gtq` | - | exento | project | month, zone, segment, channel, competitor |
| `crm_funnel_channel_monthly.json` | `sem_crm_funnel_channel_monthly` | `lead_month`, `channel_id`, `segment` | `leads_count`, `contacted_count`, `visit_count`, `proposal_count`, `reservation_count`, `deed_count`, `lost_count`, `lead_to_reservation_days_sum`, `lead_to_reservation_days_count` | - | `contact_rate` = (`contacted_count`) / `leads_count`; `visit_rate` = (`visit_count`) / `contacted_count`; `proposal_rate` = (`proposal_count`) / `visit_count`; `reservation_rate` = (`reservation_count`) / `proposal_count`; `deed_rate` = (`deed_count`) / `reservation_count`; `global_reservation_rate` = (`reservation_count`) / `leads_count`; `lost_rate` = (`lost_count`) / `leads_count`; `average_lead_to_reservation_days` = (`lead_to_reservation_days_sum`) / `lead_to_reservation_days_count` | `leads_count` | month, channel, channel_group, segment | zone, project, competitor |
| `crm_funnel_zone_monthly.json` | `sem_crm_funnel_zone_monthly` | `lead_month`, `zone_id` | `leads_count`, `contacted_count`, `visit_count`, `proposal_count`, `reservation_count`, `deed_count`, `lost_count` | - | `contact_rate` = (`contacted_count`) / `leads_count`; `visit_rate` = (`visit_count`) / `contacted_count`; `proposal_rate` = (`proposal_count`) / `visit_count`; `reservation_rate` = (`reservation_count`) / `proposal_count`; `deed_rate` = (`deed_count`) / `reservation_count`; `global_reservation_rate` = (`reservation_count`) / `leads_count`; `lost_rate` = (`lost_count`) / `leads_count` | `leads_count` | month, zone | segment, project, channel, competitor |
| `crm_loss_reasons_monthly.json` | `sem_crm_loss_reasons_monthly` | `lead_month`, `loss_reason` | `lost_count` | - | - | `lost_count` | month | zone, segment, project, channel, competitor |
| `crm_quality_monthly.json` | `sem_crm_quality_monthly` | `lead_month`, `channel_id` | `leads_count`, `complete_leads_count`, `duplicate_leads_count` | - | `complete_rate` = (`complete_leads_count`) / `leads_count`; `duplicate_rate` = (`duplicate_leads_count`) / `leads_count` | `leads_count` | month, channel, channel_group | zone, segment, project, competitor |
| `crm_activity_monthly.json` | `sem_crm_activity_monthly` | `event_month`, `stage` | `events_count`, `days_in_stage_sum`, `days_in_stage_count` | - | `average_days_in_stage` = (`days_in_stage_sum`) / `days_in_stage_count` | `events_count` | month | zone, segment, project, channel, competitor |
| `filter_options.json` | `sem_filter_options` | `filter_name`, `filter_value` | - | - | - | exento | - | - |
| `dq_results.json` | `sem_dq_results` | `rule_id` | - | - | - | exento | - | - |
| `dq_metrics.json` | `sem_dq_metrics` | `metric_id` | - | - | - | exento | - | - |
| `dq_exception_counts.json` | `sem_dq_exception_counts` | `rule_id`, `column_name` | - | - | - | exento | - | - |

`manifest.json` lista los archivos con `sha256`, `content_sha256` (sin `generated_at`), filas, celdas suprimidas, conteos de fuente, resumen de calidad y parámetros de supresión.

## Advertencias por archivo

- `market_supply_monthly.json`: `WARN_LIST_NOT_CLOSING`; `WARN_SNAPSHOT`; `WARN_PPM2`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `market_competitors_monthly.json`: `WARN_LIST_NOT_CLOSING`; `WARN_SNAPSHOT`; `WARN_PPM2`; `WARN_ONE_DIMENSION`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `own_offer_monthly.json`: `WARN_LIST_NOT_CLOSING`; `WARN_SNAPSHOT`; `WARN_PPM2`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `demand_signals_simulated_monthly.json`: `WARN_SIMULATED`; `WARN_EXEMPT`; `WARN_VALIDITY`
- `market_sources.json`: `WARN_FRESHNESS`; `WARN_EXEMPT`; `WARN_VALIDITY`
- `inventory_monthly.json`: `WARN_SNAPSHOT`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `inventory_by_project_monthly.json`: `WARN_SNAPSHOT`; `WARN_ONE_DIMENSION`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `sales_segment_monthly.json`: `WARN_LIST_NOT_CLOSING`; `WARN_DISCOUNT`; `WARN_ABSORPTION`; `WARN_SNAPSHOT`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `sales_zone_monthly.json`: `WARN_LIST_NOT_CLOSING`; `WARN_DISCOUNT`; `WARN_ONE_DIMENSION`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `project_summary.json`: `WARN_PERIOD_VIEW`; `WARN_LIST_NOT_CLOSING`; `WARN_DISCOUNT`; `WARN_SNAPSHOT`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `typology_summary.json`: `WARN_PERIOD_VIEW`; `WARN_LIST_NOT_CLOSING`; `WARN_SNAPSHOT`; `WARN_EXEMPT`; `WARN_VALIDITY`
- `pricing_scenarios_simulated.json`: `WARN_SIMULATED`; `WARN_SCENARIO`; `WARN_LIST_NOT_CLOSING`; `WARN_PERIOD_VIEW`; `WARN_EXEMPT`; `WARN_VALIDITY`
- `crm_funnel_channel_monthly.json`: `WARN_COHORT`; `WARN_CRM_NO_RECON`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `crm_funnel_zone_monthly.json`: `WARN_COHORT`; `WARN_CRM_NO_RECON`; `WARN_ONE_DIMENSION`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `crm_loss_reasons_monthly.json`: `WARN_COHORT`; `WARN_ONE_DIMENSION`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `crm_quality_monthly.json`: `WARN_COHORT`; `WARN_ONE_DIMENSION`; `WARN_VALIDITY`; `WARN_SUPPRESSION`
- `crm_activity_monthly.json`: `WARN_ONE_DIMENSION`; `WARN_VALIDITY`; `WARN_SUPPRESSION`

## Textos de advertencia

- `WARN_LIST_NOT_CLOSING`: Precio de lista no es precio de cierre. Los listados y las listas de precio propias son precios publicados.
- `WARN_DISCOUNT`: El descuento compara el precio de cierre con el precio de lista vigente en la fecha de venta, sobre las mismas ventas.
- `WARN_SNAPSHOT`: Las columnas snapshot son el estado al cierre de cada mes y nunca se suman entre meses: use un mes, la serie por mes o el último mes.
- `WARN_SIMULATED`: Resultado simulado: proviene de un generador sintético o de un escenario con supuestos, no de mediciones reales.
- `WARN_SCENARIO`: Escenario simulado a precio de lista, con elasticidad supuesta. No es ingreso real ni rentabilidad: no hay costos ni márgenes.
- `WARN_ABSORPTION`: Absorción = ventas del mes / disponibles al inicio del mes. Es nula en el mes de lanzamiento (denominador 0).
- `WARN_PPM2`: Precio por m² = Σ precio de lista / Σ m². Con menos de 30 listados la cifra es frágil (muestra pequeña).
- `WARN_PERIOD_VIEW`: Vista de todo el periodo: el filtro de mes no aplica.
- `WARN_COHORT`: Cohorte por mes de creación del lead. Cada etapa cuenta leads que alcanzaron el hito; los leads recientes pueden seguir abiertos.
- `WARN_CRM_NO_RECON`: El CRM y el registro de ventas no comparten llave: sus volúmenes no se concilian y se reportan por separado.
- `WARN_FRESHNESS`: Frescura = días desde la última actualización / frecuencia esperada, a la fecha de corte del dataset. Mayor que 1 = vencida.
- `WARN_ONE_DIMENSION`: Esta vista admite un subconjunto de filtros. Los demás no aplican.
- `WARN_SUPPRESSION`: Las celdas con menos de 10 registros se suprimen y se agrupan en 'Otros'. Las celdas suprimidas no se suman.
- `WARN_VALIDITY`: Los registros inválidos se excluyen y se informan en las reglas de calidad de datos.
- `WARN_EXEMPT`: Agregado sin personas (catálogo, fuente o índice simulado): se publica sin supresión.
