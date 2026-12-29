-- GRAIN: 1 fila por registro de crm_stage_events.csv (1:1 con raw_crm_stage_events). Clave: event_id (puede repetirse en la fuente; ver DQ-PK-crm_stage_events).
CREATE OR REPLACE TABLE stg_crm_stage_events AS
SELECT
    source_row_number,
    clean_text(event_id) AS event_id,
    clean_text(lead_id) AS lead_id,
    parse_date(event_date) AS event_date,
    norm_cat('crm_stage_events', 'stage', stage) AS stage,
    norm_cat('crm_stage_events', 'loss_reason', loss_reason) AS loss_reason,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_crm_stage_events;
