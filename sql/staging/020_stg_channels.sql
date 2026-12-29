-- GRAIN: 1 fila por registro de channels.csv (1:1 con raw_channels). Clave: channel_id (puede repetirse en la fuente; ver DQ-PK-channels).
CREATE OR REPLACE TABLE stg_channels AS
SELECT
    source_row_number,
    clean_text(channel_id) AS channel_id,
    clean_text(channel_name) AS channel_name,
    parse_bool01(is_digital) AS is_digital,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_channels;
