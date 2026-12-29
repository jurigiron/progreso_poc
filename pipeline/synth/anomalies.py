"""Inyección de anomalías controladas: 5 tipos por tabla, conteo exacto por tipo, registros disjuntos.
Total por tabla = round(anomaly_share * filas base), repartido entre 5 tipos (el resto, al principio). Los duplicados de PK
se añaden al final copiando filas limpias. Cada tipo declara su rule_id esperado en dq_results.
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations
import random
from datetime import date, timedelta
class Pool:
    """Índices disponibles de una tabla, barajados una vez; cada take() entrega índices no usados."""
    def __init__(self, rng: random.Random, indices: list[int]):
        self.items = list(indices)
        rng.shuffle(self.items)
    def take(self, n: int) -> list[int]:
        if n > len(self.items):
            raise ValueError(f"No hay suficientes registros elegibles ({n} > {len(self.items)})")
        out, self.items = self.items[:n], self.items[n:]
        return out
def split(total: int, parts: int = 5) -> list[int]:
    base, extra = divmod(total, parts)
    return [base + (1 if i < extra else 0) for i in range(parts)]
def _entry(table: str, rule_id: str, column: str, description: str, count: int) -> dict:
    return {"table": table, "rule_id": rule_id, "column": column, "description": description, "count": count}
def _orphan(prefix: str, rng: random.Random) -> str:
    return f"{prefix}-9{rng.randrange(100_000):05d}"  # sufijo 9xxxxx: fuera del rango de IDs generados
def _dups(rows: list[dict], pool: Pool, n: int) -> None:
    for i in sorted(pool.take(n)):
        rows.append(dict(rows[i]))
def inject(rng: random.Random, t: dict[str, list[dict]], cfg: dict) -> dict:
    share = cfg["synth"]["anomaly_share"]
    log: list[dict] = []
    future = lambda: date(2025, 1, 5) + timedelta(rng.randrange(360))  # noqa: E731
    def plan(table: str) -> list[int]:
        return split(round(share * len(t[table])))
    # ---- sales ----
    s = t["sales"]
    n = plan("sales")
    pool = Pool(rng, list(range(len(s))))
    for i in pool.take(n[1]):
        s[i]["unit_id"] = _orphan("UNI", rng)
    for i in pool.take(n[2]):
        s[i]["sale_date"] = future()
        s[i]["deed_date"] = None  # evita que la fecha futura dispare además la regla de orden
    for i in pool.take(n[3]):
        s[i]["closing_price_gtq"] = rng.choice([0.0, -float(rng.randint(1000, 90000))])
    for i in pool.take(n[4]):
        s[i]["deed_date"] = s[i]["sale_date"] - timedelta(rng.randint(1, 30))
    _dups(s, pool, n[0])
    log += [_entry("sales", "DQ-PK-sales", "sale_id", "PK duplicada", n[0]),
            _entry("sales", "DQ-FK-sales-unit_id", "unit_id", "FK huérfana", n[1]),
            _entry("sales", "DQ-DATE-future-sales", "sale_date", "Fecha futura", n[2]),
            _entry("sales", "DQ-RNG-sales-price", "closing_price_gtq", "Precio de cierre no positivo", n[3]),
            _entry("sales", "DQ-DATE-order-sales", "deed_date", "Escritura anterior a la reserva", n[4])]
    # ---- market_listings ----
    m = t["market_listings"]
    n = plan("market_listings")
    pool = Pool(rng, list(range(len(m))))
    for i in pool.take(n[1]):
        m[i]["competitor_id"] = _orphan("CMP", rng)
    for i in pool.take(n[2]):
        m[i]["list_price_gtq"] = rng.choice([0.0, -float(rng.randint(1000, 90000))])
    wd = Pool(rng, [i for i in pool.items if m[i]["withdrawn_date"] is not None])
    taken = set(wd.take(n[3]))
    for i in taken:
        m[i]["withdrawn_date"] = m[i]["published_date"] - timedelta(rng.randint(1, 20))
    pool.items = [i for i in pool.items if i not in taken]
    for i in pool.take(n[4]):
        m[i]["area_m2"] = rng.choice([0.0, -float(rng.randint(5, 80))])
    _dups(m, pool, n[0])
    log += [_entry("market_listings", "DQ-PK-market_listings", "listing_id", "PK duplicada", n[0]),
            _entry("market_listings", "DQ-FK-market_listings-competitor_id", "competitor_id", "FK huérfana", n[1]),
            _entry("market_listings", "DQ-RNG-market_listings-price", "list_price_gtq", "Precio de lista no positivo", n[2]),
            _entry("market_listings", "DQ-DATE-order-market_listings", "withdrawn_date", "Retiro anterior a la publicación", n[3]),
            _entry("market_listings", "DQ-RNG-market_listings-area", "area_m2", "Área no positiva", n[4])]
    # ---- leads ----
    l = t["leads"]
    n = plan("leads")
    pool = Pool(rng, list(range(len(l))))
    for i in pool.take(n[1]):
        l[i]["channel_id"] = _orphan("CH", rng)
    for i in pool.take(n[2]):
        l[i]["created_date"] = future()
    for i in pool.take(n[3]):
        l[i]["segment"] = rng.choice(["industrial", "bodega", "terreno"])
    for i in pool.take(n[4]):
        l[i]["channel_id"] = None
    _dups(l, pool, n[0])
    log += [_entry("leads", "DQ-PK-leads", "lead_id", "PK duplicada", n[0]),
            _entry("leads", "DQ-FK-leads-channel_id", "channel_id", "FK huérfana", n[1]),
            _entry("leads", "DQ-DATE-future-leads", "created_date", "Fecha futura", n[2]),
            _entry("leads", "DQ-CAT-leads-segment", "segment", "Categoría fuera de perfil", n[3]),
            _entry("leads", "DQ-NUL-leads-channel_id", "channel_id", "Nulo en obligatorio", n[4])]
    # ---- crm_stage_events ----
    e = t["crm_stage_events"]
    n = plan("crm_stage_events")
    pool = Pool(rng, list(range(len(e))))
    for i in pool.take(n[1]):
        e[i]["lead_id"] = _orphan("LEA", rng)
    for i in pool.take(n[2]):
        e[i]["event_date"] = future()
    for i in pool.take(n[3]):
        e[i]["stage"] = rng.choice(["cerrado", "en espera", "anulado"])
    lost = Pool(rng, [i for i in pool.items if e[i]["stage"] == "perdido"])
    taken = set(lost.take(n[4]))
    for i in taken:
        e[i]["loss_reason"] = None
    pool.items = [i for i in pool.items if i not in taken]
    _dups(e, pool, n[0])
    log += [_entry("crm_stage_events", "DQ-PK-crm_stage_events", "event_id", "PK duplicada", n[0]),
            _entry("crm_stage_events", "DQ-FK-crm_stage_events-lead_id", "lead_id", "FK huérfana", n[1]),
            _entry("crm_stage_events", "DQ-DATE-future-crm_stage_events", "event_date", "Fecha futura", n[2]),
            _entry("crm_stage_events", "DQ-CAT-crm_stage_events-stage", "stage", "Categoría fuera de perfil", n[3]),
            _entry("crm_stage_events", "DQ-CON-crm-lost-reason", "loss_reason", "perdido sin motivo", n[4])]
    # ---- unit_status_snapshots ----
    u = t["unit_status_snapshots"]
    n = plan("unit_status_snapshots")
    pool = Pool(rng, list(range(len(u))))
    for i in pool.take(n[1]):
        u[i]["unit_id"] = _orphan("UNI", rng)
    for i in pool.take(n[2]):
        u[i]["unit_status"] = rng.choice(["bloqueada", "en trámite", "desconocido"])
    for i in pool.take(n[3]):
        u[i]["snapshot_month"] = date(2025, 1 + rng.randrange(6), 1)
    for i in pool.take(n[4]):
        u[i]["snapshot_month"] = None
    _dups(u, pool, n[0])
    log += [_entry("unit_status_snapshots", "DQ-PK-unit_status_snapshots", "snapshot_id", "PK duplicada", n[0]),
            _entry("unit_status_snapshots", "DQ-FK-unit_status_snapshots-unit_id", "unit_id", "FK huérfana", n[1]),
            _entry("unit_status_snapshots", "DQ-CAT-unit_status_snapshots-unit_status", "unit_status", "Categoría fuera de perfil", n[2]),
            _entry("unit_status_snapshots", "DQ-DATE-future-unit_status_snapshots", "snapshot_month", "Mes futuro", n[3]),
            _entry("unit_status_snapshots", "DQ-NUL-unit_status_snapshots-snapshot_month", "snapshot_month", "Nulo en obligatorio", n[4])]
    return {"anomalies": log}
