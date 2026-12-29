-- GRAIN: 1 fila por filtro (filter_name) x valor (filter_value). Opciones de los filtros del dashboard.
-- group_value: grupo digital/presencial (canal) o segmento (proyecto). Sin datos a nivel registro.
CREATE OR REPLACE VIEW sem_filter_options AS
SELECT 'month' AS filter_name, CAST(month_start_date AS VARCHAR) AS filter_value,
       month_name_es || ' ' || CAST(year_number AS VARCHAR) AS filter_label,
       CAST(NULL AS VARCHAR) AS group_value,
       CAST(row_number() OVER (ORDER BY month_start_date) AS INTEGER) AS sort_order
FROM (SELECT DISTINCT month_start_date, month_name_es, year_number FROM dim_date)
UNION ALL
SELECT 'zone', zone_id, CASE WHEN zone_name = municipality THEN zone_name ELSE zone_name || ' (' || municipality || ')' END, NULL, CAST(row_number() OVER (ORDER BY zone_id) AS INTEGER)
FROM dim_zone
UNION ALL
SELECT 'segment', g.v, g.v, NULL, g.o FROM (VALUES ('comercio', 1), ('oficinas', 2), ('vivienda', 3)) AS g(v, o)
UNION ALL
SELECT 'project', project_id, project_name, segment, CAST(row_number() OVER (ORDER BY project_id) AS INTEGER) FROM dim_project
UNION ALL
SELECT 'competitor', competitor_id, competitor_name, NULL, CAST(row_number() OVER (ORDER BY competitor_id) AS INTEGER) FROM dim_competitor
UNION ALL
SELECT 'channel', channel_id, channel_name, CASE WHEN is_digital THEN 'digital' ELSE 'presencial' END,
       CAST(row_number() OVER (ORDER BY channel_id) AS INTEGER)
FROM dim_channel
UNION ALL
SELECT 'channel_group', g.v, g.l, g.v, g.o FROM (VALUES ('digital', 'Digital', 1), ('presencial', 'Presencial', 2)) AS g(v, l, o);
