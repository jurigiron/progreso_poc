"""R5.6 y R6.8: análisis estático del SQL. Sin uniones hecho-hecho, un objeto por archivo, GRAIN declarado."""
from __future__ import annotations

import re
from pathlib import Path

import pytest

SQL = Path(__file__).resolve().parent.parent / "sql"
FILES = sorted(p for layer in ("marts", "semantic") for p in (SQL / layer).rglob("*.sql") if not p.name.startswith("300_"))


def _strip(sql: str) -> str:
    return re.sub(r"--[^\n]*", "", sql)


def fact_references(sql: str) -> set[str]:
    """Relaciones fct_* leídas en FROM o JOIN (excluye la que se está creando)."""
    return set(re.findall(r"\b(?:FROM|JOIN)\s+(fct_\w+)", _strip(sql), flags=re.IGNORECASE))


def creates(sql: str) -> list[str]:
    return re.findall(r"\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:TABLE|VIEW)\s+(\w+)", _strip(sql), flags=re.IGNORECASE)


@pytest.mark.parametrize("path", FILES, ids=lambda p: p.name)
def test_no_fact_to_fact_joins_one_object_and_grain(path: Path):
    sql = path.read_text(encoding="utf-8")
    assert len(fact_references(sql)) <= 1, "unión de hechos con hechos (agregar primero a un grano común)"
    assert len(creates(sql)) == 1, "un objeto SQL por archivo"
    assert "-- GRAIN:" in sql
    assert creates(sql)[0].startswith(("dim_", "fct_", "sem_"))


def test_checker_catches_fact_to_fact_join_canary():  # el chequeo detectaría el ataque
    bad = "CREATE TABLE sem_x AS SELECT * FROM fct_sales s JOIN fct_nbo_offers o ON o.offer_id = s.offer_id"
    assert fact_references(bad) == {"fct_sales", "fct_nbo_offers"}
    ok = "CREATE VIEW sem_y AS SELECT a.x FROM (SELECT x FROM fct_sales GROUP BY x) a JOIN dim_channel d ON d.x = a.x"
    assert fact_references(ok) == {"fct_sales"}


def test_marts_and_semantic_exist():
    assert any(p.parent.name == "marts" for p in FILES)

REVENUE = re.compile(r"revenue|income|profit|margin|ingreso|rentabilidad", re.IGNORECASE)
def _columns(sql: str) -> list[str]:
    return re.findall(r"\bAS\s+(\w+)\s*[,\n]", _strip(sql) + "\n", flags=re.IGNORECASE)
@pytest.mark.parametrize("path", FILES, ids=lambda p: p.name)
def test_no_revenue_language_in_columns_unless_projected_and_simulated(path: Path):
    for col in _columns(path.read_text(encoding="utf-8")):
        if REVENUE.search(col):
            assert "projected" in col and "simulated" in col, col
def test_simulated_columns_end_with_simulated_suffix():
    for path in FILES:
        for col in _columns(path.read_text(encoding="utf-8")):
            if "simulated" in col:
                assert col.endswith("_simulated"), (path.name, col)
def test_semantic_sql_never_sums_snapshot_across_months():
    text = " ".join(p.read_text(encoding="utf-8") for p in (SQL / "semantic").rglob("*.sql"))
    assert not re.search(r"sum\(\s*(units_count|available_units_count|opening_available_units_count)", _strip(text), flags=re.IGNORECASE)
