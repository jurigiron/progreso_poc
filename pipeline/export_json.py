"""Exportación de JSON estático desde vistas sem_ (sin cálculo de KPIs; solo supresión de divulgación).

Escribe a una carpeta temporal; la publicación solo ocurre tras validar contratos, privacidad y auditoría (ver build.py).
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

import duckdb

from .config import DISCLAIMER
from .contracts import CONTRACTS, OTHER, WARNING_TEXTS, Contract

FLAGS = ("suppressed", "is_other_bucket", "small_sample")


@dataclass
class FileResult:
    contract: Contract
    columns: list[str]
    doc: dict
    text: str = ""
    hidden: dict = field(default_factory=dict)  # medida -> suma de celdas suprimidas que NO se publican en "Otros"
    view_rows: list[dict] = field(default_factory=list)


# ---------- serialización determinista ----------
def dumps(o) -> str:
    if o is None:
        return "null"
    if o is True:
        return "true"
    if o is False:
        return "false"
    if isinstance(o, Decimal):
        return format(o, "f")
    if isinstance(o, int):
        return str(o)
    if isinstance(o, float):
        if o != o or o in (float("inf"), float("-inf")):
            raise ValueError("valor no finito en la exportación")
        return repr(o)
    if isinstance(o, date):
        return '"' + o.isoformat() + '"'
    if isinstance(o, str):
        return json.dumps(o, ensure_ascii=False)
    if isinstance(o, dict):
        return "{" + ",".join(dumps(str(k)) + ":" + dumps(v) for k, v in o.items()) + "}"
    if isinstance(o, (list, tuple)):
        return "[" + ",".join(dumps(v) for v in o) + "]"
    raise TypeError(type(o))


def _kind(duck_type: str) -> str:
    t = duck_type.upper()
    if t.startswith("DECIMAL") or t in ("DOUBLE", "FLOAT"):
        return "number"
    if t in ("BIGINT", "INTEGER", "HUGEINT", "SMALLINT"):
        return "integer"
    if t == "DATE":
        return "date"
    if t == "BOOLEAN":
        return "boolean"
    return "string"


def _unit(name: str) -> str | None:
    if "_gtq" in name:
        return "GTQ"
    if "_m2" in name:
        return "m2"
    if name.endswith("_rate"):
        return "ratio"
    if name.endswith("_ratio"):
        return "ratio"
    if "days" in name:
        return "days"
    if "_pct" in name:
        return "percent"
    if name.endswith(("_count", "_count_simulated")) or "units_sold_simulated" in name:
        return "count"
    return None
def _simulated(name: str) -> bool:
    return "simulated" in name


# ---------- supresión ----------
def _gkey(c: Contract, r: dict):
    return tuple((r[g] is None, r[g] if r[g] is not None else 0) for g in c.grain) + (r["is_other_bucket"],)


def _partition(c: Contract, r: dict):
    kind = c.partition[0]
    if kind == "series":
        _, keys, month = c.partition
        return ("series", *[r[k] for k in keys]), {month: None}
    _, keys, cat, extras = c.partition
    return ("cat", *[r[k] for k in keys]), {cat: OTHER, **{e: None for e in extras}}


def suppress(c: Contract, rows: list[dict], min_cell: int) -> tuple[list[dict], dict]:
    """Aplica min_cell_size sobre la base de cada celda. Devuelve filas finales y las sumas ocultas (no publicadas)."""
    for r in rows:
        r["suppressed"], r["is_other_bucket"] = False, False
    hidden: dict = defaultdict(Decimal)
    if c.exempt or not c.base:
        rows.sort(key=lambda r: _gkey(c, r))
        return rows, hidden
    meas = set(c.additive) | set(c.ratios)

    def base(r):
        return r[c.base] if r[c.base] is not None else 0

    def blank(r):
        for m in meas:
            r[m] = None
        r["suppressed"] = True

    parts: dict = defaultdict(list)
    for r in rows:
        parts[_partition(c, r)[0]].append(r)
    extra = []
    for cells in parts.values():
        small = [x for x in cells if base(x) < min_cell]
        if not small:
            continue
        pool = sorted((x for x in cells if base(x) >= min_cell), key=lambda x: (base(x), _gkey(c, x)))
        absorbed, total = list(small), sum(base(x) for x in small)
        while total < min_cell and pool:  # supresión complementaria: evita recuperar la celda por diferencia
            x = pool.pop(0)
            absorbed.append(x)
            total += base(x)
        if total >= min_cell:
            first = absorbed[0]
            over = _partition(c, first)[1]
            other = {k: None for k in first}
            for k in first:
                if k not in meas and k not in over and k not in FLAGS:
                    vals = {x[k] for x in absorbed}
                    other[k] = first[k] if len(vals) == 1 else None
            other.update(over)
            for m in c.additive:
                other[m] = sum((x[m] for x in absorbed if x[m] is not None), 0 if all(isinstance(x[m], int) for x in absorbed) else Decimal(0))
            for m in c.ratios:
                other[m] = None  # las tasas se recalculan desde componentes; no hay lógica de KPI en Python
            other["suppressed"], other["is_other_bucket"] = False, True
            extra.append(other)
        else:
            for x in absorbed:
                for m in c.additive:
                    hidden[m] += Decimal(x[m] or 0)
        for x in absorbed:
            blank(x)
    out = rows + extra
    out.sort(key=lambda r: _gkey(c, r))
    return out, hidden


# ---------- documento ----------
def _period(settings: dict) -> dict:
    s = date.fromisoformat(settings["dataset"]["period_start_date"])
    e = date.fromisoformat(settings["dataset"]["period_end_date"])
    return {"start_month": date(s.year, s.month, 1).isoformat(), "end_month": date(e.year, e.month, 1).isoformat()}


def build_file(con: duckdb.DuckDBPyConnection, c: Contract, settings: dict, generated_at: str) -> FileResult:
    desc = con.execute(f"DESCRIBE {c.view}").fetchall()
    cols = [d[0] for d in desc]
    types = {d[0]: _kind(d[1]) for d in desc}
    cur = con.execute(f"SELECT {', '.join(cols)} FROM {c.view}")
    view_rows = [dict(zip(cols, t)) for t in cur.fetchall()]
    rows = [dict(r) for r in view_rows]
    min_cell = settings["export"]["min_cell_size"]
    small_n = settings["export"]["small_sample_threshold"]
    rows, hidden = suppress(c, rows, min_cell)
    for r in rows:
        if c.small_sample_on is None or r["suppressed"]:
            r["small_sample"] = None if r["suppressed"] else False
        else:
            n = r[c.small_sample_on]
            r["small_sample"] = n is not None and n < small_n
    columns = []
    for name in cols:
        role = "ratio" if name in c.ratios else "measure" if name in c.additive else "dimension" if name in c.grain else "attribute"
        columns.append({"name": name, "type": types[name], "unit": _unit(name), "role": role, "simulated": _simulated(name)})
    columns += [{"name": f, "type": "boolean", "unit": None, "role": "flag", "simulated": False} for f in FLAGS]
    doc = {
        "schema_version": settings["export"]["schema_version"],
        "file": c.file,
        "source_view": c.view,
        "generated_at": generated_at,
        "synthetic": True,
        "disclaimer": DISCLAIMER,
        "period": _period(settings),
        "grain": list(c.grain),
        "min_cell_size": min_cell,
        "small_sample_threshold": small_n if c.small_sample_on else None,
        "small_sample_on": c.small_sample_on,
        "columns": columns,
        "ratios": {n: {"numerator": [{"column": col, "sign": s} for col, s in r.numerator], "denominator": r.denominator, "scale": r.scale}
                   for n, r in c.ratios.items()},
        "filters": {"supported": c.supported, "not_applicable": list(c.not_applicable)},
        "warnings": [{"code": w, "text": WARNING_TEXTS[w]} for w in c.warnings],
        "snapshot_columns": list(c.snapshot),
        "assumptions": settings[c.assumptions] if c.assumptions else None,
        "suppressed_cell_count": sum(1 for r in rows if r["suppressed"]),
        "rows": [{k: r.get(k) for k in [*cols, *FLAGS]} for r in rows],
    }
    return FileResult(c, cols, doc, dumps(doc) + "\n", dict(hidden), view_rows)


def content_sha(res: FileResult) -> str:
    doc = {**res.doc, "generated_at": ""}
    return hashlib.sha256((dumps(doc) + "\n").encode("utf-8")).hexdigest()


def build_all(con, settings: dict, generated_at: str | None = None) -> list[FileResult]:
    ts = generated_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return [build_file(con, c, settings, ts) for c in CONTRACTS]


def build_manifest(results: list[FileResult], source_counts: list[tuple[str, int]], dq_summary: list[tuple], settings: dict,
                   generated_at: str, config_sha: str) -> dict:
    return {
        "schema_version": settings["export"]["schema_version"],
        "generated_at": generated_at,
        "synthetic": True,
        "disclaimer": DISCLAIMER,
        "period": _period(settings),
        "min_cell_size": settings["export"]["min_cell_size"],
        "small_sample_threshold": settings["export"]["small_sample_threshold"],
        "config_sha256": config_sha,
        "dq_summary": [{"severity": s, "status": st, "rules": n} for s, st, n in dq_summary],
        "source_row_counts": [{"entity": e, "data_rows": n} for e, n in source_counts],
        "suppressed_cell_count_total": sum(r.doc["suppressed_cell_count"] for r in results),
        "files": [{
            "file": r.contract.file, "source_view": r.contract.view, "row_count": len(r.doc["rows"]),
            "suppressed_cell_count": r.doc["suppressed_cell_count"], "size_bytes": len(r.text.encode("utf-8")),
            "sha256": hashlib.sha256(r.text.encode("utf-8")).hexdigest(), "content_sha256": content_sha(r),
        } for r in results],
    }


def write_tmp(tmp_dir: Path, results: list[FileResult], manifest: dict) -> None:
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)
    for r in results:
        (tmp_dir / r.contract.file).write_bytes(r.text.encode("utf-8"))
    (tmp_dir / "manifest.json").write_bytes((dumps(manifest) + "\n").encode("utf-8"))


def publish(tmp_dir: Path, final_dir: Path) -> list[str]:
    """Publica el contenido validado de tmp_dir en final_dir mediante intercambio de carpetas con reversión.

    Si algo falla, final_dir queda exactamente como estaba (R10.3).
    """
    names = sorted(p.name for p in tmp_dir.glob("*.json"))
    backup = final_dir.with_name(final_dir.name + ".previous")
    if backup.exists():
        shutil.rmtree(backup)
    final_dir.parent.mkdir(parents=True, exist_ok=True)
    had_previous = final_dir.exists()
    try:
        if had_previous:
            os.replace(final_dir, backup)
        os.replace(tmp_dir, final_dir)
    except Exception:
        if had_previous and backup.exists() and not final_dir.exists():
            os.replace(backup, final_dir)
        raise
    if backup.exists():
        shutil.rmtree(backup)
    return names
