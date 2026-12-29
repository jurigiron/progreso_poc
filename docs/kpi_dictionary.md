# Diccionario de KPIs

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso. por Ricardo Girón. POC para Coordinador de Inteligencia de Negocio.

Todos los valores provienen de vistas `sem_*` calculadas sobre un dataset 100 % sintético. Ningún KPI representa desempeño real. Los hallazgos describen el generador sintético y no sustentan causalidad.

Reglas comunes:

- Las tasas se publican con numerador y denominador. El frontend recalcula sumando componentes y nunca promedia porcentajes ni precios por m². Tasa nula si el denominador es 0 (nunca 0).
- Los promedios son suma / conteo. El precio por m² es Σ precio / Σ m².
- **Precio de lista no es precio de cierre.** Solo el descuento los compara, sobre la misma población de ventas.
- Las columnas SNAPSHOT (estado al cierre de mes) nunca se suman entre meses: se usa un mes, la serie por mes, un promedio declarado o el último mes.
- Las salidas de modelos y escenarios son **simuladas** (`*_simulated`). No hay costos ni márgenes: no se calcula rentabilidad.
- Los registros inválidos (`is_valid = false`) se excluyen de todos los KPI.
- Las celdas con menos de 10 registros se suprimen en los JSON publicados (fila 'Otros').

Convención de cada entrada: **Vista fuente** y **Columnas usadas** son nombres reales de la vista.

## Mercado y competencia

### Oferta activa

- **Nombre:** Oferta activa
- **Identificador técnico:** `active_listings_count`
- **Vista fuente:** `sem_market_supply_monthly`
- **Columnas usadas:** active_listings_count
- **Fórmula:** listados publicados hasta el cierre del mes y no retirados a esa fecha
- **Numerador:** No aplica
- **Denominador:** No aplica
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** `published_date` / `withdrawn_date` (mes `market_month`)
- **Filtros:** mes, zona, segmento
- **Unidad:** conteo
- **Limitaciones:** SNAPSHOT al cierre del mes: no se suma entre meses. Es una muestra observada, no el mercado completo.

### Nuevos listados

- **Nombre:** Nuevos listados
- **Identificador técnico:** `new_listings_count`
- **Vista fuente:** `sem_market_supply_monthly`
- **Columnas usadas:** new_listings_count
- **Fórmula:** listados cuya `published_date` cae en el mes
- **Numerador:** No aplica
- **Denominador:** No aplica
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** `published_date`
- **Filtros:** mes, zona, segmento
- **Unidad:** conteo
- **Limitaciones:** Flujo del mes (sí se puede sumar entre meses). Solo hay filas para celdas con oferta activa.

### Precio por m² del mercado

- **Nombre:** Precio por m² del mercado
- **Identificador técnico:** `price_per_m2_gtq`
- **Vista fuente:** `sem_market_supply_monthly`
- **Columnas usadas:** list_price_sum_gtq, area_sum_m2
- **Fórmula:** Σ precio de lista de listados activos / Σ m² de listados activos
- **Numerador:** `list_price_sum_gtq`
- **Denominador:** `area_sum_m2`
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** cierre del mes `market_month`
- **Filtros:** mes, zona, segmento
- **Unidad:** GTQ por m²
- **Limitaciones:** Nunca promedio de promedios: el frontend suma componentes. Precio de lista publicado, no de cierre. Con menos de 30 listados se marca muestra pequeña.

### Variación mensual del precio por m²

- **Nombre:** Variación mensual del precio por m²
- **Identificador técnico:** `price_per_m2_mom_change`
- **Vista fuente:** `sem_market_supply_monthly`
- **Columnas usadas:** list_price_sum_gtq, area_sum_m2
- **Fórmula:** (precio por m² del mes / precio por m² del mes anterior) − 1, con cada precio como Σ/Σ
- **Numerador:** Σ precio / Σ m² del mes
- **Denominador:** Σ precio / Σ m² del mes anterior
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** `market_month`
- **Filtros:** mes, zona, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Se calcula en el frontend desde los componentes de dos meses; nula si falta alguno. Descriptiva, sin juicio de bueno o malo.

### Días en mercado

- **Nombre:** Días en mercado
- **Identificador técnico:** `average_days_on_market`
- **Vista fuente:** `sem_market_supply_monthly`
- **Columnas usadas:** days_on_market_sum, withdrawn_listings_count
- **Fórmula:** Σ (fecha de retiro − fecha de publicación) / listados retirados en el mes
- **Numerador:** `days_on_market_sum`
- **Denominador:** `withdrawn_listings_count`
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** mes del retiro
- **Filtros:** mes, zona, segmento
- **Unidad:** días
- **Limitaciones:** Solo listados ya retirados (sesgo hacia ciclos cortos). Nula si no hubo retiros en el mes.

### Mix de oferta por segmento y zona

- **Nombre:** Mix de oferta por segmento y zona
- **Identificador técnico:** `active_listings_share`
- **Vista fuente:** `sem_market_supply_monthly`
- **Columnas usadas:** active_listings_count
- **Fórmula:** listados activos de la celda / listados activos del mismo mes
- **Numerador:** `active_listings_count` de la celda
- **Denominador:** Σ `active_listings_count` del mes
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** cierre del mes
- **Filtros:** mes, zona, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Calculado en el frontend sumando componentes de un solo mes. Las celdas suprimidas se muestran en 'Otros'.

### Precio por m² por competidor

- **Nombre:** Precio por m² por competidor
- **Identificador técnico:** `price_per_m2_gtq`
- **Vista fuente:** `sem_market_competitors_monthly`
- **Columnas usadas:** list_price_sum_gtq, area_sum_m2
- **Fórmula:** Σ precio de lista / Σ m² de los listados activos del competidor
- **Numerador:** `list_price_sum_gtq`
- **Denominador:** `area_sum_m2`
- **Grano:** mes × competidor × segmento
- **Dimensión de tiempo:** `market_month`
- **Filtros:** mes, competidor, segmento
- **Unidad:** GTQ por m²
- **Limitaciones:** Competidores ficticios. SNAPSHOT de cierre de mes. Precio de lista.

### Frescura de la fuente

- **Nombre:** Frescura de la fuente
- **Identificador técnico:** `freshness_ratio`
- **Vista fuente:** `sem_market_sources`
- **Columnas usadas:** days_since_update, update_frequency_days
- **Fórmula:** días desde la última actualización / frecuencia esperada en días
- **Numerador:** `days_since_update`
- **Denominador:** `update_frequency_days`
- **Grano:** fuente
- **Dimensión de tiempo:** fecha de corte del dataset (2024-12-31)
- **Filtros:** No aplica
- **Unidad:** razón
- **Limitaciones:** Mayor que 1 = vencida. Depende de la fecha de corte fija del dataset sintético.

### Cobertura de fuentes

- **Nombre:** Cobertura de fuentes
- **Identificador técnico:** `source_coverage_rate`
- **Vista fuente:** `sem_market_sources`
- **Columnas usadas:** zones_covered_count, zones_total_count
- **Fórmula:** zonas con listados activos de la fuente / zonas totales
- **Numerador:** `zones_covered_count`
- **Denominador:** `zones_total_count`
- **Grano:** fuente
- **Dimensión de tiempo:** fecha de corte
- **Filtros:** No aplica
- **Unidad:** porcentaje
- **Limitaciones:** Calculado en el frontend desde componentes. Mide zonas con al menos un listado activo, no calidad del dato.

### Precio por m² de la oferta propia

- **Nombre:** Precio por m² de la oferta propia
- **Identificador técnico:** `own_price_per_m2_gtq`
- **Vista fuente:** `sem_own_offer_monthly`
- **Columnas usadas:** available_list_price_sum_gtq, available_area_sum_m2
- **Fórmula:** Σ precio de lista vigente de unidades disponibles / Σ m² de esas unidades
- **Numerador:** `available_list_price_sum_gtq`
- **Denominador:** `available_area_sum_m2`
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** cierre del mes `snapshot_month`
- **Filtros:** mes, zona, segmento
- **Unidad:** GTQ por m²
- **Limitaciones:** SNAPSHOT: no se suma entre meses. Precio de lista, no de cierre.

### Posición de precio propia frente al mercado

- **Nombre:** Posición de precio propia frente al mercado
- **Identificador técnico:** `price_position_ratio`
- **Vista fuente:** `sem_own_offer_monthly`
- **Columnas usadas:** own_price_per_m2_gtq (sem_own_offer_monthly), price_per_m2_gtq (sem_market_supply_monthly)
- **Fórmula:** precio por m² propio / precio por m² del mercado, en la misma zona, segmento y mes
- **Numerador:** Σ `available_list_price_sum_gtq` / Σ `available_area_sum_m2`
- **Denominador:** Σ `list_price_sum_gtq` / Σ `area_sum_m2`
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** cierre del mes
- **Filtros:** mes, zona, segmento
- **Unidad:** razón (1,00 = igual)
- **Limitaciones:** Se calcula en el frontend con los componentes de dos archivos agregados al mismo grano (no se unen hechos). Compara listas con listas. Nula si falta una celda (suprimida).

### Índice de demanda (simulado)

- **Nombre:** Índice de demanda (simulado)
- **Identificador técnico:** `average_demand_index_simulated`
- **Vista fuente:** `sem_demand_signals_simulated_monthly`
- **Columnas usadas:** demand_index_sum_simulated, demand_index_count_simulated
- **Fórmula:** Σ índice simulado / conteo de señales
- **Numerador:** `demand_index_sum_simulated`
- **Denominador:** `demand_index_count_simulated`
- **Grano:** mes × zona × segmento
- **Dimensión de tiempo:** `signal_month`
- **Filtros:** mes, zona, segmento
- **Unidad:** índice (base 100)
- **Limitaciones:** SIMULADO: lo produce el generador sintético; no es demanda real ni un modelo estimado.

## Inventario, ventas y pricing

### Unidades vendidas

- **Nombre:** Unidades vendidas
- **Identificador técnico:** `sales_count`
- **Vista fuente:** `sem_sales_segment_monthly`
- **Columnas usadas:** sales_count
- **Fórmula:** conteo de ventas (reservas) del mes
- **Numerador:** No aplica
- **Denominador:** No aplica
- **Grano:** mes × segmento
- **Dimensión de tiempo:** `sale_date` (mes `sale_month`)
- **Filtros:** mes, segmento
- **Unidad:** conteo
- **Limitaciones:** Venta = reserva; la escritura es opcional. La vista por zona (`sem_sales_zone_monthly`) tiene celdas más pequeñas y más supresión.

### Absorción mensual

- **Nombre:** Absorción mensual
- **Identificador técnico:** `absorption_rate`
- **Vista fuente:** `sem_sales_segment_monthly`
- **Columnas usadas:** sales_count, opening_available_units_count
- **Fórmula:** ventas del mes / unidades disponibles al inicio del mes
- **Numerador:** `sales_count`
- **Denominador:** `opening_available_units_count`
- **Grano:** mes × segmento
- **Dimensión de tiempo:** `sale_month`
- **Filtros:** mes, segmento
- **Unidad:** porcentaje mensual
- **Limitaciones:** El denominador es el snapshot de cierre del mes anterior (un solo mes). Nula en el mes de lanzamiento (denominador 0). No se promedia entre meses.

### Inventario disponible

- **Nombre:** Inventario disponible
- **Identificador técnico:** `available_units_count`
- **Vista fuente:** `sem_inventory_monthly`
- **Columnas usadas:** available_units_count
- **Fórmula:** unidades con estado 'disponible' al cierre del mes
- **Numerador:** No aplica
- **Denominador:** No aplica
- **Grano:** mes × segmento
- **Dimensión de tiempo:** `snapshot_month`
- **Filtros:** mes, segmento
- **Unidad:** conteo
- **Limitaciones:** SNAPSHOT: se muestra un mes, la serie por mes o el último mes; nunca se suma entre meses. `sem_inventory_by_project_monthly` ofrece el grano por proyecto.

### Meses de inventario

- **Nombre:** Meses de inventario
- **Identificador técnico:** `months_of_inventory`
- **Vista fuente:** `sem_project_summary`
- **Columnas usadas:** available_units_count, sales_last_window_count
- **Fórmula:** disponibles (último snapshot) / (ventas de los últimos 6 meses / 6)
- **Numerador:** `available_units_count` × 6 (ventana)
- **Denominador:** `sales_last_window_count`
- **Grano:** proyecto
- **Dimensión de tiempo:** último mes del dataset
- **Filtros:** proyecto, segmento, zona
- **Unidad:** meses
- **Limitaciones:** Promedio declarado: ventana de 6 meses (`velocity_window_months`). Nulo si no hubo ventas en la ventana. No aplica filtro de mes.

### Descuento promedio

- **Nombre:** Descuento promedio
- **Identificador técnico:** `average_discount_rate`
- **Vista fuente:** `sem_sales_segment_monthly`
- **Columnas usadas:** list_price_sum_gtq, closing_price_sum_gtq
- **Fórmula:** 1 − Σ precio de cierre / Σ precio de lista vigente en la fecha de venta
- **Numerador:** `list_price_sum_gtq` − `closing_price_sum_gtq`
- **Denominador:** `list_price_sum_gtq`
- **Grano:** mes × segmento
- **Dimensión de tiempo:** `sale_date`
- **Filtros:** mes, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Único punto donde se comparan cierre y lista: misma población de ventas, lista vigente en `sale_date`. Existe también en `sem_sales_zone_monthly` y `sem_project_summary`.

### Velocidad de venta por proyecto

- **Nombre:** Velocidad de venta por proyecto
- **Identificador técnico:** `sales_velocity`
- **Vista fuente:** `sem_project_summary`
- **Columnas usadas:** sales_count, active_months_count
- **Fórmula:** ventas del periodo / meses activos desde el lanzamiento
- **Numerador:** `sales_count`
- **Denominador:** `active_months_count`
- **Grano:** proyecto
- **Dimensión de tiempo:** periodo completo
- **Filtros:** proyecto, segmento, zona
- **Unidad:** unidades por mes
- **Limitaciones:** Los meses activos cuentan desde el mes de lanzamiento hasta el corte. No aplica filtro de mes.

### Avance de ventas

- **Nombre:** Avance de ventas
- **Identificador técnico:** `sell_through_rate`
- **Vista fuente:** `sem_project_summary`
- **Columnas usadas:** sales_count, units_total_count
- **Fórmula:** ventas del periodo / unidades del proyecto
- **Numerador:** `sales_count`
- **Denominador:** `units_total_count`
- **Grano:** proyecto
- **Dimensión de tiempo:** periodo completo
- **Filtros:** proyecto, segmento, zona
- **Unidad:** porcentaje
- **Limitaciones:** Cuenta reservas; no distingue unidades escrituradas o entregadas.

### Precio por m² de tipología

- **Nombre:** Precio por m² de tipología
- **Identificador técnico:** `current_price_per_m2_gtq`
- **Vista fuente:** `sem_typology_summary`
- **Columnas usadas:** current_list_price_gtq, area_m2
- **Fórmula:** precio de lista vigente de la tipología / m²
- **Numerador:** `current_list_price_gtq`
- **Denominador:** `area_m2`
- **Grano:** tipología
- **Dimensión de tiempo:** vigencia al corte
- **Filtros:** proyecto, segmento
- **Unidad:** GTQ por m²
- **Limitaciones:** Precio de lista, no de cierre.

### Unidades vendidas proyectadas (simulado)

- **Nombre:** Unidades vendidas proyectadas (simulado)
- **Identificador técnico:** `projected_units_sold_simulated`
- **Vista fuente:** `sem_pricing_scenarios_simulated`
- **Columnas usadas:** projected_units_sold_simulated
- **Fórmula:** MIN(disponibles, ritmo base mensual × horizonte × (1 + Δ precio)^elasticidad)
- **Numerador:** No aplica
- **Denominador:** No aplica
- **Grano:** proyecto × escenario de precio
- **Dimensión de tiempo:** horizonte de 12 meses desde el corte
- **Filtros:** proyecto
- **Unidad:** unidades
- **Limitaciones:** SIMULADO. Elasticidad supuesta −1,2 (no estimada). El ritmo base son las ventas de los últimos 6 meses ÷ 6.

### Ingreso proyectado (escenario simulado)

- **Nombre:** Ingreso proyectado (escenario simulado)
- **Identificador técnico:** `projected_revenue_gtq_simulated`
- **Vista fuente:** `sem_pricing_scenarios_simulated`
- **Columnas usadas:** projected_revenue_gtq_simulated
- **Fórmula:** unidades proyectadas × precio de lista medio de las disponibles × (1 + Δ precio)
- **Numerador:** No aplica
- **Denominador:** No aplica
- **Grano:** proyecto × escenario de precio
- **Dimensión de tiempo:** horizonte de 12 meses
- **Filtros:** proyecto
- **Unidad:** GTQ
- **Limitaciones:** ESCENARIO SIMULADO a precio de lista y sin descuento. No es ingreso real. No hay costos ni márgenes: no es rentabilidad.

## CRM y comercialización

### Leads

- **Nombre:** Leads
- **Identificador técnico:** `leads_count`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** leads_count
- **Fórmula:** leads creados en el mes
- **Numerador:** No aplica
- **Denominador:** No aplica
- **Grano:** mes de creación × canal × segmento
- **Dimensión de tiempo:** `created_date`
- **Filtros:** mes, canal, grupo digital/presencial, segmento
- **Unidad:** conteo
- **Limitaciones:** Sin datos personales. 'sin_dato' agrupa leads sin segmento informado.

### Conversión por etapa

- **Nombre:** Conversión por etapa
- **Identificador técnico:** `contact_rate`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** contacted_count, leads_count
- **Fórmula:** etapa n / etapa n−1 (contactado / nuevos)
- **Numerador:** `contacted_count`
- **Denominador:** `leads_count`
- **Grano:** cohorte mes de creación × canal × segmento
- **Dimensión de tiempo:** mes de creación del lead
- **Filtros:** mes, canal, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Cohorte: los leads recientes pueden seguir abiertos. Análogos: `visit_rate` (visita / contactado), `proposal_rate` (propuesta / visita), `reservation_rate` (reserva / propuesta), `deed_rate` (escritura / reserva).

### Conversión contactado a visita

- **Nombre:** Conversión contactado a visita
- **Identificador técnico:** `visit_rate`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** visit_count, contacted_count
- **Fórmula:** leads en visita / leads en contactado
- **Numerador:** `visit_count`
- **Denominador:** `contacted_count`
- **Grano:** cohorte mes de creación × canal × segmento
- **Dimensión de tiempo:** mes de creación del lead
- **Filtros:** mes, canal, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Etapa n / etapa n−1 sobre la cohorte. Nula si la etapa anterior está vacía. Los leads recientes pueden seguir abiertos.

### Conversión visita a propuesta

- **Nombre:** Conversión visita a propuesta
- **Identificador técnico:** `proposal_rate`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** proposal_count, visit_count
- **Fórmula:** leads en propuesta / leads en visita
- **Numerador:** `proposal_count`
- **Denominador:** `visit_count`
- **Grano:** cohorte mes de creación × canal × segmento
- **Dimensión de tiempo:** mes de creación del lead
- **Filtros:** mes, canal, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Etapa n / etapa n−1 sobre la cohorte. Nula si la etapa anterior está vacía. Los leads recientes pueden seguir abiertos.

### Conversión propuesta a reserva

- **Nombre:** Conversión propuesta a reserva
- **Identificador técnico:** `reservation_rate`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** reservation_count, proposal_count
- **Fórmula:** leads en reserva / leads en propuesta
- **Numerador:** `reservation_count`
- **Denominador:** `proposal_count`
- **Grano:** cohorte mes de creación × canal × segmento
- **Dimensión de tiempo:** mes de creación del lead
- **Filtros:** mes, canal, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Etapa n / etapa n−1 sobre la cohorte. Nula si la etapa anterior está vacía. Los leads recientes pueden seguir abiertos.

### Conversión reserva a escritura

- **Nombre:** Conversión reserva a escritura
- **Identificador técnico:** `deed_rate`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** deed_count, reservation_count
- **Fórmula:** leads en escritura / leads en reserva
- **Numerador:** `deed_count`
- **Denominador:** `reservation_count`
- **Grano:** cohorte mes de creación × canal × segmento
- **Dimensión de tiempo:** mes de creación del lead
- **Filtros:** mes, canal, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Etapa n / etapa n−1 sobre la cohorte. Nula si la etapa anterior está vacía. Los leads recientes pueden seguir abiertos.

### Conversión global lead a reserva

- **Nombre:** Conversión global lead a reserva
- **Identificador técnico:** `global_reservation_rate`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** reservation_count, leads_count
- **Fórmula:** leads con reserva / leads
- **Numerador:** `reservation_count`
- **Denominador:** `leads_count`
- **Grano:** cohorte mes × canal × segmento
- **Dimensión de tiempo:** mes de creación
- **Filtros:** mes, canal, segmento
- **Unidad:** porcentaje
- **Limitaciones:** Con filtro de canal es la conversión por canal. El CRM y las ventas no comparten llave: no se concilian.

### Tiempo de lead a reserva

- **Nombre:** Tiempo de lead a reserva
- **Identificador técnico:** `average_lead_to_reservation_days`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** lead_to_reservation_days_sum, lead_to_reservation_days_count
- **Fórmula:** Σ (fecha de reserva − fecha de creación) / leads con reserva
- **Numerador:** `lead_to_reservation_days_sum`
- **Denominador:** `lead_to_reservation_days_count`
- **Grano:** cohorte mes × canal × segmento
- **Dimensión de tiempo:** mes de creación
- **Filtros:** mes, canal, segmento
- **Unidad:** días
- **Limitaciones:** Solo leads que llegaron a reserva (cohortes recientes tienen sesgo hacia ciclos cortos).

### Tiempo promedio en etapa

- **Nombre:** Tiempo promedio en etapa
- **Identificador técnico:** `average_days_in_stage`
- **Vista fuente:** `sem_crm_activity_monthly`
- **Columnas usadas:** days_in_stage_sum, days_in_stage_count
- **Fórmula:** Σ días hasta el siguiente evento / eventos con siguiente evento
- **Numerador:** `days_in_stage_sum`
- **Denominador:** `days_in_stage_count`
- **Grano:** mes del evento × etapa
- **Dimensión de tiempo:** `event_date`
- **Filtros:** mes
- **Unidad:** días
- **Limitaciones:** El mes es el del evento, no el de creación del lead. Sin filtros de canal o zona.

### Tasa de pérdida

- **Nombre:** Tasa de pérdida
- **Identificador técnico:** `lost_rate`
- **Vista fuente:** `sem_crm_funnel_channel_monthly`
- **Columnas usadas:** lost_count, leads_count
- **Fórmula:** leads perdidos / leads
- **Numerador:** `lost_count`
- **Denominador:** `leads_count`
- **Grano:** cohorte mes × canal × segmento
- **Dimensión de tiempo:** mes de creación
- **Filtros:** mes, canal, segmento
- **Unidad:** porcentaje
- **Limitaciones:** También en `sem_crm_funnel_zone_monthly` (mes × zona).

### Motivos de pérdida

- **Nombre:** Motivos de pérdida
- **Identificador técnico:** `lost_count`
- **Vista fuente:** `sem_crm_loss_reasons_monthly`
- **Columnas usadas:** lost_count
- **Fórmula:** leads perdidos por motivo / leads perdidos del mes (participación calculada en el frontend)
- **Numerador:** `lost_count` del motivo
- **Denominador:** Σ `lost_count` del mes
- **Grano:** cohorte mes × motivo
- **Dimensión de tiempo:** mes de creación
- **Filtros:** mes
- **Unidad:** conteo y porcentaje
- **Limitaciones:** Sin filtro de canal o zona: las celdas serían demasiado pequeñas.

### Conversión por zona de interés

- **Nombre:** Conversión por zona de interés
- **Identificador técnico:** `global_reservation_rate`
- **Vista fuente:** `sem_crm_funnel_zone_monthly`
- **Columnas usadas:** reservation_count, leads_count
- **Fórmula:** leads con reserva / leads
- **Numerador:** `reservation_count`
- **Denominador:** `leads_count`
- **Grano:** cohorte mes × zona
- **Dimensión de tiempo:** mes de creación
- **Filtros:** mes, zona
- **Unidad:** porcentaje
- **Limitaciones:** 'sin_dato' agrupa leads sin zona informada.

### Calidad de datos del CRM: completitud

- **Nombre:** Calidad de datos del CRM: completitud
- **Identificador técnico:** `complete_rate`
- **Vista fuente:** `sem_crm_quality_monthly`
- **Columnas usadas:** complete_leads_count, leads_count
- **Fórmula:** leads con zona, segmento y rango de presupuesto / leads
- **Numerador:** `complete_leads_count`
- **Denominador:** `leads_count`
- **Grano:** mes de creación × canal
- **Dimensión de tiempo:** mes de creación
- **Filtros:** mes, canal, grupo digital/presencial
- **Unidad:** porcentaje
- **Limitaciones:** Completo = los tres campos opcionales informados.

### Calidad de datos del CRM: duplicados

- **Nombre:** Calidad de datos del CRM: duplicados
- **Identificador técnico:** `duplicate_rate`
- **Vista fuente:** `sem_crm_quality_monthly`
- **Columnas usadas:** duplicate_leads_count, leads_count
- **Fórmula:** leads cuyo `contact_token` ya apareció en un lead anterior / leads
- **Numerador:** `duplicate_leads_count`
- **Denominador:** `leads_count`
- **Grano:** mes de creación × canal
- **Dimensión de tiempo:** mes de creación
- **Filtros:** mes, canal
- **Unidad:** porcentaje
- **Limitaciones:** El token es sintético y opaco (sin datos personales). Un duplicado es un lead posterior con el mismo token.

## Metadatos de calidad (no son KPI)

| Vista | Grano | Uso |
|---|---|---|
| `sem_dq_results` | 1 fila por regla (`rule_id`) | Resultado PASS/FAIL, umbral, filas afectadas y totales |
| `sem_dq_metrics` | 1 fila por caso válido informativo (`metric_id`) | Leads incompletos, duplicados, listados abiertos, ventas sin escritura |
| `sem_dq_exception_counts` | 1 fila por regla y columna | Conteo de registros excluidos, sin identificadores |
| `sem_filter_options` | 1 fila por filtro y valor | Opciones de mes, zona, segmento, proyecto, competidor, canal y grupo de canal |
