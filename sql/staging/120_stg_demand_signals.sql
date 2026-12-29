-- GRAIN: 1 fila por registro de demand_signals.csv (1:1 con raw_demand_signals). Clave: signal_id (puede repetirse en la fuente; ver DQ-PK-demand_signals).
CREATE OR REPLACE TABLE stg_demand_signals AS
SELECT
    source_row_number,
    clean_text(signal_id) AS signal_id,
    parse_date(signal_month) AS signal_month,
    clean_text(zone_id) AS zone_id,
    norm_cat('demand_signals', 'segment', segment) AS segment,
    parse_decimal(demand_index_simulated) AS demand_index_simulated,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_demand_signals;
