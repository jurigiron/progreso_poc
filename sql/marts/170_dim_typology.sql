-- GRAIN: 1 fila por tipología de un proyecto (typology_id). current_list_price_gtq = precio de lista vigente al corte (atributo actual;
-- se resuelve desde staging). Precio de lista, no de cierre.
CREATE OR REPLACE TABLE dim_typology AS
SELECT
    t.typology_id,
    t.project_id,
    t.typology_name,
    t.area_m2,
    t.bedrooms,
    p.list_price_gtq AS current_list_price_gtq
FROM stg_typologies t
LEFT JOIN stg_price_list p ON p.typology_id = t.typology_id AND p.is_valid AND p.valid_to IS NULL  -- N:1
WHERE t.is_valid
ORDER BY t.typology_id;
