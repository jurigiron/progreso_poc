-- GRAIN: 1 fila por proyecto (project_id) en todo el periodo. Sin dimensión de tiempo: el filtro de mes no aplica.
-- available_units_count = SNAPSHOT del último mes (no se suma entre meses). sales_last_window_count = ventas de los últimos N meses
-- (N = scenario_velocity_window_months, promedio declarado). months_of_inventory = available / (sales_last_window_count / N).
-- sales_velocity = ventas / meses activos desde el lanzamiento. average_discount_rate = 1 - Σ cierre / Σ lista vigente.
CREATE OR REPLACE VIEW sem_project_summary AS
WITH cfg AS (
    SELECT CAST((SELECT value FROM dq_config WHERE key = 'scenario_velocity_window_months') AS INTEGER) AS win,
           CAST((SELECT value FROM dq_config WHERE key = 'dataset_period_end_date') AS DATE) AS cutoff
),
last_month AS (SELECT max(snapshot_month) AS m FROM fct_unit_status_snapshot),
units AS (
    SELECT t.project_id, count(*) AS units_total_count
    FROM dim_unit u JOIN dim_typology t ON t.typology_id = u.typology_id GROUP BY t.project_id  -- N:1
),
avail AS (
    SELECT t.project_id, count(*) AS available_units_count
    FROM fct_unit_status_snapshot n
    JOIN dim_unit u ON u.unit_id = n.unit_id  -- N:1
    JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
    WHERE n.unit_status = 'disponible' AND n.snapshot_month = (SELECT m FROM last_month)
    GROUP BY t.project_id
),
sold AS (
    SELECT t.project_id, count(*) AS sales_count,
           CAST(sum(f.closing_price_gtq) AS DECIMAL(18, 2)) AS closing_price_sum_gtq,
           CAST(sum(f.list_price_gtq) AS DECIMAL(18, 2)) AS list_price_sum_gtq,
           count(*) FILTER (WHERE f.sale_month >= CAST(date_trunc('month', (SELECT cutoff FROM cfg)) AS DATE) - to_months((SELECT win FROM cfg) - 1)) AS sales_last_window_count
    FROM fct_sales f
    JOIN dim_unit u ON u.unit_id = f.unit_id  -- N:1
    JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
    WHERE f.list_price_gtq IS NOT NULL
    GROUP BY t.project_id
)
SELECT p.project_id, p.project_name, p.segment, p.zone_id, p.launch_date, p.project_status,
       un.units_total_count,
       coalesce(a.available_units_count, 0) AS available_units_count,
       coalesce(s.sales_count, 0) AS sales_count,
       coalesce(s.closing_price_sum_gtq, 0) AS closing_price_sum_gtq,
       coalesce(s.list_price_sum_gtq, 0) AS list_price_sum_gtq,
       coalesce(s.sales_last_window_count, 0) AS sales_last_window_count,
       CAST(date_diff('month', date_trunc('month', p.launch_date), (SELECT cutoff FROM cfg)) + 1 AS INTEGER) AS active_months_count,
       safe_div(coalesce(s.sales_count, 0), un.units_total_count) AS sell_through_rate,
       safe_div(coalesce(s.sales_count, 0), date_diff('month', date_trunc('month', p.launch_date), (SELECT cutoff FROM cfg)) + 1) AS sales_velocity,
       safe_div(coalesce(a.available_units_count, 0) * (SELECT win FROM cfg), s.sales_last_window_count) AS months_of_inventory,
       1 - safe_div(s.closing_price_sum_gtq, s.list_price_sum_gtq) AS average_discount_rate
FROM dim_project p
JOIN units un ON un.project_id = p.project_id
LEFT JOIN avail a ON a.project_id = p.project_id
LEFT JOIN sold s ON s.project_id = p.project_id;
