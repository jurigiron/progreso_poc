-- GRAIN: 1 fila por mes (snapshot), zona y segmento del proyecto, con al menos 1 unidad disponible al cierre del mes.
-- SNAPSHOT (no se suma entre meses): unidades disponibles propias, su precio de lista vigente y su área.
-- own_price_per_m2_gtq = Σ precio de lista / Σ m² de las unidades disponibles. Precio de lista, no de cierre.
CREATE OR REPLACE VIEW sem_own_offer_monthly AS
SELECT n.snapshot_month, p.zone_id, p.segment,
       count(*) AS available_units_count,
       CAST(sum(n.list_price_gtq) AS DECIMAL(18, 2)) AS available_list_price_sum_gtq,
       CAST(sum(t.area_m2) AS DECIMAL(18, 2)) AS available_area_sum_m2,
       safe_div(sum(n.list_price_gtq), sum(t.area_m2)) AS own_price_per_m2_gtq
FROM fct_unit_status_snapshot n
JOIN dim_unit u ON u.unit_id = n.unit_id  -- N:1
JOIN dim_typology t ON t.typology_id = u.typology_id  -- N:1
JOIN dim_project p ON p.project_id = t.project_id  -- N:1
WHERE n.unit_status = 'disponible' AND n.list_price_gtq IS NOT NULL
GROUP BY n.snapshot_month, p.zone_id, p.segment;
