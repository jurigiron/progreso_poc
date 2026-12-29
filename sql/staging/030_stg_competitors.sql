-- GRAIN: 1 fila por registro de competitors.csv (1:1 con raw_competitors). Clave: competitor_id (puede repetirse en la fuente; ver DQ-PK-competitors).
CREATE OR REPLACE TABLE stg_competitors AS
SELECT
    source_row_number,
    clean_text(competitor_id) AS competitor_id,
    clean_text(competitor_name) AS competitor_name,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_competitors;
