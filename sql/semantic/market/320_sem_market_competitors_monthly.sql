-- GRAIN: 1 fila por mes, competidor y segmento con al menos 1 listado activo al cierre del mes.
-- SNAPSHOT (no se suma entre meses): active_listings_count, list_price_sum_gtq, area_sum_m2. Precio de lista, no de cierre.
CREATE OR REPLACE VIEW sem_market_competitors_monthly AS
WITH months AS (SELECT DISTINCT month_start_date AS market_month, last_day(month_start_date) AS month_end FROM dim_date)
SELECT m.market_month, l.competitor_id, l.segment, count(*) AS active_listings_count,
       CAST(sum(l.list_price_gtq) AS DECIMAL(18, 2)) AS list_price_sum_gtq,
       CAST(sum(l.area_m2) AS DECIMAL(18, 2)) AS area_sum_m2,
       safe_div(sum(l.list_price_gtq), sum(l.area_m2)) AS price_per_m2_gtq
FROM months m
JOIN fct_market_listing l ON l.published_date <= m.month_end AND (l.withdrawn_date IS NULL OR l.withdrawn_date > m.month_end)
JOIN dim_competitor c ON c.competitor_id = l.competitor_id  -- N:1
GROUP BY m.market_month, l.competitor_id, l.segment;
