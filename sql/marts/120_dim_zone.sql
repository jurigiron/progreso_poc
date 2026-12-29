-- GRAIN: 1 fila por zona (zone_id). Dimensión conforme (geografía genérica).
CREATE OR REPLACE TABLE dim_zone AS
SELECT
    zone_id,
    zone_name,
    municipality
FROM stg_zones
WHERE is_valid
ORDER BY zone_id;
