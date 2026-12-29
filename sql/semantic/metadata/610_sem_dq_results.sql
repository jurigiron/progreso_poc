-- GRAIN: 1 fila por regla de calidad de datos (rule_id) con su resultado PASS/FAIL. Sin datos a nivel registro.
CREATE OR REPLACE VIEW sem_dq_results AS
SELECT rule_id, table_name, column_name, description, severity, threshold, affected_rows, total_rows, status
FROM dq_results;
