"""Fixtures de sesión. Las pruebas nunca escriben en data/raw ni en data/exports: todo va a carpetas temporales."""
from __future__ import annotations

import os
from pathlib import Path

import duckdb
import pytest

from pipeline.build import main
from pipeline.config import ExitCode
from pipeline.synth.generate import generate


@pytest.fixture(scope="session", autouse=True)
def _isolated_export_dir(tmp_path_factory):
    os.environ["REM_EXPORT_DIR"] = str(tmp_path_factory.mktemp("default_exports"))
    yield
    os.environ.pop("REM_EXPORT_DIR", None)


@pytest.fixture(scope="session")
def raw_dir(tmp_path_factory) -> Path:
    """Dataset sintético completo generado una vez por sesión."""
    out = tmp_path_factory.mktemp("raw")
    generate(out)
    return out


@pytest.fixture(scope="session")
def manifest(raw_dir: Path) -> dict:
    import json

    return json.loads((raw_dir / "_synth_manifest.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def export_dir(tmp_path_factory) -> Path:
    return tmp_path_factory.mktemp("pub") / "exports"


@pytest.fixture(scope="session")
def built_db_path(raw_dir: Path, export_dir: Path, tmp_path_factory) -> Path:
    db = tmp_path_factory.mktemp("db") / "test.duckdb"
    assert main(["--raw-dir", str(raw_dir), "--db", str(db), "--export-dir", str(export_dir)]) == ExitCode.OK
    return db


@pytest.fixture(scope="session")
def built_db(built_db_path: Path) -> duckdb.DuckDBPyConnection:
    """Base construida con el dataset completo (solo lectura)."""
    con = duckdb.connect(str(built_db_path), read_only=True)
    yield con
    con.close()


@pytest.fixture(scope="session")
def published(built_db_path: Path, export_dir: Path) -> dict:
    """JSON publicados por el build completo (nombre de archivo -> documento)."""
    import json

    return {p.name: json.loads(p.read_text(encoding="utf-8")) for p in sorted(export_dir.glob("*.json"))}


@pytest.fixture(scope="session")
def results(built_db):
    """Resultados de exportación recalculados desde la base (incluyen filas de la vista y sumas ocultas)."""
    from pipeline import export_json
    from pipeline.config import load_settings

    return {r.contract.file: r for r in export_json.build_all(built_db, load_settings(), "2000-01-01T00:00:00Z")}


@pytest.fixture(scope="session")
def expected(raw_dir: Path):
    """Reglas violadas por fila según el oráculo independiente (tests/oracle.py)."""
    from tests.oracle import evaluate

    return evaluate(raw_dir)


@pytest.fixture(scope="session")
def valid(raw_dir: Path, expected):
    """Filas válidas de cada CSV (texto original) según el oráculo."""
    from tests.helpers import read_rows

    return {t: [r for r, s in zip(read_rows(raw_dir / f"{t}.csv"), expected[t]) if not s] for t in expected}
