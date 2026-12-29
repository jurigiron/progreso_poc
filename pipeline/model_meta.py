"""Metadatos del modelo (nodos, relaciones y linaje) para el explorador interactivo del frontend.

Se derivan del código real: columnas de la base construida (DESCRIBE), granos de los comentarios `-- GRAIN:` del SQL,
referencias FROM/JOIN de las vistas semánticas, contratos JSON y el diccionario de KPIs. No contiene datos ni conteos.
`python -m pipeline.model_meta` escribe frontend/src/lib/model.json (una prueba verifica que está al día).
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import duckdb

from .config import DEFAULT_DB_PATH, FK_RULES, MART_OF, ROOT, SPEC, SQL_DIR
from .contracts import CONTRACTS

OUT = ROOT / "frontend" / "src" / "lib" / "model.json"
DOMAIN = {"fct_unit_status_snapshot": "Inventario", "fct_sales": "Ventas", "fct_price_list": "Pricing", "fct_market_listing": "Mercado",
          "fct_demand_signal": "Mercado", "fct_lead": "CRM", "fct_crm_stage_event": "CRM"}
DIM_KEYS = {"unit_id": "dim_unit", "typology_id": "dim_typology", "competitor_id": "dim_competitor", "source_id": "dim_source",
            "zone_id": "dim_zone", "channel_id": "dim_channel", "project_id": "dim_project"}
TIME_COL = {"price_list": "valid_from", "unit_status_snapshots": "snapshot_month", "sales": "sale_date", "market_listings": "published_date",
            "demand_signals": "signal_month", "leads": "created_date", "crm_stage_events": "event_date"}
KPI_DOC = ROOT / "docs" / "kpi_dictionary.md"


def _grain(sql_text: str) -> str:
    m = re.search(r"^-- GRAIN:\s*(.+)$", sql_text, flags=re.MULTILINE)
    return m.group(1).strip() if m else ""


def _marts(con: duckdb.DuckDBPyConnection) -> list[dict]:
    inv = {v: k for k, v in MART_OF.items()}
    out = []
    for path in sorted((SQL_DIR / "marts").glob("*.sql")):
        name = re.search(r"CREATE OR REPLACE TABLE (\w+)", path.read_text(encoding="utf-8")).group(1)
        table = inv.get(name)
        out.append({
            "id": name,
            "kind": "dimension" if name.startswith("dim_") else "fact",
            "domain": DOMAIN.get(name, "Conformada"),
            "grain": _grain(path.read_text(encoding="utf-8")),
            "pk": list(SPEC[table].pk) if table else ["date_day"],
            "time_column": TIME_COL.get(table) if table else None,
            "source_csv": f"{table}.csv" if table else None,
            "source_table": table,
            "columns": [c for c, *_ in con.execute(f"DESCRIBE {name}").fetchall()],
        })
    return out


def _edges(marts: list[dict]) -> list[dict]:
    by = {m["id"]: m for m in marts}
    edges: list[dict] = []
    for m in marts:
        if m["kind"] != "fact":
            continue
        for col, dim in DIM_KEYS.items():  # llaves a dimensiones conformadas (N:1)
            if col in m["columns"] and dim != m["id"]:
                edges.append({"from": m["id"], "to": dim, "column": col, "kind": "dimension", "optional": False, "cardinality": "N:1"})
        edges.append({"from": m["id"], "to": "dim_date", "column": m["time_column"], "kind": "dimension",
                      "optional": False, "cardinality": "N:1"})
    inv = {v: k for k, v in MART_OF.items()}
    for child, col, parent, _ in FK_RULES:  # referencias entre hechos y entre dimensión y canal (no son uniones de hechos)
        c, p = MART_OF[child], MART_OF[parent]
        if by[c]["kind"] == "fact" and by[p]["kind"] == "fact" or (by[c]["kind"] == "dimension" and by[p]["kind"] == "dimension"):
            edges.append({"from": c, "to": p, "column": col, "kind": "reference", "optional": col in SPEC[inv[c]].optional, "cardinality": "N:1"})
    return sorted(edges, key=lambda e: (e["from"], e["to"], e["column"]))


def _views() -> list[dict]:
    doc = KPI_DOC.read_text(encoding="utf-8").split("## Metadatos de calidad")[0]
    kpis: dict[str, list[str]] = {}
    for sec in re.split(r"^### ", doc, flags=re.MULTILINE)[1:]:
        ident = re.search(r"\*\*Identificador técnico:\*\* `(\w+)`", sec)
        view = re.search(r"\*\*Vista fuente:\*\* `(\w+)`", sec)
        if ident and view:
            kpis.setdefault(view.group(1), []).append(ident.group(1))
    files = {c.view: c.file for c in CONTRACTS}
    out = []
    for path in sorted((SQL_DIR / "semantic").rglob("*.sql"), key=lambda p: (int(re.match(r"(\d+)_", p.name).group(1)), p.name)):
        text = path.read_text(encoding="utf-8")
        m = re.search(r"CREATE OR REPLACE VIEW (\w+)", text)
        if not m:
            continue
        code = re.sub(r"--[^\n]*", "", text)
        refs = sorted(set(re.findall(r"\b(?:FROM|JOIN)\s+((?:dim|fct)_\w+)", code, flags=re.IGNORECASE)))
        uses_dq = bool(re.search(r"\b(?:FROM|JOIN)\s+dq_\w+", code, flags=re.IGNORECASE))
        out.append({"id": m.group(1), "domain": path.parent.name, "marts": refs, "uses_dq": uses_dq,
                    "json": files.get(m.group(1)), "kpis": kpis.get(m.group(1), []), "grain": _grain(text)})
    return out


def build(con: duckdb.DuckDBPyConnection) -> dict:
    marts = _marts(con)
    return {
        "note": "Generado por `python -m pipeline.model_meta`. No editar a mano.",
        "sources": [{"id": f"{t}.csv", "table": t, "pk": list(SPEC[t].pk), "columns": list(SPEC[t].columns), "optional": list(SPEC[t].optional)}
                    for t in MART_OF],
        "marts": marts,
        "edges": _edges(marts),
        "views": _views(),
    }


def write(db_path: Path = DEFAULT_DB_PATH, out: Path = OUT) -> Path:
    con = duckdb.connect(str(db_path), read_only=True)
    try:
        out.write_text(json.dumps(build(con), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    finally:
        con.close()
    return out


if __name__ == "__main__":
    print(write())
