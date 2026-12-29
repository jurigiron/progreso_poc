-- GRAIN: 1 fila por tipología (typology_id). Catálogo de producto: m², recámaras, precio de lista vigente (no de cierre) y unidades.
-- current_price_per_m2_gtq = precio de lista vigente / m². available_units_count = SNAPSHOT del último mes.
CREATE OR REPLACE VIEW sem_typology_summary AS
WITH last_month AS (SELECT max(snapshot_month) AS m FROM fct_unit_status_snapshot),
u AS (
    SELECT typology_id, count(*) AS units_total_count FROM dim_unit GROUP BY typology_id
),
av AS (
    SELECT un.typology_id, count(*) AS available_units_count
    FROM fct_unit_status_snapshot n JOIN dim_unit un ON un.unit_id = n.unit_id  -- N:1
    WHERE n.unit_status = 'disponible' AND n.snapshot_month = (SELECT m FROM last_month)
    GROUP BY un.typology_id
)
SELECT t.typology_id, t.project_id, p.segment, t.typology_name, t.area_m2, t.bedrooms,
       u.units_total_count, coalesce(av.available_units_count, 0) AS available_units_count,
       t.current_list_price_gtq,
       safe_div(t.current_list_price_gtq, t.area_m2) AS current_price_per_m2_gtq
FROM dim_typology t
JOIN dim_project p ON p.project_id = t.project_id  -- N:1
JOIN u ON u.typology_id = t.typology_id
LEFT JOIN av ON av.typology_id = t.typology_id;
