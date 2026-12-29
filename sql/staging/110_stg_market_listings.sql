-- GRAIN: 1 fila por registro de market_listings.csv (1:1 con raw_market_listings). Clave: listing_id (puede repetirse en la fuente; ver DQ-PK-market_listings).
CREATE OR REPLACE TABLE stg_market_listings AS
SELECT
    source_row_number,
    clean_text(listing_id) AS listing_id,
    clean_text(competitor_id) AS competitor_id,
    clean_text(source_id) AS source_id,
    clean_text(zone_id) AS zone_id,
    norm_cat('market_listings', 'segment', segment) AS segment,
    parse_decimal(area_m2) AS area_m2,
    parse_money(list_price_gtq) AS list_price_gtq,
    parse_date(published_date) AS published_date,
    parse_date(withdrawn_date) AS withdrawn_date,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_market_listings;
