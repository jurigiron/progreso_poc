-- GRAIN: 1 fila por registro de leads.csv (1:1 con raw_leads). Clave: lead_id (puede repetirse en la fuente; ver DQ-PK-leads).
CREATE OR REPLACE TABLE stg_leads AS
SELECT
    source_row_number,
    clean_text(lead_id) AS lead_id,
    parse_date(created_date) AS created_date,
    clean_text(channel_id) AS channel_id,
    clean_text(zone_id) AS zone_id,
    norm_cat('leads', 'segment', segment) AS segment,
    norm_cat('leads', 'budget_range', budget_range) AS budget_range,
    clean_text(contact_token) AS contact_token,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_leads;
