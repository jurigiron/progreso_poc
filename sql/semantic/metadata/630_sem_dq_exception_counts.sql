-- GRAIN: 1 fila por regla (rule_id) x columna con el conteo de registros afectados. Sin identificadores de registro.
CREATE OR REPLACE VIEW sem_dq_exception_counts AS
SELECT rule_id, table_name, column_name, count(DISTINCT source_row_number) AS affected_row_count
FROM dq_exceptions
GROUP BY rule_id, table_name, column_name;
