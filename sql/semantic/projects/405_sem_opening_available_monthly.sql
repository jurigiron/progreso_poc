-- GRAIN: 1 fila por mes de venta y segmento: unidades disponibles al INICIO del mes = SNAPSHOT de cierre del mes anterior (un solo mes).
-- Vista de apoyo (no se exporta): evita unir el hecho de snapshots con el de ventas.
CREATE OR REPLACE VIEW sem_opening_available_monthly AS
SELECT CAST(n.snapshot_month + INTERVAL 1 MONTH AS DATE) AS sale_month, p.segment, count(*) AS opening_available_units_count
FROM fct_unit_status_snapshot n
JOIN dim_unit u ON u.unit_id = n.unit_id  -- N:1
JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
JOIN dim_project p ON p.project_id = t.project_id  -- N:1
WHERE n.unit_status = 'disponible'
GROUP BY 1, p.segment;
