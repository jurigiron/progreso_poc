"""R9: la auditoría entre archivos detecta fugas por identidad y por diferencia. Con canarios que prueban que no es ciega."""
from __future__ import annotations

import copy
from decimal import Decimal
from fractions import Fraction

from pipeline import audit
from pipeline.audit import Identity, Term
from pipeline.contracts import Contract

CA = Contract("a.json", "va", ("m", "k"), "m", ("n",), {}, "n", ("category", ("m",), "k", ()))
CB = Contract("b.json", "vb", ("m", "p"), "m", ("n",), {}, "n", ("category", ("m",), "p", ()))
CONTRACTS = {"a.json": CA, "b.json": CB}


def cell(m, k, n, key="k", sup=False, other=False):
    return {"m": m, key: k, "n": None if sup else n, "suppressed": sup, "is_other_bucket": other}


def doc(grain, rows):
    return {"grain": grain, "rows": rows}


IDENT = [Identity("A = B por mes", (Term("a.json", "n", lambda r: (r["m"],)), Term("b.json", "n", lambda r: (r["m"],), None, -1)))]


def test_canary_difference_between_files_recovers_hidden_cell():
    docs = {"a.json": doc(("m", "k"), [cell(1, "x", 50), cell(1, "y", 0, sup=True)]),  # y (=4) suprimida y sin fila Otros
            "b.json": doc(("m", "p"), [cell(1, "p1", 30, "p"), cell(1, "p2", 24, "p")])}
    rep = audit.run(docs, IDENT, CONTRACTS)
    assert not rep.ok
    assert rep.leaks == [{"file": "a.json", "column": "n", "key": ["1", "y"], "recovered_value": "4"}]


def test_canary_other_row_with_single_suppressed_cell_leaks():
    docs = {"a.json": doc(("m", "k"), [cell(1, "x", 50), cell(1, "y", 0, sup=True), cell(1, None, 4, other=True)]),
            "b.json": doc(("m", "p"), [])}
    rep = audit.run(docs, [], CONTRACTS)
    assert [l["recovered_value"] for l in rep.leaks] == ["4"]


def test_two_unknowns_with_other_row_are_not_determined():
    docs = {"a.json": doc(("m", "k"), [cell(1, "x", 50), cell(1, "y", 0, sup=True), cell(1, "z", 0, sup=True), cell(1, "__other__", 15, other=True)]),
            "b.json": doc(("m", "p"), [cell(1, "p1", 65, "p")])}
    rep = audit.run(docs, IDENT, CONTRACTS)
    assert rep.ok and rep.identities[0]["unknown_cells"] == 2


def test_constant_total_from_metadata_can_leak_a_hidden_cell():
    ident = [Identity("total", (Term("a.json", "n", lambda r: ()),), lambda d: Fraction(57))]
    docs = {"a.json": doc(("m", "k"), [cell(1, "x", 50), cell(1, "y", 0, sup=True)])}
    rep = audit.run(docs, ident, CONTRACTS)
    assert [l["recovered_value"] for l in rep.leaks] == ["7"]


def test_broken_identity_is_reported_as_inconsistency():
    docs = {"a.json": doc(("m", "k"), [cell(1, "x", 50)]), "b.json": doc(("m", "p"), [cell(1, "p1", 51, "p")])}
    rep = audit.run(docs, IDENT, CONTRACTS)
    assert not rep.ok and rep.inconsistencies


def test_real_data_has_no_leaks_and_the_audit_is_not_trivial(published):
    rep = audit.run(published, audit.default_identities())
    assert rep.ok, rep.leaks[:3]
    assert len(rep.identities) >= 20 and sum(i["unknown_cells"] for i in rep.identities) > 100  # hay incógnitas reales en juego
def test_canary_on_real_data_weakening_suppression_is_detected(published, results):
    """Se revela a propósito una celda suprimida de una partición con dos incógnitas: la otra queda determinada por la fila Otros."""
    docs = copy.deepcopy(published)
    doc = docs["sales_zone_monthly.json"]
    res = results["sales_zone_monthly.json"]
    truth = {(r["sale_month"].isoformat(), r["zone_id"]): r for r in res.view_rows}
    part: dict = {}
    for r in doc["rows"]:
        if r["suppressed"]:
            part.setdefault(r["sale_month"], []).append(r)
    month = next(k for k, v in part.items() if len(v) == 2)
    a, b = part[month]
    t = truth[(month, a["zone_id"])]
    a.update(suppressed=False, **{m: (Decimal(str(t[m])) if not isinstance(t[m], int) else t[m]) for m in ("sales_count", "closing_price_sum_gtq", "list_price_sum_gtq", "area_sum_m2")})
    rep = audit.run(docs, audit.default_identities())
    assert not rep.ok
    assert any(l["file"] == "sales_zone_monthly.json" and l["key"][1] == b["zone_id"] for l in rep.leaks)
