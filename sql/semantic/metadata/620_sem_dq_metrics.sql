-- GRAIN: 1 fila por caso valido informativo (metric_id): se reporta, no es error ni se excluye.
CREATE OR REPLACE VIEW sem_dq_metrics AS
SELECT metric_id, table_name, description, record_count, total_rows
FROM dq_metrics;
