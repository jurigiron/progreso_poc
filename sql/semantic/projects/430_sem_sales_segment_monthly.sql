-- GRAIN: 1 fila por mes de venta (reserva) y segmento.
-- Ventas = reservas del mes. opening_available_units_count = SNAPSHOT de disponibles al cierre del mes anterior (no se suma entre meses).
-- absorption_rate = ventas del mes / disponibles al inicio del mes (nula en el mes de lanzamiento, denominador 0).
-- average_discount_rate = 1 - Σ precio de cierre / Σ precio de lista vigente en la fecha de venta (misma población de ventas).
CREATE OR REPLACE VIEW sem_sales_segment_monthly AS
WITH s AS (
    SELECT f.sale_month, p.segment, count(*) AS sales_count,
           CAST(sum(f.closing_price_gtq) AS DECIMAL(18, 2)) AS closing_price_sum_gtq,
           CAST(sum(f.list_price_gtq) AS DECIMAL(18, 2)) AS list_price_sum_gtq,
           CAST(sum(t.area_m2) AS DECIMAL(18, 2)) AS area_sum_m2
    FROM fct_sales f
    JOIN dim_unit u ON u.unit_id = f.unit_id  -- N:1
    JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
    JOIN dim_project p ON p.project_id = t.project_id  -- N:1
    WHERE f.list_price_gtq IS NOT NULL
    GROUP BY f.sale_month, p.segment
),
o AS (
    SELECT CAST(n.snapshot_month + INTERVAL 1 MONTH AS DATE) AS sale_month, p.segment, count(*) AS opening_available_units_count
    FROM fct_unit_status_snapshot n
    JOIN dim_unit u ON u.unit_id = n.unit_id  -- N:1
    JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
    JOIN dim_project p ON p.project_id = t.project_id  -- N:1
    WHERE n.unit_status = 'disponible'
    GROUP BY 1, p.segment
)
SELECT coalesce(s.sale_month, o.sale_month) AS sale_month, coalesce(s.segment, o.segment) AS segment,
       coalesce(s.sales_count, 0) AS sales_count,
       coalesce(s.closing_price_sum_gtq, 0) AS closing_price_sum_gtq,
       coalesce(s.list_price_sum_gtq, 0) AS list_price_sum_gtq,
       coalesce(s.area_sum_m2, 0) AS area_sum_m2,
       coalesce(o.opening_available_units_count, 0) AS opening_available_units_count,
       safe_div(s.sales_count, o.opening_available_units_count) AS absorption_rate,
       1 - safe_div(s.closing_price_sum_gtq, s.list_price_sum_gtq) AS average_discount_rate
FROM s FULL OUTER JOIN o ON o.sale_month = s.sale_month AND o.segment = s.segment
WHERE coalesce(s.sale_month, o.sale_month) <= (SELECT CAST(value AS DATE) FROM dq_config WHERE key = 'dataset_period_end_date');
