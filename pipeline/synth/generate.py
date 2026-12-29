"""Generador sintético determinista de los 14 CSV de data/raw/.
Misma semilla y misma versión => mismos bytes. Un random.Random por entidad (subsemilla de texto), sin reloj y sin
dependencias fuera de la biblioteca estándar. Proyectos, competidores, fuentes y zonas son ficticios o genéricos.
Efectos (estacionalidad, descuentos, relación demanda-ventas) son artefactos del generador, no evidencia real.
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations
import bisect
import math
import random
from datetime import date, timedelta
from itertools import accumulate
from pathlib import Path
from ..config import (BUDGET_RANGES, CHANNEL_CATALOG, COMPETITOR_CATALOG, LOSS_REASONS, SEGMENTS, SOURCE_CATALOG,
                      ZONE_CATALOG, load_settings)
from . import anomalies
from .manifest import write_csvs, write_manifest
ZONE_IDS = [z[0] for z in ZONE_CATALOG]
ZONE_FACTOR = dict(zip(ZONE_IDS, (1.00, 1.30, 1.25, 1.20, 0.85, 0.78, 1.15, 0.90, 1.10, 0.80)))
ZONE_WEIGHT = dict(zip(ZONE_IDS, (1.0, 2.0, 2.0, 1.5, 2.0, 1.5, 1.5, 1.0, 0.7, 0.8)))
SEASON = (0.92, 0.95, 1.00, 1.02, 1.05, 1.00, 0.98, 1.03, 1.05, 1.04, 0.98, 0.90)
SEG_MIX = {"comercio": 0.20, "oficinas": 0.25, "vivienda": 0.55}
NAME_PREFIX = {"vivienda": ("Residencial", "Torres", "Altos de", "Vistas de", "Jardines de"),
               "oficinas": ("Torre", "Centro Corporativo", "Plaza Ejecutiva", "Business Park"),
               "comercio": ("Plaza", "Paseo", "Centro Comercial", "Galerías")}
NAME_WORD = ("Aurora", "Cumbre", "Ceiba", "Mirador", "Sauce", "Pinar", "Ágora", "Brisa", "Roble", "Faro", "Lago", "Cielo",
             "Alameda", "Lumbre", "Naranjo", "Quetzal", "Ribera", "Sendero", "Tilo", "Umbral", "Valle", "Zenit", "Olivo", "Horizonte")
def _rng(seed: int, name: str) -> random.Random:
    return random.Random(f"{seed}:{name}")
def _wchoice(rng: random.Random, keys, weights):
    return rng.choices(list(keys), weights=list(weights), k=1)[0]
def _month_start(i: int) -> date:
    return date(2022 + i // 12, i % 12 + 1, 1)
def _month_end(i: int) -> date:
    return _month_start(i + 1) - timedelta(1) if i < 35 else date(2024, 12, 31)
def _ident(prefix: str, n: int, width: int) -> str:
    return f"{prefix}-{n:0{width}d}"
def _add_months(d: date, n: int) -> date:
    k = d.year * 12 + d.month - 1 + n
    return date(k // 12, k % 12 + 1, min(d.day, 28))
def _base_ppm2(cfg: dict) -> dict[str, float]:
    e = cfg["synth"]["effects"]
    return {"vivienda": e["base_ppm2_vivienda"], "oficinas": e["base_ppm2_oficinas"], "comercio": e["base_ppm2_comercio"]}
# ---------- catálogos ----------
def gen_zones() -> list[dict]:
    return [{"zone_id": a, "zone_name": b, "municipality": c} for a, b, c in ZONE_CATALOG]
def gen_channels() -> list[dict]:
    return [{"channel_id": a, "channel_name": b, "is_digital": bool(c)} for a, b, c in CHANNEL_CATALOG]
def gen_competitors() -> list[dict]:
    return [{"competitor_id": a, "competitor_name": b} for a, b in COMPETITOR_CATALOG]
def gen_sources(end: date) -> list[dict]:
    return [{"source_id": a, "source_name": b, "update_frequency_days": c, "last_update_date": end - timedelta(d),
             "reliability_rating": r} for a, b, c, d, r in SOURCE_CATALOG]
# ---------- demanda simulada ----------
def gen_demand(rng: random.Random) -> tuple[list[dict], dict]:
    slope = {(z, s): rng.uniform(-0.15, 0.35) for z in ZONE_IDS for s in SEGMENTS}
    rows, idx = [], {}
    n = 0
    for m in range(36):
        for z in ZONE_IDS:
            for s in SEGMENTS:
                v = 100 * SEASON[m % 12] * (1 + slope[(z, s)] * m / 35) * rng.uniform(0.93, 1.07)
                n += 1
                idx[(z, s, m)] = v
                rows.append({"signal_id": _ident("SIG", n, 5), "signal_month": _month_start(m), "zone_id": z, "segment": s,
                             "demand_index_simulated": round(v, 2)})
    return rows, idx
# ---------- portafolio propio ----------
def gen_portfolio(rng: random.Random, cfg: dict, demand: dict) -> dict:
    eff, end = cfg["synth"]["effects"], date.fromisoformat(cfg["dataset"]["period_end_date"])
    base, drift = _base_ppm2(cfg), eff["annual_price_drift"]
    n = cfg["synth"]["n_projects"]
    segs = ["vivienda"] * 11 + ["oficinas"] * 7 + ["comercio"] * 6
    segs = (segs * 2)[:n]
    rng.shuffle(segs)
    launches = sorted(rng.randrange(0, 31) for _ in range(n))
    launches[0] = 0
    words = NAME_WORD[:n]
    projects, typologies, price_list, units, sales, snaps = [], [], [], [], [], []
    ty_n = pl_n = un_n = sa_n = 0
    for k in range(n):
        seg, lm = segs[k], launches[k]
        zone = _wchoice(rng, ZONE_IDS, [ZONE_WEIGHT[z] for z in ZONE_IDS])
        launch = _month_start(lm) + timedelta(rng.randrange(0, 20))
        delivery = _add_months(launch, rng.randint(24, 38))
        status = "entrega" if delivery <= end else ("construcción" if _add_months(launch, 6) <= end else "preventa")
        pid = _ident("PRJ", k + 1, 2)
        projects.append({"project_id": pid, "project_name": f"{rng.choice(NAME_PREFIX[seg])} {words[k]} (demo)", "segment": seg,
                         "zone_id": zone, "launch_date": launch, "delivery_date": delivery, "project_status": status})
        premium = rng.uniform(0.9, 1.15)
        # versiones de precio de proyecto: fechas comunes a todas sus tipologías
        bumps = [launch]
        while True:
            nxt = bumps[-1] + timedelta(rng.randint(270, 450))
            if nxt > end:
                break
            bumps.append(nxt)
        steps = [1.0]
        for _ in bumps[1:]:
            steps.append(steps[-1] * (1 + rng.uniform(0.015, 0.06)))
        n_ty = rng.choice((3, 3, 4))
        areas = {"vivienda": (55, 78, 105, 140), "oficinas": (45, 80, 150, 280), "comercio": (30, 60, 120, 200)}[seg][:n_ty]
        total_units = {"vivienda": rng.randint(140, 300), "oficinas": rng.randint(110, 230), "comercio": rng.randint(80, 170)}[seg]
        shares = [rng.uniform(0.6, 1.4) for _ in areas]
        counts = [max(8, round(total_units * s / sum(shares))) for s in shares]
        proj_units = []
        base_price0 = base[seg] * ZONE_FACTOR[zone] * premium * (1 + drift) ** (lm / 12)
        for t, (area, cnt) in enumerate(zip(areas, counts)):
            ty_n += 1
            tid = _ident("TYP", ty_n, 3)
            area_v = round(area * rng.uniform(0.95, 1.05), 2)
            typologies.append({"typology_id": tid, "project_id": pid, "typology_name": f"Tipo {'ABCD'[t]}", "area_m2": area_v,
                               "bedrooms": (1 + t if seg == "vivienda" else None)})
            tp = base_price0 * area_v * rng.uniform(0.97, 1.03)
            for j, bd in enumerate(bumps):
                pl_n += 1
                price_list.append({"price_list_id": _ident("PLS", pl_n, 4), "typology_id": tid, "valid_from": bd,
                                   "valid_to": (bumps[j + 1] - timedelta(1)) if j + 1 < len(bumps) else None,
                                   "list_price_gtq": round(tp * steps[j] / 100) * 100.0})
            for f in range(cnt):
                un_n += 1
                u = {"unit_id": _ident("UNI", un_n, 5), "typology_id": tid, "floor_level": 1 + f % 12, "_area": area_v,
                     "_pid": pid, "_tid": tid, "_versions": [(p["valid_from"], p["list_price_gtq"]) for p in price_list[-len(bumps):]]}
                proj_units.append(u)
        units += proj_units
        # simulación mensual de reservas
        absorb = rng.uniform(0.030, 0.075)
        disc0 = {"vivienda": 0.04, "oficinas": 0.06, "comercio": 0.07}[seg]
        cap = rng.uniform(0.45, 0.92)  # tope de unidades vendidas del proyecto
        sold = 0
        for m in range(lm, 36):
            boost = 1.5 if m - lm < 3 else 1.0
            dem = (demand[(zone, seg, m)] / 100) ** eff["demand_sales_coupling"]
            rate = min(0.5, absorb * boost * dem)
            ms, me = max(_month_start(m), launch), _month_end(m)
            span = (me - ms).days
            for u in proj_units:
                if "_sale" in u:
                    continue
                if rng.random() < (rate if sold < cap * len(proj_units) else rate * 0.15):
                    sd = ms + timedelta(rng.randint(0, span))
                    ver = [v for v in u["_versions"] if v[0] <= sd]
                    lp = ver[-1][1]
                    age = (sd - launch).days / 30
                    d = min(0.15, max(0.0, rng.gauss(disc0 + (0.02 if age > 18 else 0.0), 0.02)))
                    deed = sd + timedelta(rng.randint(30, 150))
                    u["_sale"] = {"sale_date": sd, "deed_date": deed if deed <= end else None,
                                  "closing_price_gtq": round(lp * (1 - d), 2)}
                    sold += 1
    # ventas ordenadas y numeradas
    ordered = sorted((u for u in units if "_sale" in u), key=lambda u: (u["_sale"]["sale_date"], u["unit_id"]))
    for i, u in enumerate(ordered, 1):
        sales.append({"sale_id": _ident("SAL", i, 6), "unit_id": u["unit_id"], **u["_sale"]})
    deliveries = {p["project_id"]: p["delivery_date"] for p in projects}
    launch_of = {p["project_id"]: p["launch_date"] for p in projects}
    sn = 0
    for u in units:
        first = (launch_of[u["_pid"]].year - 2022) * 12 + launch_of[u["_pid"]].month - 1
        s = u.get("_sale")
        for m in range(first, 36):
            e = _month_end(m)
            if s is None or s["sale_date"] > e:
                st = "disponible"
            elif s["deed_date"] is None or s["deed_date"] > e:
                st = "reservada"
            elif e >= deliveries[u["_pid"]]:
                st = "entregada"
            else:
                st = "vendida"
            sn += 1
            snaps.append({"snapshot_id": _ident("SNP", sn, 7), "unit_id": u["unit_id"], "snapshot_month": _month_start(m),
                          "unit_status": st})
    clean_units = [{"unit_id": u["unit_id"], "typology_id": u["typology_id"], "floor_level": u["floor_level"]} for u in units]
    return {"projects": projects, "typologies": typologies, "price_list": price_list, "units": clean_units,
            "unit_status_snapshots": snaps, "sales": sales}
# ---------- mercado ----------
def gen_listings(rng: random.Random, cfg: dict, end: date) -> list[dict]:
    eff, base = cfg["synth"]["effects"], _base_ppm2(cfg)
    comp_ids = [c[0] for c in COMPETITOR_CATALOG]
    comp_f = {c: rng.uniform(0.95, 1.08) for c in comp_ids}
    comp_w = [rng.uniform(0.6, 1.6) for _ in comp_ids]
    src_ids = [s[0] for s in SOURCE_CATALOG]
    src_w = (0.35, 0.15, 0.10, 0.10, 0.10, 0.20)
    area_p = {"vivienda": (90, 0.3, 35, 260), "oficinas": (130, 0.5, 30, 600), "comercio": (90, 0.6, 20, 500)}
    rows = []
    for m in range(36):
        n = int(cfg["synth"]["n_listings_per_month"] * (1 + 0.2 * m / 35) * SEASON[m % 12])
        for _ in range(n):
            seg = _wchoice(rng, SEGMENTS, [SEG_MIX[s] for s in SEGMENTS])
            z = _wchoice(rng, ZONE_IDS, [ZONE_WEIGHT[x] for x in ZONE_IDS])
            c = _wchoice(rng, comp_ids, comp_w)
            mean, sg, lo, hi = area_p[seg]
            area = round(min(hi, max(lo, rng.lognormvariate(math.log(mean) - sg * sg / 2, sg))), 2)
            ppm2 = base[seg] * ZONE_FACTOR[z] * (1 + eff["annual_price_drift"]) ** (m / 12) * comp_f[c] * 1.03 * rng.lognormvariate(-0.005, 0.10)
            pub = _month_start(m) + timedelta(rng.randint(0, (_month_end(m) - _month_start(m)).days))
            life = int(rng.lognormvariate(math.log(150) - 0.245, 0.7))
            wd = pub + timedelta(max(5, life))
            rows.append({"competitor_id": c, "source_id": _wchoice(rng, src_ids, src_w), "zone_id": z, "segment": seg,
                         "area_m2": area, "list_price_gtq": round(area * ppm2 / 100) * 100.0, "published_date": pub,
                         "withdrawn_date": wd if wd <= end else None})
    rows.sort(key=lambda r: (r["published_date"], r["competitor_id"], r["zone_id"], r["list_price_gtq"]))
    for i, r in enumerate(rows, 1):
        r["listing_id"] = _ident("LST", i, 6)
    return [{k: r[k] for k in ("listing_id", "competitor_id", "source_id", "zone_id", "segment", "area_m2", "list_price_gtq",
                               "published_date", "withdrawn_date")} for r in rows]
# ---------- CRM ----------
PROB = {"contactado": 0.74, "visita": 0.46, "propuesta": 0.52, "reserva": 0.30, "escritura": 0.72}
GAP = {"contactado": (1, 2), "visita": (3, 7), "propuesta": (2, 5), "reserva": (3, 12), "escritura": (14, 30)}
CH_MULT = dict(zip([c[0] for c in CHANNEL_CATALOG], (0.95, 0.85, 1.20, 1.10, 1.25, 0.90, 1.00)))
BUDGET_MISS = dict(zip([c[0] for c in CHANNEL_CATALOG], (0.03, 0.05, 0.04, 0.08, 0.02, 0.12, 0.06)))
LOSS_W = {
    "nuevo": (0.02, 0.0, 0.0, 0.9, 0.0, 0.08), "contactado": (0.30, 0.05, 0.10, 0.25, 0.10, 0.20),
    "visita": (0.35, 0.10, 0.25, 0.05, 0.20, 0.05), "propuesta": (0.30, 0.40, 0.20, 0.02, 0.03, 0.05),
    "reserva": (0.10, 0.50, 0.10, 0.0, 0.0, 0.30),
}
NEXT = {"nuevo": "contactado", "contactado": "visita", "visita": "propuesta", "propuesta": "reserva", "reserva": "escritura"}
def gen_crm(rng: random.Random, cfg: dict, end: date) -> tuple[list[dict], list[dict]]:
    ch_ids = [c[0] for c in CHANNEL_CATALOG]
    dig = {c[0]: c[2] for c in CHANNEL_CATALOG}
    month_w = [SEASON[m % 12] * (1 + 0.3 * m / 35) for m in range(36)]
    n = cfg["synth"]["n_leads"]
    picks = sorted((rng.choices(range(36), weights=month_w, k=1)[0], rng.randint(0, 30)) for _ in range(n))
    leads, events, ev_n = [], [], 0
    tokens: list[str] = []
    for i, (m, dd) in enumerate(picks, 1):
        ms = _month_start(m)
        created = min(_month_end(m), ms + timedelta(dd))
        ch = _wchoice(rng, ch_ids, [(1 + 1.2 * m / 35) if dig[c] else 1.0 for c in ch_ids])
        seg = _wchoice(rng, SEGMENTS, [SEG_MIX[s] for s in SEGMENTS])
        z = _wchoice(rng, ZONE_IDS, [ZONE_WEIGHT[x] for x in ZONE_IDS])
        bw = {"vivienda": (0.3, 0.35, 0.2, 0.1, 0.05), "oficinas": (0.05, 0.15, 0.3, 0.3, 0.2), "comercio": (0.05, 0.1, 0.25, 0.35, 0.25)}[seg]
        budget = _wchoice(rng, BUDGET_RANGES, bw)
        if rng.random() < BUDGET_MISS[ch]:
            budget = None
        if rng.random() < 0.03:
            z = None
        if rng.random() < 0.02:
            seg_out = None
        else:
            seg_out = seg
        if tokens and rng.random() < 0.03:
            tok = rng.choice(tokens)  # contacto repetido: duplicado natural del CRM (no es anomalía inyectada)
        else:
            tok = _ident("CT", i, 6)
            tokens.append(tok)
        lid = _ident("LEA", i, 6)
        leads.append({"lead_id": lid, "created_date": created, "channel_id": ch, "zone_id": z, "segment": seg_out,
                      "budget_range": budget, "contact_token": tok})
        # recorrido secuencial
        cur, d = "nuevo", created
        events.append((d, lid, "nuevo", None))
        while cur in NEXT:
            nxt = NEXT[cur]
            p = PROB[nxt] * (CH_MULT[ch] if nxt in ("visita", "reserva") else 1.0)
            if rng.random() < min(0.97, p):
                a, b = GAP[nxt]
                d2 = d + timedelta(a + int(rng.expovariate(1 / b)))
                if d2 > end:
                    break
                events.append((d2, lid, nxt, None))
                cur, d = nxt, d2
            else:
                d2 = d + timedelta(2 + int(rng.expovariate(1 / 10)))
                if d2 <= end:
                    events.append((d2, lid, "perdido", _wchoice(rng, LOSS_REASONS, LOSS_W[cur])))
                break
    events.sort(key=lambda e: (e[0], e[1], ["nuevo", "contactado", "visita", "propuesta", "reserva", "escritura", "perdido"].index(e[2])))
    out = []
    for d, lid, st, reason in events:
        ev_n += 1
        out.append({"event_id": _ident("EVT", ev_n, 7), "lead_id": lid, "event_date": d, "stage": st, "loss_reason": reason})
    return leads, out
def generate(out_dir: Path, settings: dict | None = None) -> dict:
    """Genera los 14 CSV y el manifiesto en out_dir. Devuelve el manifiesto."""
    cfg = settings or load_settings()
    seed = cfg["synth"]["seed"]
    end = date.fromisoformat(cfg["dataset"]["period_end_date"])
    demand_rows, demand_idx = gen_demand(_rng(seed, "demand"))
    port = gen_portfolio(_rng(seed, "portfolio"), cfg, demand_idx)
    listings = gen_listings(_rng(seed, "listings"), cfg, end)
    leads, events = gen_crm(_rng(seed, "crm"), cfg, end)
    tables = {"zones": gen_zones(), "channels": gen_channels(), "competitors": gen_competitors(), "market_sources": gen_sources(end),
              **port, "market_listings": listings, "demand_signals": demand_rows, "leads": leads, "crm_stage_events": events}
    base_stats = {t: len(r) for t, r in tables.items()}
    base_stats.update({
        "sold_units": len(tables["sales"]), "total_units": len(tables["units"]),
        "reservas_crm": sum(1 for e in events if e["stage"] == "reserva"),
        "lost_leads": sum(1 for e in events if e["stage"] == "perdido"),
    })
    applied = anomalies.inject(_rng(seed, "anomalies"), tables, cfg)
    fixed2 = {"typologies": {"area_m2"}, "price_list": {"list_price_gtq"}, "sales": {"closing_price_gtq"},
              "market_listings": {"area_m2", "list_price_gtq"}, "demand_signals": {"demand_index_simulated"}}
    files = write_csvs(out_dir, tables, fixed2)
    manifest = {
        "synthetic": True,
        "disclaimer": "Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso",
        "seed": seed, "generator_version": cfg["synth"]["generator_version"], "period": cfg["dataset"],
        "files": files, "base_stats": base_stats, "effects": cfg["synth"]["effects"], "anomalies": applied["anomalies"],
    }
    write_manifest(out_dir, manifest)
    return manifest
