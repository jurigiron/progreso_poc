-- Macros de la capa semántica (excepción documentada a "un objeto por archivo").
-- safe_div: cociente nulo cuando el denominador es 0 o nulo (nunca 0). Las tasas se publican con numerador y denominador.
-- Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
CREATE OR REPLACE MACRO safe_div(n, d) AS CAST(n AS DOUBLE) / NULLIF(CAST(d AS DOUBLE), 0);
