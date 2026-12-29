-- GRAIN: 1 fila por mes de venta (reserva) y zona. Ventas, precio de cierre y de lista vigente (misma población).
-- average_discount_rate = 1 - Σ cierre / Σ lista vigente en la fecha de venta.
CREATE OR REPLACE VIEW sem_sales_zone_monthly AS
SELECT f.sale_month, p.zone_id, count(*) AS sales_count,
       CAST(sum(f.closing_price_gtq) AS DECIMAL(18, 2)) AS closing_price_sum_gtq,
       CAST(sum(f.list_price_gtq) AS DECIMAL(18, 2)) AS list_price_sum_gtq,
       CAST(sum(t.area_m2) AS DECIMAL(18, 2)) AS area_sum_m2,
       1 - safe_div(sum(f.closing_price_gtq), sum(f.list_price_gtq)) AS average_discount_rate
FROM fct_sales f
JOIN dim_unit u ON u.unit_id = f.unit_id  -- N:1
JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
JOIN dim_project p ON p.project_id = t.project_id  -- N:1
WHERE f.list_price_gtq IS NOT NULL
GROUP BY f.sale_month, p.zone_id;
