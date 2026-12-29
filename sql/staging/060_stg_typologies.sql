-- GRAIN: 1 fila por registro de typologies.csv (1:1 con raw_typologies). Clave: typology_id (puede repetirse en la fuente; ver DQ-PK-typologies).
CREATE OR REPLACE TABLE stg_typologies AS
SELECT
    source_row_number,
    clean_text(typology_id) AS typology_id,
    clean_text(project_id) AS project_id,
    clean_text(typology_name) AS typology_name,
    parse_decimal(area_m2) AS area_m2,
    parse_int(bedrooms) AS bedrooms,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_typologies;
