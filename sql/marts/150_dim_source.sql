-- GRAIN: 1 fila por fuente de mercado ficticia (source_id).
CREATE OR REPLACE TABLE dim_source AS
SELECT
    source_id,
    source_name,
    update_frequency_days,
    last_update_date,
    reliability_rating
FROM stg_market_sources
WHERE is_valid
ORDER BY source_id;
