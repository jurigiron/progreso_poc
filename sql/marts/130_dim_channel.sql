-- GRAIN: 1 fila por canal de captación del CRM (channel_id).
CREATE OR REPLACE TABLE dim_channel AS
SELECT
    channel_id,
    channel_name,
    is_digital
FROM stg_channels
WHERE is_valid
ORDER BY channel_id;
