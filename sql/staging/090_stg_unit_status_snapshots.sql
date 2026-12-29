-- GRAIN: 1 fila por registro de unit_status_snapshots.csv (1:1 con raw_unit_status_snapshots). Clave: snapshot_id (puede repetirse en la fuente; ver DQ-PK-unit_status_snapshots).
CREATE OR REPLACE TABLE stg_unit_status_snapshots AS
SELECT
    source_row_number,
    clean_text(snapshot_id) AS snapshot_id,
    clean_text(unit_id) AS unit_id,
    parse_date(snapshot_month) AS snapshot_month,
    norm_cat('unit_status_snapshots', 'unit_status', unit_status) AS unit_status,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_unit_status_snapshots;
