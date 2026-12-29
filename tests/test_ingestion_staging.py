"""R2 y R3: ingesta, BOM, encabezados, conteos, VARCHAR en raw, tipado y banderas en staging."""
from __future__ import annotations

import csv
from pathlib import Path

import duckdb
import pytest

from pipeline import ingest
from pipeline.config import SOURCE_SCHEMAS, TABLES, ExitCode
from tests.helpers import make_raw, read_rows, run


@pytest.fixture
def db(tmp_path: Path) -> Path:
    return tmp_path / "out" / "test.duckdb"


def test_full_dataset_preserves_every_row_and_raw_is_untouched(built_db, raw_dir: Path):  # R2.3, R3.2, R3.4
    for spec in TABLES:
        n = ingest.count_data_rows(raw_dir / spec.csv_name)
        assert built_db.execute(f"SELECT count(*) FROM raw_{spec.name}").fetchone()[0] == n
        assert built_db.execute(f"SELECT count(*) FROM stg_{spec.name}").fetchone()[0] == n
    assert built_db.execute("SELECT count(*) FROM ingest_manifest WHERE sha256_before <> sha256_after").fetchone()[0] == 0
    sha = dict(built_db.execute("SELECT file_name, sha256_before FROM ingest_manifest").fetchall())  # R2.5
    assert sha == {n: ingest.sha256_file(raw_dir / n) for n in SOURCE_SCHEMAS}


def test_raw_tables_are_all_varchar(built_db):  # R2.4
    for spec in TABLES:
        types = {c: t for c, t, *_ in built_db.execute(f"DESCRIBE raw_{spec.name}").fetchall()}
        assert {t for c, t in types.items() if c != "source_row_number"} == {"VARCHAR"}


def test_staging_types_are_strict(built_db):  # R3.1
    d = {c: t for c, t, *_ in built_db.execute("DESCRIBE stg_sales").fetchall()}
    assert d["sale_date"] == "DATE" and d["closing_price_gtq"] == "DECIMAL(14,2)" and d["sale_id"] == "VARCHAR"
    d = {c: t for c, t, *_ in built_db.execute("DESCRIBE stg_market_listings").fetchall()}
    assert d["area_m2"] == "DECIMAL(12,6)" and d["withdrawn_date"] == "DATE"
    d = {c: t for c, t, *_ in built_db.execute("DESCRIBE stg_channels").fetchall()}
    assert d["is_digital"] == "BOOLEAN"
def test_is_valid_iff_dq_issue_is_null_in_every_table(built_db):  # R3.3
    for spec in TABLES:
        bad = built_db.execute(f"SELECT count(*) FROM stg_{spec.name} WHERE is_valid IS NULL OR is_valid <> (dq_issue IS NULL)").fetchone()[0]
        assert bad == 0, spec.name


def test_category_normalization_and_out_of_profile(tmp_path: Path, raw_dir: Path, db: Path):  # R3.5
    def edit(body):
        body[0][4] = " VIVIENDA "  # ruido de mayúsculas y espacios: válido tras normalizar
        body[1][4] = "industrial"  # fuera del perfil
        return body
    raw = make_raw(raw_dir, tmp_path / "raw", rows=5, edit={"market_listings.csv": edit})
    assert run(raw, db) == ExitCode.OK
    con = duckdb.connect(str(db), read_only=True)
    seg = dict(con.execute("SELECT source_row_number, segment FROM stg_market_listings").fetchall())
    assert seg[1] == "vivienda" and seg[2] == "industrial"
    issues = dict(con.execute("SELECT source_row_number, dq_issue FROM stg_market_listings").fetchall())
    assert "DQ-CAT-market_listings-segment" in issues[2] and "DQ-CAT-market_listings-segment" not in (issues[1] or "")
    con.close()
def test_missing_file_and_header_mismatch_exit_2(tmp_path: Path, raw_dir: Path, db: Path):  # R2.2, R2.6
    raw = make_raw(raw_dir, tmp_path / "raw")
    (raw / "sales.csv").unlink()
    (raw / "zones.csv").write_text("zone_id,extra\nZN01,x\n", encoding="utf-8")
    problems = ingest.validate_sources(raw)
    assert any("sales.csv" in p and "faltantes" in p for p in problems)
    assert any("zones.csv" in p and "extra" in p and "zone_name" in p for p in problems)
    assert run(raw, db) == ExitCode.SOURCES
    assert not db.exists()


@pytest.mark.parametrize("bom", [True, False])
def test_bom_and_no_bom_give_same_columns_and_first_value(tmp_path: Path, raw_dir: Path, db: Path, bom: bool):  # R2.1
    raw = make_raw(raw_dir, tmp_path / "raw", bom=bom)
    assert (raw / "zones.csv").read_bytes().startswith(b"\xef\xbb\xbf") == bom
    assert run(raw, db) == ExitCode.OK
    con = duckdb.connect(str(db), read_only=True)
    cols = [r[0] for r in con.execute("DESCRIBE raw_zones").fetchall()]
    assert cols[1] == "zone_id" and not any("\ufeff" in c for c in cols)
    assert con.execute("SELECT zone_id FROM raw_zones ORDER BY source_row_number LIMIT 1").fetchone()[0] == "ZN01"
    con.close()


def test_type_failures_are_flagged_and_rows_preserved(tmp_path: Path, raw_dir: Path, db: Path):  # R3.2
    def edit(body):
        body[0][2] = "2025-02-30"  # sale_date imposible
        body[1][4] = "12.345"  # 3 decimales: no convierte sin pérdida
        body[2][4] = "abc"
        return body
    raw = make_raw(raw_dir, tmp_path / "raw", rows=6, edit={"sales.csv": edit})
    assert run(raw, db) == ExitCode.OK
    con = duckdb.connect(str(db), read_only=True)
    assert con.execute("SELECT count(*) FROM stg_sales").fetchone()[0] == 6
    issues = dict(con.execute("SELECT source_row_number, dq_issue FROM stg_sales").fetchall())
    split = {n: set(v.split(";")) for n, v in issues.items()}  # el fixture pequeño también rompe FK; se revisa solo DQ-TYP
    assert "DQ-TYP-sales:sale_date" in split[1] and "DQ-TYP-sales:closing_price_gtq" in split[2] and "DQ-TYP-sales:closing_price_gtq" in split[3]
    assert con.execute("SELECT sale_date, is_valid FROM stg_sales WHERE source_row_number = 1").fetchone() == (None, False)
    con.close()


def test_optional_empty_fields_are_valid(tmp_path: Path, raw_dir: Path, db: Path):  # campos opcionales vacíos: válidos, sin error
    def edit(body):
        for r in body:
            r[3] = ""  # zone_id (opcional en leads)
        return body
    raw = make_raw(raw_dir, tmp_path / "raw", rows=3, edit={"leads.csv": edit})
    assert run(raw, db) == ExitCode.OK
    con = duckdb.connect(str(db), read_only=True)
    assert con.execute("SELECT count(*) FROM stg_leads WHERE zone_id IS NULL").fetchone()[0] == 3
    assert con.execute("SELECT count(*) FROM dq_exceptions WHERE rule_id LIKE 'DQ-NUL-leads-zone_id%' OR rule_id = 'DQ-FK-leads-zone_id'").fetchone()[0] == 0
    con.close()
def test_source_row_number_follows_file_order(tmp_path: Path, raw_dir: Path, db: Path):
    raw = make_raw(raw_dir, tmp_path / "raw", rows=50)
    assert run(raw, db) == ExitCode.OK
    con = duckdb.connect(str(db), read_only=True)
    ids = [r[0] for r in con.execute("SELECT lead_id FROM raw_leads ORDER BY source_row_number").fetchall()]
    with (raw / "leads.csv").open(encoding="utf-8-sig", newline="") as f:
        assert ids == [r[0] for r in list(csv.reader(f))[1:]]
    con.close()
