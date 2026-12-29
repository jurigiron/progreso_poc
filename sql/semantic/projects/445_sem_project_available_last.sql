-- GRAIN: 1 fila por proyecto con unidades disponibles en el ÚLTIMO snapshot (un solo mes). SNAPSHOT: no se suma entre meses.
-- Vista de apoyo (no se exporta): disponibles y su precio de lista vigente, para el resumen de proyectos y los escenarios.
CREATE OR REPLACE VIEW sem_project_available_last AS
SELECT t.project_id, count(*) AS available_units_count,
       CAST(sum(n.list_price_gtq) AS DECIMAL(18, 2)) AS available_list_price_sum_gtq
FROM fct_unit_status_snapshot n
JOIN dim_unit u ON u.unit_id = n.unit_id  -- N:1
JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
WHERE n.unit_status = 'disponible' AND n.list_price_gtq IS NOT NULL
  AND n.snapshot_month = (SELECT max(snapshot_month) FROM fct_unit_status_snapshot)
GROUP BY t.project_id;
