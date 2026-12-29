-- GRAIN: 1 fila por competidor ficticio (competitor_id).
CREATE OR REPLACE TABLE dim_competitor AS
SELECT
    competitor_id,
    competitor_name
FROM stg_competitors
WHERE is_valid
ORDER BY competitor_id;
