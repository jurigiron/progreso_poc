"""Source_Validator, checksums y landing raw_* (todo VARCHAR) con manejo de BOM UTF-8."""

from __future__ import annotations

import csv
import hashlib
from pathlib import Path

import duckdb

from .config import SOURCE_SCHEMAS, TABLES, TableSpec

BOM = b"\xef\xbb\xbf"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def read_header(path: Path) -> list[str]:
    """Lee el encabezado descartando el BOM (utf-8-sig) y soportando CRLF."""
    with path.open(encoding="utf-8-sig", newline="") as f:
        return next(csv.reader(f), [])


def count_data_rows(path: Path) -> int:
    """Conteo independiente de registros de datos con el módulo csv."""
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        next(reader, None)
        return sum(1 for _ in reader)


def validate_sources(raw_dir: Path) -> list[str]:
    """Devuelve todos los problemas de fuentes juntos (lista vacía = válido)."""
    problems: list[str] = []
    missing = [name for name in SOURCE_SCHEMAS if not (raw_dir / name).is_file()]
    if missing:
        problems.append("Archivos faltantes: " + ", ".join(missing))
    for name, expected in SOURCE_SCHEMAS.items():
        path = raw_dir / name
        if not path.is_file():
            continue
        header = read_header(path)
        empty = [i + 1 for i, c in enumerate(header) if not c.strip()]
        if empty:
            problems.append(f"{name}: nombres de columna vacíos en posiciones {empty}")
        dups = sorted({c for c in header if header.count(c) > 1 and c.strip()})
        if dups:
            problems.append(f"{name}: columnas duplicadas {dups}")
        absent = [c for c in expected if c not in header]
        extra = [c for c in header if c not in expected]
        if absent or extra:
            problems.append(f"{name}: columnas faltantes {absent}, columnas inesperadas {extra}")
    return problems


def _land(con: duckdb.DuckDBPyConnection, spec: TableSpec, path: Path) -> int:
    """Carga el CSV en raw_<name>, todo VARCHAR, con source_row_number (orden del archivo)."""
    names = ", ".join(f"'{c}'" for c in spec.columns)  # constantes del registro, no entrada externa
    con.execute(
        f"""
        CREATE OR REPLACE TABLE raw_{spec.name} AS
        SELECT CAST(row_number() OVER () AS BIGINT) AS source_row_number, *
        FROM read_csv(?, header = true, names = [{names}], all_varchar = true)
        """,
        [str(path)],
    )
    return con.execute(f"SELECT count(*) FROM raw_{spec.name}").fetchone()[0]


def land_raw(con: duckdb.DuckDBPyConnection, raw_dir: Path) -> list[dict]:
    """Landing de los 8 CSV y creación de ingest_manifest. Devuelve las filas del manifiesto."""
    con.execute("SET threads = 1")  # orden de filas estable para source_row_number
    rows: list[dict] = []
    for spec in TABLES:
        path = raw_dir / spec.csv_name
        landed = _land(con, spec, path)
        with path.open("rb") as f:
            has_bom = f.read(3) == BOM
        rows.append(
            {
                "file_name": spec.csv_name,
                "size_bytes": path.stat().st_size,
                "sha256_before": sha256_file(path),
                "sha256_after": None,
                "has_bom": has_bom,
                "header_columns": len(read_header(path)),
                "csv_data_rows": count_data_rows(path),
                "landed_rows": landed,
            }
        )
        _check_no_bom_residue(con, spec)
    con.execute(
        """CREATE OR REPLACE TABLE ingest_manifest (
            file_name VARCHAR, size_bytes BIGINT, sha256_before VARCHAR, sha256_after VARCHAR,
            has_bom BOOLEAN, header_columns INTEGER, csv_data_rows BIGINT, landed_rows BIGINT)"""
    )
    con.executemany(
        "INSERT INTO ingest_manifest VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [tuple(r.values()) for r in rows],
    )
    return rows


def _check_no_bom_residue(con: duckdb.DuckDBPyConnection, spec: TableSpec) -> None:
    cols = [r[0] for r in con.execute(f"DESCRIBE raw_{spec.name}").fetchall()]
    if any("\ufeff" in c for c in cols):
        raise RuntimeError(f"raw_{spec.name}: un nombre de columna contiene BOM")
    first = spec.columns[0]
    n = con.execute(f"SELECT count(*) FROM raw_{spec.name} WHERE {first} LIKE '\ufeff%'").fetchone()[0]
    if n:
        raise RuntimeError(f"raw_{spec.name}: {n} valores de {first} comienzan con BOM")


def verify_row_counts(con: duckdb.DuckDBPyConnection, raw_dir: Path) -> list[str]:
    """Compara filas del CSV (módulo csv), raw_* y stg_*. Devuelve discrepancias."""
    problems = []
    for spec in TABLES:
        csv_rows = count_data_rows(raw_dir / spec.csv_name)
        raw_rows = con.execute(f"SELECT count(*) FROM raw_{spec.name}").fetchone()[0]
        stg_rows = con.execute(f"SELECT count(*) FROM stg_{spec.name}").fetchone()[0]
        if not csv_rows == raw_rows == stg_rows:
            problems.append(f"{spec.name}: csv={csv_rows}, raw={raw_rows}, stg={stg_rows}")
    return problems


def finalize_checksums(con: duckdb.DuckDBPyConnection, raw_dir: Path) -> list[str]:
    """Registra sha256_after y devuelve los archivos cuyo checksum cambió."""
    changed = []
    for spec in TABLES:
        after = sha256_file(raw_dir / spec.csv_name)
        con.execute("UPDATE ingest_manifest SET sha256_after = ? WHERE file_name = ?", [after, spec.csv_name])
        before = con.execute(
            "SELECT sha256_before FROM ingest_manifest WHERE file_name = ?", [spec.csv_name]
        ).fetchone()[0]
        if before != after:
            changed.append(spec.csv_name)
    return changed
