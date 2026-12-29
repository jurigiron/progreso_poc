"""R5: KPIs de la capa semántica contra valores esperados calculados en Python desde los CSV (sin reutilizar el SQL)."""
from __future__ import annotations
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
import pytest
from pipeline.config import load_settings
D = lambda s: date.fromisoformat(s)  # noqa: E731
def month_end(m: date) -> date:
    n = date(m.year + (m.month == 12), m.month % 12 + 1, 1)
    return n - timedelta(1)
def rows(built_db, view: str, where: str = "TRUE"):
    cur = built_db.execute(f"SELECT * FROM {view} WHERE {where}")
    cols = [c[0] for c in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]
@pytest.fixture(scope="module")
def ctx(valid):
    typ = {r["typology_id"]: r for r in valid["typologies"]}
    proj = {r["project_id"]: r for r in valid["projects"]}
    unit = {r["unit_id"]: r["typology_id"] for r in valid["units"]}
    prices = defaultdict(list)
    for r in valid["price_list"]:
        prices[r["typology_id"]].append((D(r["valid_from"]), D(r["valid_to"]) if r["valid_to"] else None, Decimal(r["list_price_gtq"])))
    def list_price(unit_id: str, d: date):
        for vf, vt, p in prices[unit[unit_id]]:
            if vf <= d and (vt is None or vt >= d):
                return p
        return None
    seg_of = lambda unit_id: proj[typ[unit[unit_id]]["project_id"]]["segment"]  # noqa: E731
    return {"typ": typ, "proj": proj, "unit": unit, "list_price": list_price, "seg_of": seg_of}
def test_market_price_per_m2_is_sum_over_sum_not_average_of_averages(built_db, valid):
    month = date(2023, 6, 1)
    me = month_end(month)
    active = [r for r in valid["market_listings"]
              if D(r["published_date"]) <= me and (not r["withdrawn_date"] or D(r["withdrawn_date"]) > me)]
    exp = defaultdict(lambda: [0, Decimal(0), Decimal(0)])
    for r in active:
        e = exp[(r["zone_id"], r["segment"])]
        e[0] += 1; e[1] += Decimal(r["list_price_gtq"]); e[2] += Decimal(r["area_m2"])
    got = {(r["zone_id"], r["segment"]): r for r in rows(built_db, "sem_market_supply_monthly", f"market_month = DATE '{month}'")}
    assert set(got) == set(exp)
    for k, (n, price, area) in exp.items():
        assert got[k]["active_listings_count"] == n and got[k]["list_price_sum_gtq"] == price and got[k]["area_sum_m2"] == area
        assert got[k]["price_per_m2_gtq"] == pytest.approx(float(price / area))
    # el precio por m² de todo el mercado es Σ/Σ y difiere del promedio simple de los precios por m² de las celdas
    total = sum(v[1] for v in exp.values()) / sum(v[2] for v in exp.values())
    naive = sum(float(v[1] / v[2]) for v in exp.values()) / len(exp)
    assert float(total) != pytest.approx(naive, rel=1e-9)
def test_new_listings_and_days_on_market(built_db, valid):
    month = date(2023, 6, 1)
    new, gone, days = defaultdict(int), defaultdict(int), defaultdict(int)
    for r in valid["market_listings"]:
        p = D(r["published_date"])
        if p.replace(day=1) == month:
            new[(r["zone_id"], r["segment"])] += 1
        if r["withdrawn_date"] and D(r["withdrawn_date"]).replace(day=1) == month:
            k = (r["zone_id"], r["segment"])
            gone[k] += 1
            days[k] += (D(r["withdrawn_date"]) - p).days
    for r in rows(built_db, "sem_market_supply_monthly", f"market_month = DATE '{month}'"):
        k = (r["zone_id"], r["segment"])
        assert r["new_listings_count"] == new[k] and r["withdrawn_listings_count"] == gone[k] and r["days_on_market_sum"] == days[k]
        if gone[k] == 0:  # borde: denominador 0 => nulo, nunca 0
            assert r["average_days_on_market"] is None
        else:
            assert r["average_days_on_market"] == pytest.approx(days[k] / gone[k])
def test_inventory_snapshot_is_per_month_and_never_double_counted(built_db, valid, ctx):
    by = defaultdict(lambda: defaultdict(int))
    for r in valid["unit_status_snapshots"]:
        by[(r["snapshot_month"], ctx["seg_of"](r["unit_id"]))][r["unit_status"]] += 1
    for r in rows(built_db, "sem_inventory_monthly"):
        e = by[(r["snapshot_month"].isoformat(), r["segment"])]
        assert r["units_count"] == sum(e.values())
        assert r["available_units_count"] == e["disponible"] and r["sold_units_count"] == e["vendida"]
        assert r["reserved_units_count"] == e["reservada"] and r["delivered_units_count"] == e["entregada"]
    total_units = len(valid["units"])
    assert max(r["units_count"] for r in rows(built_db, "sem_inventory_monthly", "snapshot_month = DATE '2024-12-01'")) < total_units
    assert sum(r["units_count"] for r in rows(built_db, "sem_inventory_monthly", "snapshot_month = DATE '2024-12-01'")) <= total_units
def test_sales_discount_and_absorption(built_db, valid, ctx):
    sales = defaultdict(lambda: [0, Decimal(0), Decimal(0)])
    for r in valid["sales"]:
        lp = ctx["list_price"](r["unit_id"], D(r["sale_date"]))
        if lp is None:
            continue
        e = sales[(D(r["sale_date"]).replace(day=1), ctx["seg_of"](r["unit_id"]))]
        e[0] += 1; e[1] += Decimal(r["closing_price_gtq"]); e[2] += lp
    opening = defaultdict(int)
    for r in valid["unit_status_snapshots"]:
        if r["unit_status"] == "disponible":
            m = D(r["snapshot_month"])
            nxt = date(m.year + (m.month == 12), m.month % 12 + 1, 1)
            opening[(nxt, ctx["seg_of"](r["unit_id"]))] += 1
    got = {(r["sale_month"], r["segment"]): r for r in rows(built_db, "sem_sales_segment_monthly")}
    for k, (n, closing, lst) in sales.items():
        g = got[k]
        assert g["sales_count"] == n and g["closing_price_sum_gtq"] == closing and g["list_price_sum_gtq"] == lst
        assert g["average_discount_rate"] == pytest.approx(float(1 - closing / lst))
        op = opening.get(k, 0)
        assert g["opening_available_units_count"] == op
        assert (g["absorption_rate"] is None) if op == 0 else g["absorption_rate"] == pytest.approx(n / op)
    assert any(r["opening_available_units_count"] == 0 and r["absorption_rate"] is None for r in got.values()), "falta el caso de borde (mes de lanzamiento)"
    # el precio de cierre nunca se mezcla con la lista en la misma celda de precio por m²: son columnas distintas
    assert {"closing_price_sum_gtq", "list_price_sum_gtq"} <= set(next(iter(got.values())))
def test_project_summary_velocity_and_months_of_inventory(built_db, valid, ctx):
    cfg = load_settings()
    win = cfg["scenarios"]["velocity_window_months"]
    last = date(2024, 12, 1)
    first_win = date(last.year + (last.month - win) // 12, (last.month - win) % 12 + 1, 1)
    for r in rows(built_db, "sem_project_summary"):
        pid = r["project_id"]
        units = [u for u, t in ctx["unit"].items() if ctx["typ"][t]["project_id"] == pid]
        pu = set(units)
        sold = [s for s in valid["sales"] if s["unit_id"] in pu and ctx["list_price"](s["unit_id"], D(s["sale_date"])) is not None]
        avail = sum(1 for s in valid["unit_status_snapshots"] if s["unit_id"] in pu and s["snapshot_month"] == "2024-12-01" and s["unit_status"] == "disponible")
        recent = sum(1 for s in sold if D(s["sale_date"]).replace(day=1) >= first_win)
        assert r["units_total_count"] == len(units) and r["sales_count"] == len(sold) and r["available_units_count"] == avail
        assert r["sales_last_window_count"] == recent
        assert r["sell_through_rate"] == pytest.approx(len(sold) / len(units))
        if recent == 0:
            assert r["months_of_inventory"] is None  # borde: sin ventas recientes no hay meses de inventario
        else:
            assert r["months_of_inventory"] == pytest.approx(avail / (recent / win))
def test_pricing_scenarios_are_simulated_and_follow_assumptions(built_db):
    cfg = load_settings()["scenarios"]
    e, h, w = cfg["elasticity_simulated"], cfg["horizon_months"], cfg["velocity_window_months"]
    assert cfg["price_changes_pct"] == [-10, -5, 0, 5, 10]
    got = rows(built_db, "sem_pricing_scenarios_simulated")
    assert {r["price_change_pct"] for r in got} == set(cfg["price_changes_pct"])
    for r in got:
        n, vel = r["available_units_count"], r["sales_last_window_count"] / w
        units = min(n, vel * h * (1 + r["price_change_pct"] / 100) ** e)
        assert float(r["projected_units_sold_simulated"]) == pytest.approx(units, abs=0.006)
        avg_price = float(r["available_list_price_sum_gtq"]) / n
        assert float(r["projected_revenue_gtq_simulated"]) == pytest.approx(units * avg_price * (1 + r["price_change_pct"] / 100), rel=1e-3, abs=2)
    base = {r["project_id"]: r for r in got if r["price_change_pct"] == 0}
    for r in got:
        if r["price_change_pct"] == -10 and base[r["project_id"]]["available_units_count"] > float(r["projected_units_sold_simulated"]) > 0:
            assert r["projected_units_sold_simulated"] >= base[r["project_id"]]["projected_units_sold_simulated"]  # elasticidad negativa
def test_crm_funnel_counts_and_rates_from_components(built_db, valid):
    stages = defaultdict(dict)
    for e in valid["crm_stage_events"]:
        stages[e["lead_id"]].setdefault(e["stage"], D(e["event_date"]))
    exp = defaultdict(lambda: defaultdict(int))
    days = defaultdict(int)
    for l in valid["leads"]:
        st, m = stages.get(l["lead_id"], {}), D(l["created_date"]).replace(day=1)
        exp[m]["leads_count"] += 1
        for col, name in (("contacted_count", "contactado"), ("visit_count", "visita"), ("proposal_count", "propuesta"),
                          ("reservation_count", "reserva"), ("deed_count", "escritura"), ("lost_count", "perdido")):
            exp[m][col] += name in st
        if "reserva" in st:
            days[m] += (st["reserva"] - D(l["created_date"])).days
    got = defaultdict(lambda: defaultdict(int))
    for r in rows(built_db, "sem_crm_funnel_channel_monthly"):
        for c in ("leads_count", "contacted_count", "visit_count", "proposal_count", "reservation_count", "deed_count", "lost_count"):
            got[r["lead_month"]][c] += r[c]
        got[r["lead_month"]]["days"] += r["lead_to_reservation_days_sum"]
        if r["contacted_count"]:
            assert r["visit_rate"] == pytest.approx(r["visit_count"] / r["contacted_count"])
        else:
            assert r["visit_rate"] is None  # borde: etapa n-1 vacía
    assert set(got) == set(exp)
    for m in exp:
        assert {k: v for k, v in got[m].items() if k != "days"} == dict(exp[m]) and got[m]["days"] == days[m]
def test_crm_quality_completeness_and_duplicates(built_db, valid):
    first_seen, dup, comp = {}, 0, 0
    for l in sorted(valid["leads"], key=lambda r: (r["created_date"], r["lead_id"])):
        if l["contact_token"] in first_seen:
            dup += 1
        first_seen.setdefault(l["contact_token"], l["lead_id"])
        comp += all(l[c].strip() for c in ("zone_id", "segment", "budget_range"))
    q = rows(built_db, "sem_crm_quality_monthly")
    assert sum(r["leads_count"] for r in q) == len(valid["leads"])
    assert sum(r["duplicate_leads_count"] for r in q) == dup and sum(r["complete_leads_count"] for r in q) == comp
    assert dup > 0 and comp < len(valid["leads"])
def test_source_freshness_uses_cutoff_and_expected_frequency(built_db, valid):
    end = D(load_settings()["dataset"]["period_end_date"])
    got = {r["source_id"]: r for r in rows(built_db, "sem_market_sources")}
    for s in valid["market_sources"]:
        d = (end - D(s["last_update_date"])).days
        g = got[s["source_id"]]
        assert g["days_since_update"] == d and g["freshness_ratio"] == pytest.approx(d / int(s["update_frequency_days"]))
    assert any(g["freshness_ratio"] > 1 for g in got.values()) and any(g["freshness_ratio"] <= 1 for g in got.values())
def test_own_offer_price_per_m2_uses_list_price_in_force(built_db, valid, ctx):
    month = "2024-12-01"
    exp = defaultdict(lambda: [0, Decimal(0), Decimal(0)])
    for s in valid["unit_status_snapshots"]:
        if s["snapshot_month"] == month and s["unit_status"] == "disponible":
            t = ctx["typ"][ctx["unit"][s["unit_id"]]]
            e = exp[(ctx["proj"][t["project_id"]]["zone_id"], ctx["proj"][t["project_id"]]["segment"])]
            e[0] += 1; e[1] += ctx["list_price"](s["unit_id"], D("2024-12-31")); e[2] += Decimal(t["area_m2"])
    got = {(r["zone_id"], r["segment"]): r for r in rows(built_db, "sem_own_offer_monthly", f"snapshot_month = DATE '{month}'")}
    assert set(got) == set(exp)
    for k, (n, p, a) in exp.items():
        assert got[k]["available_units_count"] == n and got[k]["available_list_price_sum_gtq"] == p
        assert got[k]["own_price_per_m2_gtq"] == pytest.approx(float(p / a))
def test_demand_index_is_simulated_and_averaged_by_sum_and_count(built_db, valid):
    got = rows(built_db, "sem_demand_signals_simulated_monthly")
    assert all(c.endswith("simulated") for c in got[0] if c.startswith(("demand", "average")))
    total = sum(Decimal(r["demand_index_simulated"]) for r in valid["demand_signals"])
    assert sum(r["demand_index_sum_simulated"] for r in got) == total
    assert sum(r["demand_index_count_simulated"] for r in got) == len(valid["demand_signals"])
