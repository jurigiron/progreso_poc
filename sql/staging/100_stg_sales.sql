-- GRAIN: 1 fila por registro de sales.csv (1:1 con raw_sales). Clave: sale_id (puede repetirse en la fuente; ver DQ-PK-sales).
CREATE OR REPLACE TABLE stg_sales AS
SELECT
    source_row_number,
    clean_text(sale_id) AS sale_id,
    clean_text(unit_id) AS unit_id,
    parse_date(sale_date) AS sale_date,
    parse_date(deed_date) AS deed_date,
    parse_money(closing_price_gtq) AS closing_price_gtq,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_sales;
