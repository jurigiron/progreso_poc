-- GRAIN: 1 fila por venta (sale_id) válida: reserva de una unidad. Tiempo: sale_date (reserva).
-- closing_price_gtq = precio de cierre. list_price_gtq = precio de lista vigente en sale_date (desde staging, sin unir hechos).
CREATE OR REPLACE TABLE fct_sales AS
SELECT
    s.sale_id,
    s.unit_id,
    s.sale_date,
    CAST(date_trunc('month', s.sale_date) AS DATE) AS sale_month,
    s.deed_date,
    s.closing_price_gtq,
    p.list_price_gtq
FROM stg_sales s
JOIN stg_units u ON u.unit_id = s.unit_id AND u.is_valid  -- N:1
LEFT JOIN stg_price_list p  -- N:1 (vigencias sin traslape)
    ON p.typology_id = u.typology_id AND p.is_valid AND p.valid_from <= s.sale_date
   AND (p.valid_to IS NULL OR p.valid_to >= s.sale_date)
WHERE s.is_valid
ORDER BY s.sale_id;
