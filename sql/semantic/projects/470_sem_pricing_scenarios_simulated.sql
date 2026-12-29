-- GRAIN: 1 fila por proyecto y escenario de precio (price_change_pct: -10, -5, 0, 5, 10). ESCENARIO SIMULADO, no ingreso real.
-- Supuestos (dq_config): elasticidad simulada, horizonte en meses y ventana de ritmo base.
-- projected_units_sold_simulated = MIN(disponibles, ritmo base mensual x horizonte x (1 + cambio)^elasticidad).
-- projected_revenue_gtq_simulated = unidades proyectadas x precio de lista medio disponible x (1 + cambio). A precio de LISTA, sin descuento.
-- Sin costos ni márgenes: no es rentabilidad.
CREATE OR REPLACE VIEW sem_pricing_scenarios_simulated AS
WITH cfg AS (
    SELECT CAST((SELECT value FROM dq_config WHERE key = 'scenario_elasticity_simulated') AS DOUBLE) AS elasticity,
           CAST((SELECT value FROM dq_config WHERE key = 'scenario_horizon_months') AS INTEGER) AS horizon,
           CAST((SELECT value FROM dq_config WHERE key = 'scenario_velocity_window_months') AS INTEGER) AS win
),
base AS (
    SELECT a.project_id, a.available_units_count, a.available_list_price_sum_gtq, ps.sales_last_window_count
    FROM sem_project_available_last a JOIN sem_project_summary ps ON ps.project_id = a.project_id
),
sc AS (SELECT unnest([-10, -5, 0, 5, 10]) AS price_change_pct)
SELECT b.project_id, sc.price_change_pct, b.available_units_count, b.available_list_price_sum_gtq, b.sales_last_window_count,
       CAST(least(b.available_units_count, (b.sales_last_window_count * 1.0 / c.win) * c.horizon * pow(1 + sc.price_change_pct / 100.0, c.elasticity))
            AS DECIMAL(18, 2)) AS projected_units_sold_simulated,
       CAST(least(b.available_units_count, (b.sales_last_window_count * 1.0 / c.win) * c.horizon * pow(1 + sc.price_change_pct / 100.0, c.elasticity))
            * (b.available_list_price_sum_gtq / b.available_units_count) * (1 + sc.price_change_pct / 100.0) AS DECIMAL(18, 2)) AS projected_revenue_gtq_simulated
FROM base b CROSS JOIN sc CROSS JOIN cfg c;
