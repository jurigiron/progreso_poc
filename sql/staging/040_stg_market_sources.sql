-- GRAIN: 1 fila por registro de market_sources.csv (1:1 con raw_market_sources). Clave: source_id (puede repetirse en la fuente; ver DQ-PK-market_sources).
CREATE OR REPLACE TABLE stg_market_sources AS
SELECT
    source_row_number,
    clean_text(source_id) AS source_id,
    clean_text(source_name) AS source_name,
    parse_int(update_frequency_days) AS update_frequency_days,
    parse_date(last_update_date) AS last_update_date,
    norm_cat('market_sources', 'reliability_rating', reliability_rating) AS reliability_rating,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_market_sources;
