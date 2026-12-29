-- GRAIN: 1 fila por fuente de mercado (source_id), a la fecha de corte del dataset (dataset_period_end_date).
-- days_since_update / update_frequency_days > 1 indica fuente vencida. active_listings_count y zones_covered_count: al cierre del corte.
CREATE OR REPLACE VIEW sem_market_sources AS
WITH cutoff AS (SELECT CAST(value AS DATE) AS d FROM dq_config WHERE key = 'dataset_period_end_date'),
act AS (
    SELECT l.source_id, count(*) AS active_listings_count, count(DISTINCT l.zone_id) AS zones_covered_count
    FROM fct_market_listing l, cutoff c
    WHERE l.published_date <= c.d AND (l.withdrawn_date IS NULL OR l.withdrawn_date > c.d)
    GROUP BY l.source_id
)
SELECT s.source_id, s.source_name, s.reliability_rating, s.last_update_date,
       s.update_frequency_days,
       CAST(date_diff('day', s.last_update_date, c.d) AS INTEGER) AS days_since_update,
       coalesce(a.active_listings_count, 0) AS active_listings_count,
       coalesce(a.zones_covered_count, 0) AS zones_covered_count,
       (SELECT count(*) FROM dim_zone) AS zones_total_count,
       safe_div(date_diff('day', s.last_update_date, c.d), s.update_frequency_days) AS freshness_ratio
FROM dim_source s CROSS JOIN cutoff c
LEFT JOIN act a ON a.source_id = s.source_id;
