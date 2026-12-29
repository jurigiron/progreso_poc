"""R10: publicación atómica, idempotencia, códigos de salida y reconstrucción desde cero."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path

import pytest

from pipeline import audit, build as build_mod, export_json, export_validate
from pipeline.audit import AuditReport
from pipeline.config import ExitCode
from pipeline.contracts import CONTRACTS
from tests.helpers import make_raw, read_rows


def tree_hash(d: Path) -> str:
    h = hashlib.sha256()
    for p in sorted(d.rglob("*")):
        if p.is_file():
            h.update(p.relative_to(d).as_posix().encode() + p.read_bytes())
    return h.hexdigest()


def run(raw: Path, db: Path, exports: Path) -> int:
    return build_mod.main(["--raw-dir", str(raw), "--db", str(db), "--export-dir", str(exports)])


@pytest.fixture
def published_dir(raw_dir: Path, tmp_path: Path) -> Path:
    exports = tmp_path / "exports"
    assert run(raw_dir, tmp_path / "db" / "a.duckdb", exports) == ExitCode.OK
    return exports


def test_rebuild_from_scratch_is_idempotent(raw_dir: Path, tmp_path: Path, published_dir: Path):  # R10.5, R10.6
    first = {f["file"]: f["content_sha256"] for f in json.loads((published_dir / "manifest.json").read_text())["files"]}
    second_dir = tmp_path / "again"
    assert run(raw_dir, tmp_path / "other" / "b.duckdb", second_dir) == ExitCode.OK
    second = {f["file"]: f["content_sha256"] for f in json.loads((second_dir / "manifest.json").read_text())["files"]}
    assert first == second and len(first) == 21 and len(first) == len(CONTRACTS)
    assert not list(tmp_path.glob("*.tmp")) and not list(tmp_path.glob("*.previous"))


def test_failed_builds_leave_published_json_untouched(raw_dir: Path, tmp_path: Path, published_dir: Path, monkeypatch):  # R10.3
    before = tree_hash(published_dir)
    # 1) fuente inválida (falta un CSV): código 2
    bad = make_raw(raw_dir, tmp_path / "raw", rows=5)
    (bad / "sales.csv").unlink()
    assert run(bad, tmp_path / "db" / "c.duckdb", published_dir) == ExitCode.SOURCES
    # 2) regla BLOCKING en FAIL: código 8 (cobertura de 36 meses ausente en un dataset pequeño)
    small = make_raw(raw_dir, tmp_path / "small", rows=40)
    assert run(small, tmp_path / "db" / "d.duckdb", published_dir) == ExitCode.DQ_BLOCKING_FAIL
    # 3) exportación inválida: código 6
    monkeypatch.setattr(export_validate, "validate_all", lambda *a, **k: ["error simulado"])
    assert run(raw_dir, tmp_path / "db" / "e.duckdb", published_dir) == ExitCode.EXPORT_INVALID
    monkeypatch.undo()
    # 4) fuga detectada por la auditoría: código 9
    monkeypatch.setattr(audit, "run", lambda *a, **k: AuditReport(leaks=[{"file": "x", "column": "n", "key": [], "recovered_value": "1"}]))
    assert run(raw_dir, tmp_path / "db" / "f.duckdb", published_dir) == ExitCode.AUDIT_FAIL
    monkeypatch.undo()
    # 5) falla al publicar a mitad del intercambio: se restaura lo anterior
    real = os.replace
    calls = {"n": 0}

    def flaky(src, dst):
        calls["n"] += 1
        if calls["n"] == 2:  # primer replace mueve lo publicado a .previous; el segundo falla
            raise OSError("fallo simulado")
        return real(src, dst)

    monkeypatch.setattr(export_json.os, "replace", flaky)
    assert run(raw_dir, tmp_path / "db" / "g.duckdb", published_dir) == ExitCode.INTERNAL
    monkeypatch.undo()
    assert tree_hash(published_dir) == before
    assert not list(published_dir.parent.glob("*.tmp")) and not list(published_dir.parent.glob("*.previous"))


def test_distinct_exit_codes_for_each_failure_class():  # R10.4
    codes = {ExitCode.SOURCES, ExitCode.INGEST_INTEGRITY, ExitCode.EXPORT_INVALID, ExitCode.DQ_BLOCKING_FAIL, ExitCode.AUDIT_FAIL, ExitCode.SYNTH, ExitCode.SQL}
    assert len({int(c) for c in codes}) == len(codes) and ExitCode.OK == 0


def test_allow_dq_fail_never_publishes(raw_dir: Path, tmp_path: Path):
    small = make_raw(raw_dir, tmp_path / "small", rows=40)
    exports = tmp_path / "exports"
    assert build_mod.main(["--raw-dir", str(small), "--db", str(tmp_path / "x.duckdb"), "--export-dir", str(exports), "--allow-dq-fail"]) == 0
    assert not exports.exists()


def test_synth_flag_regenerates_identical_csv_and_builds(tmp_path: Path, raw_dir: Path):
    out = tmp_path / "raw"
    code = build_mod.main(["--synth", "--raw-dir", str(out), "--db", str(tmp_path / "s.duckdb"), "--export-dir", str(tmp_path / "ex")])
    assert code == ExitCode.OK
    for name in ("units.csv", "sales.csv", "leads.csv"):
        assert (out / name).read_bytes() == (raw_dir / name).read_bytes()
    assert read_rows(out / "zones.csv")
