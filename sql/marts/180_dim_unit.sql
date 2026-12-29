-- GRAIN: 1 fila por unidad de inventario (unit_id). Dimensión degenerada de inventario.
CREATE OR REPLACE TABLE dim_unit AS
SELECT
    unit_id,
    typology_id,
    floor_level
FROM stg_units
WHERE is_valid
ORDER BY unit_id;
