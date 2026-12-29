-- GRAIN: 1 fila por mes, zona y segmento (signal_id). demand_index_simulated es un índice SIMULADO (base 100).
CREATE OR REPLACE TABLE fct_demand_signal AS
SELECT
    signal_id,
    signal_month,
    zone_id,
    segment,
    demand_index_simulated
FROM stg_demand_signals
WHERE is_valid
ORDER BY signal_id;
