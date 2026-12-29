-- GRAIN: 1 fila por mes, zona y segmento. Índice de demanda SIMULADO (base 100), generado sintéticamente; no es demanda real.
-- Promedio = suma / conteo (columnas *_simulated).
CREATE OR REPLACE VIEW sem_demand_signals_simulated_monthly AS
SELECT d.signal_month, d.zone_id, d.segment,
       CAST(sum(d.demand_index_simulated) AS DECIMAL(18, 2)) AS demand_index_sum_simulated,
       count(*) AS demand_index_count_simulated,
       safe_div(sum(d.demand_index_simulated), count(*)) AS average_demand_index_simulated
FROM fct_demand_signal d
JOIN dim_zone z ON z.zone_id = d.zone_id  -- N:1
GROUP BY d.signal_month, d.zone_id, d.segment;
