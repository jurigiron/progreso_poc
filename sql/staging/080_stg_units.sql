-- GRAIN: 1 fila por registro de units.csv (1:1 con raw_units). Clave: unit_id (puede repetirse en la fuente; ver DQ-PK-units).
CREATE OR REPLACE TABLE stg_units AS
SELECT
    source_row_number,
    clean_text(unit_id) AS unit_id,
    clean_text(typology_id) AS typology_id,
    parse_int(floor_level) AS floor_level,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_units;
