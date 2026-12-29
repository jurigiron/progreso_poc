-- GRAIN: 1 fila por versión de precio de lista de una tipología (price_list_id). Vigencia [valid_from, valid_to]; valid_to nulo = vigente.
-- Precio de lista: NO es precio de cierre.
CREATE OR REPLACE TABLE fct_price_list AS
SELECT
    price_list_id,
    typology_id,
    valid_from,
    valid_to,
    list_price_gtq,
    valid_to IS NULL AS is_current
FROM stg_price_list
WHERE is_valid
ORDER BY price_list_id;
