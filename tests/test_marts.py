"""R4: llaves, grano y conteos de los marts."""
from __future__ import annotations
import pytest
from pipeline.config import FK_RULES, MART_OF, SPEC
@pytest.mark.parametrize("stg,mart", sorted(MART_OF.items()))
def test_mart_rows_equal_valid_staging_rows_and_pk_unique(built_db, stg, mart):
    n_valid = built_db.execute(f"SELECT count(*) FROM stg_{stg} WHERE is_valid").fetchone()[0]
    pk = SPEC[stg].pk[0]
    n, d, nulls = built_db.execute(f"SELECT count(*), count(DISTINCT {pk}), count(*) FILTER (WHERE {pk} IS NULL) FROM {mart}").fetchone()
    assert n == n_valid == d and nulls == 0  # sin multiplicación de filas por las uniones
def test_every_foreign_key_resolves_in_marts(built_db):
    for child, col, parent, pcol in FK_RULES:
        cm, pm = MART_OF[child], MART_OF[parent]
        orphans = built_db.execute(f"SELECT count(*) FROM {cm} c WHERE c.{col} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM {pm} p WHERE p.{pcol} = c.{col})").fetchone()[0]
        assert orphans == 0, (child, col)
def test_dim_date_covers_36_months(built_db):
    assert built_db.execute("SELECT count(DISTINCT month_start_date), min(date_day), max(date_day) FROM dim_date").fetchone() == (36, __import__("datetime").date(2022, 1, 1), __import__("datetime").date(2024, 12, 31))
def test_snapshot_grain_is_one_row_per_unit_and_month(built_db):
    assert built_db.execute("SELECT count(*) - count(DISTINCT (unit_id, snapshot_month)) FROM fct_unit_status_snapshot").fetchone()[0] == 0
def test_every_sale_and_snapshot_has_a_list_price_in_force(built_db):
    assert built_db.execute("SELECT count(*) FROM fct_sales WHERE list_price_gtq IS NULL").fetchone()[0] == 0
    assert built_db.execute("SELECT count(*) FROM fct_unit_status_snapshot WHERE list_price_gtq IS NULL").fetchone()[0] == 0
def test_price_list_versions_do_not_overlap(built_db):
    assert built_db.execute("""SELECT count(*) FROM fct_price_list a JOIN fct_price_list b
        ON a.typology_id = b.typology_id AND a.price_list_id < b.price_list_id
        AND a.valid_from <= coalesce(b.valid_to, DATE '9999-12-31') AND b.valid_from <= coalesce(a.valid_to, DATE '9999-12-31')""").fetchone()[0] == 0
    assert built_db.execute("SELECT count(*) FROM (SELECT typology_id FROM fct_price_list WHERE is_current GROUP BY 1 HAVING count(*) > 1)").fetchone()[0] == 0
def test_lead_milestones_are_ordered(built_db):
    assert built_db.execute("""SELECT count(*) FROM fct_lead WHERE contacted_date < created_date OR visit_date < contacted_date
        OR proposal_date < visit_date OR reservation_date < proposal_date OR deed_date < reservation_date""").fetchone()[0] == 0
