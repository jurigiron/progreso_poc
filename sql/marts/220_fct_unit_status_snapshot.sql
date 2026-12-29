-- GRAIN: 1 fila por unidad y mes (snapshot_id): estado al cierre del mes. SNAPSHOT: nunca se suma entre meses.
-- list_price_gtq = precio de lista vigente de la tipología en el último día del mes (se resuelve desde staging, sin unir hechos).
CREATE OR REPLACE TABLE fct_unit_status_snapshot AS
SELECT
    n.snapshot_id,
    n.unit_id,
    n.snapshot_month,
    n.unit_status,
    p.list_price_gtq
FROM stg_unit_status_snapshots n
JOIN stg_units u ON u.unit_id = n.unit_id AND u.is_valid  -- N:1
LEFT JOIN stg_price_list p  -- N:1 (vigencias sin traslape)
    ON p.typology_id = u.typology_id AND p.is_valid AND p.valid_from <= last_day(n.snapshot_month)
   AND (p.valid_to IS NULL OR p.valid_to >= last_day(n.snapshot_month))
WHERE n.is_valid
ORDER BY n.snapshot_id;
