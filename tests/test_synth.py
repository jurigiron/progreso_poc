"""R1: generador determinista, 14 CSV con BOM, anomalías con conteo exacto y registros disjuntos."""
from __future__ import annotations
import re
from pathlib import Path
from pipeline.config import SOURCE_SCHEMAS, load_settings
from pipeline.synth.generate import generate
from tests.helpers import read_rows
def test_fourteen_csv_with_bom_and_exact_headers(raw_dir: Path):
    assert len(SOURCE_SCHEMAS) == 14
    for name, cols in SOURCE_SCHEMAS.items():
        data = (raw_dir / name).read_bytes()
        assert data.startswith(b"\xef\xbb\xbf"), name
        assert list(read_rows(raw_dir / name)[0]) == list(cols)
def test_same_seed_gives_same_bytes(tmp_path: Path, raw_dir: Path):
    generate(tmp_path)
    for name in SOURCE_SCHEMAS:
        assert (tmp_path / name).read_bytes() == (raw_dir / name).read_bytes(), name
def test_36_months_and_volumes(raw_dir: Path, manifest: dict):
    cfg = load_settings()
    assert cfg["dataset"]["period_start_date"] == "2022-01-01" and cfg["dataset"]["period_end_date"] == "2024-12-31"
    months = {r["snapshot_month"] for r in read_rows(raw_dir / "unit_status_snapshots.csv") if r["snapshot_month"]}
    assert len({m for m in months if m <= "2024-12-01"}) == 36
    assert len(read_rows(raw_dir / "demand_signals.csv")) == 36 * 10 * 3
def test_anomaly_counts_are_exact_per_type_and_about_two_percent(manifest: dict):
    by_table: dict[str, list[dict]] = {}
    for a in manifest["anomalies"]:
        by_table.setdefault(a["table"], []).append(a)
    assert set(by_table) == {"sales", "market_listings", "leads", "crm_stage_events", "unit_status_snapshots"}
    for table, entries in by_table.items():
        assert len(entries) == 5 and len({e["rule_id"] for e in entries}) == 5
        counts = [e["count"] for e in entries]
        assert max(counts) - min(counts) <= 1  # reparto de un total fijo entre 5 tipos
        base = manifest["base_stats"][table]
        assert sum(counts) == round(0.02 * base), table
def test_anomalies_hit_disjoint_records(raw_dir: Path, valid, expected):
    # cada fila inválida de las tablas con anomalías tiene exactamente una causa primaria (sin solaparse), salvo la cascada
    for table in ("sales", "market_listings", "leads", "unit_status_snapshots"):
        for issues in expected[table]:
            primary = {i for i in issues if not i.startswith("DQ-CAS")}
            assert len(primary) <= 1, (table, issues)
def test_no_personal_data_or_real_names(raw_dir: Path):
    text = " ".join((raw_dir / n).read_text(encoding="utf-8-sig") for n in ("projects.csv", "competitors.csv", "market_sources.csv", "channels.csv", "zones.csv"))
    assert not re.search(r"@|\+502|\bDPI\b|\bNIT\b", text)
    assert all("(demo)" in r["project_name"] for r in read_rows(raw_dir / "projects.csv"))
    assert all("(demo)" in r["competitor_name"] for r in read_rows(raw_dir / "competitors.csv"))
    assert not re.search(r"cemento|progreso", text, re.IGNORECASE)
def test_snapshot_status_is_consistent_with_sales(raw_dir: Path, valid, manifest):
    # las ventas con anomalía inyectada salen de `valid`, pero su unidad conserva el estado del generador: se usa el CSV completo
    sold = {s["unit_id"]: s for s in read_rows(raw_dir / "sales.csv")}
    orphan_units: set[str] = set()
    for r in valid["unit_status_snapshots"]:
        s = sold.get(r["unit_id"])
        if s and s["sale_date"] <= "2024-12-31" and r["snapshot_month"] > s["sale_date"][:7] + "-31":
            assert r["unit_status"] != "disponible"
        if s is None and r["unit_status"] != "disponible":
            orphan_units.add(r["unit_id"])
    orphans = next(a["count"] for a in manifest["anomalies"] if a["rule_id"] == "DQ-FK-sales-unit_id")
    assert len(orphan_units) <= orphans  # solo las ventas con unit_id huérfano dejan una unidad vendida sin venta enlazada
