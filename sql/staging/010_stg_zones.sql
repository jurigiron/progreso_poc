-- GRAIN: 1 fila por registro de zones.csv (1:1 con raw_zones). Clave: zone_id (puede repetirse en la fuente; ver DQ-PK-zones).
CREATE OR REPLACE TABLE stg_zones AS
SELECT
    source_row_number,
    clean_text(zone_id) AS zone_id,
    norm_cat('zones', 'zone_name', zone_name) AS zone_name,
    clean_text(municipality) AS municipality,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_zones;
