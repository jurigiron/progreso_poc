-- GRAIN: 1 fila por registro de projects.csv (1:1 con raw_projects). Clave: project_id (puede repetirse en la fuente; ver DQ-PK-projects).
CREATE OR REPLACE TABLE stg_projects AS
SELECT
    source_row_number,
    clean_text(project_id) AS project_id,
    clean_text(project_name) AS project_name,
    norm_cat('projects', 'segment', segment) AS segment,
    clean_text(zone_id) AS zone_id,
    parse_date(launch_date) AS launch_date,
    parse_date(delivery_date) AS delivery_date,
    norm_cat('projects', 'project_status', project_status) AS project_status,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_projects;
