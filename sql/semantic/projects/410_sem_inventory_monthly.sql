-- GRAIN: 1 fila por mes (snapshot) y segmento. SNAPSHOT: todas las columnas *_units_count son el estado al cierre del mes y no se suman entre meses.
-- units_count = unidades del segmento publicadas hasta ese mes (base de supresión); las demás columnas son su reparto por estado.
CREATE OR REPLACE VIEW sem_inventory_monthly AS
SELECT n.snapshot_month, p.segment, count(*) AS units_count,
       count(*) FILTER (WHERE n.unit_status = 'disponible') AS available_units_count,
       count(*) FILTER (WHERE n.unit_status = 'reservada') AS reserved_units_count,
       count(*) FILTER (WHERE n.unit_status = 'vendida') AS sold_units_count,
       count(*) FILTER (WHERE n.unit_status = 'entregada') AS delivered_units_count
FROM fct_unit_status_snapshot n
JOIN dim_unit u ON u.unit_id = n.unit_id  -- N:1
JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
JOIN dim_project p ON p.project_id = t.project_id  -- N:1
GROUP BY n.snapshot_month, p.segment;
