-- GRAIN: 1 fila por mes, zona y segmento con al menos 1 listado activo al cierre del mes (oferta observada de la competencia).
-- SNAPSHOT (no se suma entre meses): active_listings_count, list_price_sum_gtq, area_sum_m2 (listados activos al cierre del mes).
-- Flujos del mes: new_listings_count (publicados), withdrawn_listings_count y days_on_market_sum (retirados en el mes).
-- price_per_m2_gtq = Σ precio de lista / Σ m² (nunca promedio de promedios). Precio de lista publicado, no de cierre.
CREATE OR REPLACE VIEW sem_market_supply_monthly AS
WITH months AS (SELECT DISTINCT month_start_date AS market_month, last_day(month_start_date) AS month_end FROM dim_date),
active AS (
    SELECT m.market_month, l.zone_id, l.segment, count(*) AS active_listings_count,
           sum(l.list_price_gtq) AS list_price_sum_gtq, sum(l.area_m2) AS area_sum_m2
    FROM months m
    JOIN fct_market_listing l ON l.published_date <= m.month_end AND (l.withdrawn_date IS NULL OR l.withdrawn_date > m.month_end)  -- N:M por vigencia, agregado
    JOIN dim_zone z ON z.zone_id = l.zone_id  -- N:1
    GROUP BY m.market_month, l.zone_id, l.segment
),
new_l AS (
    SELECT published_month AS market_month, zone_id, segment, count(*) AS new_listings_count
    FROM fct_market_listing GROUP BY published_month, zone_id, segment
),
gone AS (
    SELECT withdrawn_month AS market_month, zone_id, segment, count(*) AS withdrawn_listings_count,
           sum(date_diff('day', published_date, withdrawn_date)) AS days_on_market_sum
    FROM fct_market_listing WHERE withdrawn_date IS NOT NULL GROUP BY withdrawn_month, zone_id, segment
)
SELECT a.market_month, a.zone_id, a.segment,
       a.active_listings_count,
       CAST(a.list_price_sum_gtq AS DECIMAL(18, 2)) AS list_price_sum_gtq,
       CAST(a.area_sum_m2 AS DECIMAL(18, 2)) AS area_sum_m2,
       coalesce(n.new_listings_count, 0) AS new_listings_count,
       coalesce(g.withdrawn_listings_count, 0) AS withdrawn_listings_count,
       coalesce(g.days_on_market_sum, 0) AS days_on_market_sum,
       safe_div(a.list_price_sum_gtq, a.area_sum_m2) AS price_per_m2_gtq,
       safe_div(g.days_on_market_sum, g.withdrawn_listings_count) AS average_days_on_market
FROM active a
LEFT JOIN new_l n ON n.market_month = a.market_month AND n.zone_id = a.zone_id AND n.segment = a.segment
LEFT JOIN gone g ON g.market_month = a.market_month AND g.zone_id = a.zone_id AND g.segment = a.segment;
