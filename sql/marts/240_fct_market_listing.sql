-- GRAIN: 1 fila por listado observado de la competencia (listing_id). Precio de lista publicado, no de cierre.
CREATE OR REPLACE TABLE fct_market_listing AS
SELECT
    listing_id,
    competitor_id,
    source_id,
    zone_id,
    segment,
    area_m2,
    list_price_gtq,
    published_date,
    CAST(date_trunc('month', published_date) AS DATE) AS published_month,
    withdrawn_date,
    CAST(date_trunc('month', withdrawn_date) AS DATE) AS withdrawn_month
FROM stg_market_listings
WHERE is_valid
ORDER BY listing_id;
