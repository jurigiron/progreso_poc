-- GRAIN: 1 fila por proyecto propio ficticio (project_id).
CREATE OR REPLACE TABLE dim_project AS
SELECT
    project_id,
    project_name,
    segment,
    zone_id,
    launch_date,
    delivery_date,
    project_status
FROM stg_projects
WHERE is_valid
ORDER BY project_id;
