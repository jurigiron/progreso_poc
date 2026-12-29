"""Oráculo independiente: recalcula en Python (módulo csv, sin SQL) qué reglas viola cada fila de los CSV.

Replica la especificación de calidad (R4) de forma independiente del SQL de staging. Devuelve, por tabla y número de
fila de datos (1 = primera fila), el conjunto de rule_id violados, incluyendo la cascada por etapas.
"""
from __future__ import annotations

import re
from datetime import date
from decimal import Decimal

from pipeline.config import CASCADE_STAGES, EVENT_DATES, FK_RULES, PROFILES, SPEC, TABLES, load_settings
from tests.helpers import read_rows

_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
_INT = re.compile(r"-?\d+")
_MONEY = re.compile(r"-?\d+(\.\d{1,2})?")
_DEC = re.compile(r"-?\d+(\.\d{1,6})?")


def _parse(kind: str, s: str):
    s = s.strip()
    if s == "":
        return None
    try:
        if kind == "date":
            return date.fromisoformat(s) if _DATE.fullmatch(s) else None
        if kind == "int":
            return int(s) if _INT.fullmatch(s) else None
        if kind == "money":
            return Decimal(s) if _MONEY.fullmatch(s) else None
        if kind == "decimal":
            return Decimal(s) if _DEC.fullmatch(s) else None
        if kind == "bool01":
            return {"0": False, "1": True}.get(s)
    except ValueError:
        return None
    return None


def evaluate(raw_dir) -> dict[str, list[set[str]]]:
    cfg = load_settings()
    pl, end = cfg["plausibility"], date.fromisoformat(cfg["dataset"]["period_end_date"])
    raw = {s.name: read_rows(raw_dir / s.csv_name) for s in TABLES}
    ids = {t: {r[SPEC[t].pk[0]] for r in rows if r[SPEC[t].pk[0]].strip()} for t, rows in raw.items()}
    ids = {t: {v.strip() for v in vals} for t, vals in ids.items()}
    val: dict[str, list[dict]] = {}
    issues: dict[str, list[set[str]]] = {}
    for spec in TABLES:
        t, pk = spec.name, spec.pk[0]
        seen: set[str] = set()
        parsed_rows, iss = [], []
        for r in raw[t]:
            s: set[str] = set()
            v = {c: _parse(k, r[c]) for c, k in spec.typed.items()}
            for c, k in spec.typed.items():
                if r[c].strip() and v[c] is None:
                    s.add(f"DQ-TYP-{t}")
            for c in spec.required:
                if not r[c].strip():
                    s.add(f"DQ-NUL-{t}-{c}")
            key = r[pk].strip()
            if key:
                (s.add(f"DQ-PK-{t}") if key in seen else seen.add(key))
            for (tt, c), values in PROFILES.items():
                if tt == t and r[c].strip() and r[c].strip().lower() not in {x.lower() for x in values}:
                    s.add(f"DQ-CAT-{t}-{c}")
            for child, c, parent, _ in FK_RULES:
                if child == t and r[c].strip() and r[c].strip() not in ids[parent]:
                    s.add(f"DQ-FK-{t}-{c}")
            parsed_rows.append((r, v))
            iss.append(s)
        issues[t] = iss
        val[t] = parsed_rows
    def rng_rule(t, col, rule, lo, hi):
        for (r, v), s in zip(val[t], issues[t]):
            if v[col] is not None and not (lo <= v[col] <= hi):
                s.add(rule)
    for t, col in EVENT_DATES.items():
        for (r, v), s in zip(val[t], issues[t]):
            if v[col] is not None and v[col] > end:
                s.add(f"DQ-DATE-future-{t}")
    def order(t, early, late, rule):
        for (r, v), s in zip(val[t], issues[t]):
            if v[early] is not None and v[late] is not None and v[late] < v[early]:
                s.add(rule)
    order("sales", "sale_date", "deed_date", "DQ-DATE-order-sales")
    order("market_listings", "published_date", "withdrawn_date", "DQ-DATE-order-market_listings")
    order("price_list", "valid_from", "valid_to", "DQ-DATE-order-price_list")
    for (r, v), s in zip(val["projects"], issues["projects"]):
        if v["launch_date"] and v["delivery_date"] and v["delivery_date"] <= v["launch_date"]:
            s.add("DQ-DATE-order-projects")
    rng_rule("sales", "closing_price_gtq", "DQ-RNG-sales-price", pl["price_gtq_min"], pl["price_gtq_max"])
    rng_rule("market_listings", "list_price_gtq", "DQ-RNG-market_listings-price", pl["price_gtq_min"], pl["price_gtq_max"])
    rng_rule("market_listings", "area_m2", "DQ-RNG-market_listings-area", pl["area_m2_min"], pl["area_m2_max"])
    rng_rule("price_list", "list_price_gtq", "DQ-RNG-price_list-price", pl["price_gtq_min"], pl["price_gtq_max"])
    rng_rule("typologies", "area_m2", "DQ-RNG-typologies-area", pl["area_m2_min"], pl["area_m2_max"])
    rng_rule("demand_signals", "demand_index_simulated", "DQ-RNG-demand_signals-index", pl["index_min"], pl["index_max"])
    rng_rule("market_sources", "update_frequency_days", "DQ-RNG-market_sources-frequency", 1, 10**9)
    for (r, v), s in zip(val["crm_stage_events"], issues["crm_stage_events"]):
        stage = r["stage"].strip()
        if stage == "perdido" and not r["loss_reason"].strip():
            s.add("DQ-CON-crm-lost-reason")
        if stage and stage != "perdido" and r["loss_reason"].strip():
            s.add("DQ-CON-crm-reason-without-lost")
    # cascada por etapas: el hijo hereda la invalidez de un padre que existe pero no tiene ninguna fila válida
    valid_ids = {t: {r[SPEC[t].pk[0]].strip() for (r, _), s in zip(val[t], issues[t]) if not s and r[SPEC[t].pk[0]].strip()}
                 for t in raw}
    for stage in CASCADE_STAGES:
        for child, c, parent, _ in FK_RULES:
            if child in stage:
                for (r, _), s in zip(val[child], issues[child]):
                    x = r[c].strip()
                    if x and x in ids[parent] and x not in valid_ids[parent]:
                        s.add(f"DQ-CAS-{child}-{c}")
        for child in stage:
            valid_ids[child] = {r[SPEC[child].pk[0]].strip() for (r, _), s in zip(val[child], issues[child])
                                if not s and r[SPEC[child].pk[0]].strip()}
    return issues
