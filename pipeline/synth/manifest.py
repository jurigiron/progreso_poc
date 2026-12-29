"""Escritura de los CSV (UTF-8 con BOM) y del manifiesto del generador. Sin marcas de tiempo (determinista)."""
from __future__ import annotations

import csv
import hashlib
import json
from decimal import Decimal
from pathlib import Path

from ..config import TABLES

MANIFEST_NAME = "_synth_manifest.json"


def _fmt(v) -> str:
    if v is None:
        return ""
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, float):
        return f"{v:.4f}"
    if isinstance(v, Decimal):
        return format(v, "f")
    if hasattr(v, "isoformat"):
        return v.isoformat()
    return str(v)


def write_csvs(out_dir: Path, tables: dict[str, list[dict]], money_cols: dict[str, set[str]]) -> dict[str, dict]:
    """Escribe un CSV por tabla con las columnas del registro. Devuelve {archivo: {rows, sha256}}."""
    out_dir.mkdir(parents=True, exist_ok=True)
    info: dict[str, dict] = {}
    for spec in TABLES:
        rows = tables[spec.name]
        path = out_dir / spec.csv_name
        money = money_cols.get(spec.name, set())
        with path.open("w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(spec.columns)
            for r in rows:
                w.writerow([f"{r[c]:.2f}" if c in money and isinstance(r[c], float) else _fmt(r[c]) for c in spec.columns])
        info[spec.csv_name] = {"rows": len(rows), "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    return info


def write_manifest(out_dir: Path, manifest: dict) -> Path:
    path = out_dir / MANIFEST_NAME
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return path


