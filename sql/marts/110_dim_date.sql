-- GRAIN: 1 fila por día natural del periodo del dataset (dataset_period_start_date a dim_date_end_date). Clave: date_day.
-- Generada con SQL; no existe CSV de fechas.
CREATE OR REPLACE TABLE dim_date AS
SELECT
    CAST(g.d AS DATE) AS date_day,
    CAST(date_trunc('month', g.d) AS DATE) AS month_start_date,
    CAST(date_trunc('quarter', g.d) AS DATE) AS quarter_start_date,
    year(g.d) AS year_number,
    month(g.d) AS month_number,
    list_element(['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
                  'octubre', 'noviembre', 'diciembre'], month(g.d)) AS month_name_es,
    isodow(g.d) IN (6, 7) AS is_weekend
FROM generate_series(
        CAST((SELECT value FROM dq_config WHERE key = 'dataset_period_start_date') AS DATE),
        CAST((SELECT value FROM dq_config WHERE key = 'dim_date_end_date') AS DATE),
        INTERVAL 1 DAY) AS g(d)
ORDER BY date_day;
