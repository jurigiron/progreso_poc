-- GRAIN: 1 fila por registro de price_list.csv (1:1 con raw_price_list). Clave: price_list_id (puede repetirse en la fuente; ver DQ-PK-price_list).
CREATE OR REPLACE TABLE stg_price_list AS
SELECT
    source_row_number,
    clean_text(price_list_id) AS price_list_id,
    clean_text(typology_id) AS typology_id,
    parse_date(valid_from) AS valid_from,
    parse_date(valid_to) AS valid_to,
    parse_money(list_price_gtq) AS list_price_gtq,
    TRUE AS is_valid,
    CAST(NULL AS VARCHAR) AS dq_issue
FROM raw_price_list;
