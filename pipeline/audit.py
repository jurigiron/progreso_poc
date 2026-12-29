"""Auditoría de privacidad entre archivos (R9): ataca los JSON ya generados antes de publicarlos.

Modelo del atacante: ve solo los JSON. Cada celda suprimida es una incógnita (su llave sí se publica). La fila "Otros"
da la suma de las incógnitas de su partición. Las identidades entre archivos (mismo universo con distintas
dimensiones, totales de metadatos) son ecuaciones lineales. Se resuelve el sistema con eliminación de Gauss-Jordan
sobre fracciones: toda incógnita determinada de forma única es una fuga, y toda identidad rota es un error de integridad.
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field
from fractions import Fraction
from typing import Callable

from .contracts import BY_FILE, Contract
from .export_json import _partition

Key = Callable[[dict], tuple]
Where = Callable[[dict], bool]


@dataclass(frozen=True)
class Term:
    file: str
    col: str
    key: Key
    where: Where | None = None
    coef: int = 1


@dataclass(frozen=True)
class Identity:
    """Suma(coef * celdas del universo u) = const(docs, u), para cada llave u del universo."""

    name: str
    terms: tuple[Term, ...]
    const: Callable[[dict], Fraction] | None = None


@dataclass
class AuditReport:
    identities: list[dict] = field(default_factory=list)
    leaks: list[dict] = field(default_factory=list)
    inconsistencies: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.leaks and not self.inconsistencies

    def as_dict(self) -> dict:
        return {"ok": self.ok, "identities": self.identities, "leaks": self.leaks, "inconsistencies": self.inconsistencies}


def _frac(v) -> Fraction:
    return Fraction(str(v))


# ---------- eliminación de Gauss-Jordan dispersa ----------
class Solver:
    def __init__(self) -> None:
        self.rows: dict = {}  # variable pivote -> (coeficientes {var: Fraction}, rhs)
        self.inconsistent: list[str] = []

    def add(self, coefs: dict, rhs: Fraction, label: str) -> None:
        coefs = {v: c for v, c in coefs.items() if c != 0}
        while True:
            hit = next((v for v in coefs if v in self.rows), None)
            if hit is None:
                break
            factor = coefs[hit]
            prow, prhs = self.rows[hit]
            for v, c in prow.items():
                coefs[v] = coefs.get(v, Fraction(0)) - factor * c
                if coefs[v] == 0:
                    del coefs[v]
            rhs -= factor * prhs
        if not coefs:
            if rhs != 0:
                self.inconsistent.append(label)
            return
        pivot = min(coefs, key=repr)
        div = coefs[pivot]
        coefs = {v: c / div for v, c in coefs.items()}
        rhs = rhs / div
        for p, (prow, prhs) in list(self.rows.items()):  # mantiene la forma reducida
            if pivot in prow:
                f = prow[pivot]
                for v, c in coefs.items():
                    prow[v] = prow.get(v, Fraction(0)) - f * c
                    if prow[v] == 0:
                        del prow[v]
                self.rows[p] = (prow, prhs - f * rhs)
        self.rows[pivot] = (coefs, rhs)

    def determined(self) -> dict:
        return {p: rhs for p, (row, rhs) in self.rows.items() if len(row) == 1}


# ---------- construcción del sistema ----------
def _cells(doc: dict):
    """(publicadas, suprimidas, otros) del documento."""
    pub = [r for r in doc["rows"] if not r["suppressed"] and not r["is_other_bucket"]]
    sup = [r for r in doc["rows"] if r["suppressed"]]
    oth = [r for r in doc["rows"] if r["is_other_bucket"]]
    return pub, sup, oth


def run(docs: dict[str, dict], identities: list[Identity], contracts: dict[str, Contract] | None = None) -> AuditReport:
    contracts = contracts or BY_FILE
    rep = AuditReport()
    solver = Solver()
    var_info: dict = {}

    def var(file: str, col: str, row: dict):
        v = (file, col, tuple(row[g] for g in docs[file]["grain"]))
        var_info[v] = {"file": file, "column": col, "key": [str(x) for x in v[2]]}
        return v

    # 1) Filas "Otros": suma de las incógnitas de su partición
    for file, doc in docs.items():
        c = contracts.get(file)
        if c is None or c.exempt or not c.partition:
            continue
        pub, sup, oth = _cells(doc)
        by_part: dict = defaultdict(list)
        for r in sup:
            by_part[_partition(c, r)[0]].append(r)
        for o in oth:
            part = _partition(c, o)[0]
            for col in c.additive:
                solver.add({var(file, col, r): Fraction(1) for r in by_part.get(part, [])}, _frac(o[col]), f"otros:{file}:{col}:{part}")
    # 2) Identidades entre archivos
    for ident in identities:
        universe: dict = defaultdict(lambda: [Fraction(0), defaultdict(Fraction)])  # u -> [constante, {var: coef}]
        for t in ident.terms:
            pub, sup, _ = _cells(docs[t.file])
            for r in pub:
                if t.where is None or t.where(r):
                    universe[t.key(r)][0] += t.coef * _frac(r[t.col])
            for r in sup:
                if t.where is None or t.where(r):
                    universe[t.key(r)][1][var(t.file, t.col, r)] += t.coef
        const = ident.const(docs) if ident.const else Fraction(0)
        n_eq = n_vars = 0
        for u, (known, vs) in universe.items():
            solver.add(dict(vs), const - known, f"{ident.name}:{u}")
            n_eq += 1
            n_vars += len(vs)
        rep.identities.append({"name": ident.name, "equations": n_eq, "unknown_cells": n_vars})
    rep.inconsistencies = list(solver.inconsistent)
    for v, value in sorted(solver.determined().items(), key=lambda kv: repr(kv[0])):
        rep.leaks.append({**var_info[v], "recovered_value": str(value)})
    return rep


# ---------- identidades reales del proyecto ----------
def _eq(name: str, a: Term, *others: Term) -> list[Identity]:
    return [Identity(f"{name}#{i}", (a, Term(o.file, o.col, o.key, o.where, -1))) for i, o in enumerate(others, 1)]


def _metric(docs: dict, metric_id: str) -> dict:
    return next(r for r in docs["dq_metrics.json"]["rows"] if r["metric_id"] == metric_id)
def default_identities() -> list[Identity]:
    glob = lambda r: ()  # noqa: E731
    ids: list[Identity] = []
    sm = lambda r: (r["sale_month"],)  # noqa: E731
    for col in ("sales_count", "closing_price_sum_gtq", "list_price_sum_gtq", "area_sum_m2"):
        ids += _eq(f"{col} por mes: segmento = zona", Term("sales_segment_monthly.json", col, sm), Term("sales_zone_monthly.json", col, sm))
    sm2 = lambda r: (r["snapshot_month"],)  # noqa: E731
    ids += _eq("disponibles por mes: oferta propia = inventario", Term("own_offer_monthly.json", "available_units_count", sm2),
               Term("inventory_monthly.json", "available_units_count", sm2))
    mseg = lambda r: (r["market_month"], r["segment"])  # noqa: E731
    for col in ("active_listings_count", "list_price_sum_gtq", "area_sum_m2"):
        ids += _eq(f"{col} por mes y segmento: zona = competidor", Term("market_supply_monthly.json", col, mseg),
                   Term("market_competitors_monthly.json", col, mseg))
    lm = lambda r: (r["lead_month"],)  # noqa: E731
    for col in ("leads_count", "contacted_count", "visit_count", "proposal_count", "reservation_count", "deed_count", "lost_count"):
        ids += _eq(f"{col} por mes de lead: canal = zona", Term("crm_funnel_channel_monthly.json", col, lm), Term("crm_funnel_zone_monthly.json", col, lm))
    ids += _eq("leads por mes: embudo = calidad", Term("crm_funnel_channel_monthly.json", "leads_count", lm), Term("crm_quality_monthly.json", "leads_count", lm))
    ids += _eq("perdidos por mes: embudo = motivos", Term("crm_funnel_channel_monthly.json", "lost_count", lm), Term("crm_loss_reasons_monthly.json", "lost_count", lm))
    # totales de metadatos (casos válidos informativos)
    ids.append(Identity("leads totales = total de dq_metrics", (Term("crm_quality_monthly.json", "leads_count", glob),),
                        lambda d: _frac(_metric(d, "DQ-MET-leads-incomplete")["total_rows"])))
    ids.append(Identity("leads duplicados = record_count de dq_metrics", (Term("crm_quality_monthly.json", "duplicate_leads_count", glob),),
                        lambda d: _frac(_metric(d, "DQ-MET-leads-duplicate-contact")["record_count"])))
    ids.append(Identity("leads incompletos = leads - completos",
                        (Term("crm_quality_monthly.json", "leads_count", glob), Term("crm_quality_monthly.json", "complete_leads_count", glob, None, -1)),
                        lambda d: _frac(_metric(d, "DQ-MET-leads-incomplete")["record_count"])))
    ids.append(Identity("ventas totales = total de dq_metrics", (Term("sales_segment_monthly.json", "sales_count", glob),),
                        lambda d: _frac(_metric(d, "DQ-MET-sales-no-deed")["total_rows"])))
    return ids
