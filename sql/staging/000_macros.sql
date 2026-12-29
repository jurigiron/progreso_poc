-- Macros de conversión estricta para staging (excepción documentada a "un objeto por archivo").
-- Un valor no convertible devuelve NULL; la pasada DQ lo reporta (DQ-TYP-*) comparando con el texto original.
-- Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.

-- Texto: recorta espacios y trata vacío como NULL.
CREATE OR REPLACE MACRO clean_text(x) AS nullif(trim(x), '');

-- Fecha ISO estricta AAAA-MM-DD (rechaza 2025/01/04 y 2025-02-30).
CREATE OR REPLACE MACRO parse_date(x) AS
    CASE WHEN regexp_full_match(trim(x), '[0-9]{4}-[0-9]{2}-[0-9]{2}') THEN TRY_CAST(trim(x) AS DATE) END;

-- Entero estricto (rechaza 12.5).
CREATE OR REPLACE MACRO parse_int(x) AS
    CASE WHEN regexp_full_match(trim(x), '-?[0-9]+') THEN TRY_CAST(trim(x) AS INTEGER) END;

-- Monto GTQ: a lo sumo 2 decimales (sin pérdida). '-0.0' se normaliza a 0.00.
CREATE OR REPLACE MACRO parse_money(x) AS
    CASE WHEN regexp_full_match(trim(x), '-?[0-9]+(\.[0-9]{1,2})?') THEN TRY_CAST(trim(x) AS DECIMAL(14, 2)) END;

-- Decimal con signo y hasta 6 decimales (salidas simuladas, p. ej. sentimiento y propensión).
CREATE OR REPLACE MACRO parse_decimal(x) AS
    CASE WHEN regexp_full_match(trim(x), '-?[0-9]+(\.[0-9]{1,6})?') THEN TRY_CAST(trim(x) AS DECIMAL(12, 6)) END;

-- Booleano 0/1 estricto.
CREATE OR REPLACE MACRO parse_bool01(x) AS
    CASE trim(x) WHEN '1' THEN TRUE WHEN '0' THEN FALSE END;

-- Categoría: compara sin mayúsculas ni espacios contra el perfil (dq_profiles). Devuelve el valor canónico
-- o, si no está en el perfil, el texto recortado (DQ-CAT-* lo marcará inválido).
CREATE OR REPLACE MACRO norm_cat(t, col, x) AS coalesce(
    (SELECT p.value FROM dq_profiles p
      WHERE p.table_name = t AND p.column_name = col AND lower(p.value) = lower(trim(x)) LIMIT 1),
    nullif(trim(x), ''));
