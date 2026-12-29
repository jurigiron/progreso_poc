"""Calidad de datos.

- Cada regla escribe una fila por registro afectado en dq_exceptions y una fila de resumen en dq_results.
- Reglas WARNING (anomalías de datos): marcan el registro (is_valid = false, dq_issue) y NO bloquean.
- Reglas BLOCKING (estructurales): un FAIL impide publicar (ver build).
- Nada se elimina: los registros inválidos se conservan en staging y se excluyen de marts.
- Cascada (DQ-CAS-*): un registro cuyo padre existe pero es inválido se marca inválido, por etapas (padres antes que hijos).
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations

import duckdb

from .config import (CASCADE_STAGES, EVENT_DATES, FK_RULES, MART_MONTH, MART_OF, PROFILES, SPEC, TABLES, TableSpec,
                     dq_config_rows)

WARNING, BLOCKING = "WARNING", "BLOCKING"


def _q(values) -> str:
    return ", ".join("'" + v.replace("'", "''") + "'" for v in values)


def create_support_tables(con: duckdb.DuckDBPyConnection, settings: dict) -> None:
    """dq_config y dq_profiles: deben existir antes del staging (norm_cat lee dq_profiles)."""
    con.execute("CREATE OR REPLACE TABLE dq_config (key VARCHAR, value VARCHAR)")
    con.executemany("INSERT INTO dq_config VALUES (?, ?)", list(dq_config_rows(settings).items()))
    con.execute("CREATE OR REPLACE TABLE dq_profiles (table_name VARCHAR, column_name VARCHAR, value VARCHAR)")
    con.executemany("INSERT INTO dq_profiles VALUES (?, ?, ?)",
                    [(t, c, v) for (t, c), vals in PROFILES.items() for v in vals])


class _Dq:
    def __init__(self, con: duckdb.DuckDBPyConnection, settings: dict):
        self.con, self.settings = con, settings
        self.max_share = float(settings["dq"]["max_anomaly_share"])
        self.rules: list[tuple] = []  # (rule_id, table, column, description, severity)
        con.execute(
            """CREATE OR REPLACE TABLE dq_exceptions (
                table_name VARCHAR, source_row_number BIGINT, record_id VARCHAR,
                rule_id VARCHAR, column_name VARCHAR, dq_issue VARCHAR)"""
        )

    def row_rule(self, rule_id: str, spec: TableSpec, column: str, description: str, cond: str) -> None:
        """Registra excepciones de filas de stg_<t> (alias s) con el texto original en raw_<t> (alias r)."""
        rid = "concat_ws('|', " + ", ".join(f"r.{c}" for c in spec.pk) + ")"
        self.con.execute(
            f"""INSERT INTO dq_exceptions
            SELECT 'stg_{spec.name}', s.source_row_number, {rid}, '{rule_id}', '{column}', '{rule_id}:{column}'
            FROM stg_{spec.name} s JOIN raw_{spec.name} r USING (source_row_number) WHERE {cond}"""
        )
        if not any(x[0] == rule_id for x in self.rules):
            self.rules.append((rule_id, spec.name, column, description, WARNING))


def run_dq(con: duckdb.DuckDBPyConnection, settings: dict) -> list[tuple]:
    """Ejecuta las reglas de staging y la cascada, escribe dq_results y aplica is_valid/dq_issue."""
    q = _Dq(con, settings)
    _primary_rules(q)
    _apply_flags(con)
    for stage in CASCADE_STAGES:  # padres antes que hijos; cada etapa ve la validez final de la anterior
        for child, col, parent, pcol in FK_RULES:
            if child in stage:
                q.row_rule(f"DQ-CAS-{child}-{col}", SPEC[child], col, "Registro cuyo padre existe pero es inválido (cascada)",
                           f"s.{col} IS NOT NULL AND EXISTS (SELECT 1 FROM stg_{parent} p WHERE p.{pcol} = s.{col}) "
                           f"AND NOT EXISTS (SELECT 1 FROM stg_{parent} p WHERE p.{pcol} = s.{col} AND p.is_valid)")
        _apply_flags(con)
    _write_results(con, q)
    _reconciliations(con)
    _write_metrics(con)
    return con.execute("SELECT * FROM dq_results ORDER BY rule_id").fetchall()


def _primary_rules(q: _Dq) -> None:
    con, cfg = q.con, q.settings
    end = cfg["dataset"]["period_end_date"]
    pl = cfg["plausibility"]
    for spec in TABLES:
        t = spec.name
        for col in spec.typed:  # DQ-TYP: texto no vacío que no convierte al tipo destino
            q.row_rule(f"DQ-TYP-{t}", spec, col, "Valor convertible al tipo destino",
                       f"r.{col} IS NOT NULL AND trim(r.{col}) <> '' AND s.{col} IS NULL")
        for col in spec.required:  # DQ-NUL
            q.row_rule(f"DQ-NUL-{t}-{col}", spec, col, "Campo obligatorio no nulo", f"r.{col} IS NULL OR trim(r.{col}) = ''")
        pk = spec.pk[0]  # PK simple en todas las tablas de este proyecto
        con.execute(
            f"""INSERT INTO dq_exceptions
            SELECT 'stg_{t}', d.source_row_number, d.{pk}, 'DQ-PK-{t}', '{pk}', 'DQ-PK-{t}:{pk}'
            FROM (SELECT source_row_number, {pk}, row_number() OVER (PARTITION BY {pk} ORDER BY source_row_number) AS rn
                  FROM stg_{t} WHERE {pk} IS NOT NULL) d WHERE d.rn > 1"""
        )
        q.rules.append((f"DQ-PK-{t}", t, pk, "PK única: se conserva la primera ocurrencia; las demás se marcan", WARNING))
    for (t, col), values in PROFILES.items():  # DQ-CAT
        q.row_rule(f"DQ-CAT-{t}-{col}", SPEC[t], col, "Valor dentro del perfil categórico",
                   f"s.{col} IS NOT NULL AND s.{col} NOT IN ({_q(values)})")
    for child, col, parent, pcol in FK_RULES:  # DQ-FK: el padre no existe en staging (ninguna fila con esa llave)
        q.row_rule(f"DQ-FK-{child}-{col}", SPEC[child], col, "La llave existe en la tabla padre",
                   f"s.{col} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM stg_{parent} p WHERE p.{pcol} = s.{col})")
    for t, col in EVENT_DATES.items():  # DQ-DATE-future
        q.row_rule(f"DQ-DATE-future-{t}", SPEC[t], col, "Fecha no posterior al fin del periodo del dataset", f"s.{col} > DATE '{end}'")
    q.row_rule("DQ-DATE-order-sales", SPEC["sales"], "deed_date", "deed_date no anterior a sale_date",
               "s.deed_date IS NOT NULL AND s.sale_date IS NOT NULL AND s.deed_date < s.sale_date")
    q.row_rule("DQ-DATE-order-market_listings", SPEC["market_listings"], "withdrawn_date", "withdrawn_date no anterior a published_date",
               "s.withdrawn_date IS NOT NULL AND s.published_date IS NOT NULL AND s.withdrawn_date < s.published_date")
    q.row_rule("DQ-DATE-order-projects", SPEC["projects"], "delivery_date", "delivery_date posterior a launch_date",
               "s.delivery_date IS NOT NULL AND s.launch_date IS NOT NULL AND s.delivery_date <= s.launch_date")
    q.row_rule("DQ-DATE-order-price_list", SPEC["price_list"], "valid_to", "valid_to no anterior a valid_from",
               "s.valid_to IS NOT NULL AND s.valid_from IS NOT NULL AND s.valid_to < s.valid_from")
    # DQ-RNG
    q.row_rule("DQ-RNG-sales-price", SPEC["sales"], "closing_price_gtq", "Precio de cierre positivo y plausible",
               f"s.closing_price_gtq < {pl['price_gtq_min']} OR s.closing_price_gtq > {pl['price_gtq_max']}")
    q.row_rule("DQ-RNG-market_listings-price", SPEC["market_listings"], "list_price_gtq", "Precio de lista positivo y plausible",
               f"s.list_price_gtq < {pl['price_gtq_min']} OR s.list_price_gtq > {pl['price_gtq_max']}")
    q.row_rule("DQ-RNG-market_listings-area", SPEC["market_listings"], "area_m2", "Área positiva y plausible",
               f"s.area_m2 < {pl['area_m2_min']} OR s.area_m2 > {pl['area_m2_max']}")
    q.row_rule("DQ-RNG-price_list-price", SPEC["price_list"], "list_price_gtq", "Precio de lista positivo y plausible",
               f"s.list_price_gtq < {pl['price_gtq_min']} OR s.list_price_gtq > {pl['price_gtq_max']}")
    q.row_rule("DQ-RNG-typologies-area", SPEC["typologies"], "area_m2", "Área positiva y plausible",
               f"s.area_m2 < {pl['area_m2_min']} OR s.area_m2 > {pl['area_m2_max']}")
    q.row_rule("DQ-RNG-demand_signals-index", SPEC["demand_signals"], "demand_index_simulated", "Índice simulado en rango",
               f"s.demand_index_simulated < {pl['index_min']} OR s.demand_index_simulated > {pl['index_max']}")
    q.row_rule("DQ-RNG-market_sources-frequency", SPEC["market_sources"], "update_frequency_days", "Frecuencia de actualización positiva",
               "s.update_frequency_days < 1")
    # DQ-CON
    q.row_rule("DQ-CON-crm-lost-reason", SPEC["crm_stage_events"], "loss_reason", "stage = perdido requiere loss_reason",
               "s.stage = 'perdido' AND s.loss_reason IS NULL")
    q.row_rule("DQ-CON-crm-reason-without-lost", SPEC["crm_stage_events"], "loss_reason", "loss_reason solo en stage = perdido",
               "s.stage IS NOT NULL AND s.stage <> 'perdido' AND s.loss_reason IS NOT NULL")
def _apply_flags(con: duckdb.DuckDBPyConnection) -> None:
    for spec in TABLES:
        stg = f"stg_{spec.name}"
        con.execute(
            f"""UPDATE {stg} AS s SET is_valid = false, dq_issue = i.issue
            FROM (SELECT source_row_number, string_agg(DISTINCT dq_issue, ';' ORDER BY dq_issue) AS issue
                  FROM dq_exceptions WHERE table_name = '{stg}' GROUP BY source_row_number) i
            WHERE s.source_row_number = i.source_row_number"""
        )


def _write_results(con: duckdb.DuckDBPyConnection, q: _Dq) -> None:
    con.execute(
        """CREATE OR REPLACE TABLE dq_results (
            rule_id VARCHAR, table_name VARCHAR, column_name VARCHAR, description VARCHAR, severity VARCHAR,
            threshold DOUBLE, affected_rows BIGINT, total_rows BIGINT, status VARCHAR)"""
    )
    rows = []
    for rule_id, table, column, description, severity in q.rules:
        total = con.execute(f"SELECT count(*) FROM stg_{table}").fetchone()[0]
        affected = con.execute("SELECT count(DISTINCT source_row_number) FROM dq_exceptions WHERE rule_id = ? AND table_name = ?",
                               [rule_id, f"stg_{table}"]).fetchone()[0]
        fail = total > 0 and affected / total > q.max_share
        rows.append((rule_id, f"stg_{table}", column, description, severity, q.max_share, affected, total,
                     "FAIL" if fail else "PASS"))
    for spec in TABLES:  # PKV (BLOCKING): la PK es única entre los registros válidos
        pk = spec.pk[0]
        total, dup = con.execute(f"SELECT count(*), count(*) - count(DISTINCT {pk}) FROM stg_{spec.name} WHERE is_valid").fetchone()
        rows.append((f"DQ-PKV-{spec.name}", f"stg_{spec.name}", pk, "PK única entre registros válidos", BLOCKING, 0.0,
                     dup, total, "FAIL" if dup > 0 else "PASS"))
    con.executemany("INSERT INTO dq_results VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", rows)


def _reconciliations(con: duckdb.DuckDBPyConnection) -> None:
    """Contrastes informativos (WARNING sin umbral, siempre PASS). Se calculan sobre registros válidos."""
    def one(sql: str) -> int:
        return con.execute(sql).fetchone()[0]
    crm = one("SELECT count(*) FROM stg_crm_stage_events WHERE is_valid AND stage = 'reserva'")
    sales = one("SELECT count(*) FROM stg_sales WHERE is_valid")
    contradictory = one("""SELECT count(*) FROM stg_sales s JOIN stg_unit_status_snapshots n
        ON n.unit_id = s.unit_id AND n.snapshot_month = CAST(date_trunc('month', s.sale_date) AS DATE)
        WHERE s.is_valid AND n.is_valid AND n.unit_status = 'disponible'""")
    con.executemany(
        "INSERT INTO dq_results VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 'PASS')",
        [
            ("DQ-REC-crm-sales", "stg_crm_stage_events|stg_sales", None,
             "Reservas del CRM vs. ventas del registro de ventas (diferencia absoluta; sin llave compartida)", WARNING, abs(crm - sales), sales),
            ("DQ-REC-snapshot-sales", "stg_unit_status_snapshots|stg_sales", "unit_status",
             "Ventas cuya unidad figura disponible al cierre del mes de la reserva", WARNING, contradictory, sales),
        ],
    )
def _write_metrics(con: duckdb.DuckDBPyConnection) -> None:
    """Casos válidos informativos: se reportan, no son error ni se excluyen."""
    con.execute("""CREATE OR REPLACE TABLE dq_metrics (
        metric_id VARCHAR, table_name VARCHAR, description VARCHAR, record_count BIGINT, total_rows BIGINT)""")
    specs = [
        ("DQ-MET-listings-open", "stg_market_listings", "Listados aún activos al corte (sin fecha de retiro)", "withdrawn_date IS NULL"),
        ("DQ-MET-sales-no-deed", "stg_sales", "Ventas sin escritura registrada (solo reserva)", "deed_date IS NULL"),
        ("DQ-MET-typology-no-bedrooms", "stg_typologies", "Tipologías sin recámaras (oficinas y comercio)", "bedrooms IS NULL"),
        ("DQ-MET-leads-incomplete", "stg_leads", "Leads sin zona, segmento o rango de presupuesto",
         "zone_id IS NULL OR segment IS NULL OR budget_range IS NULL"),
    ]
    for mid, table, desc, cond in specs:
        n, total = con.execute(f"SELECT count(*) FILTER (WHERE {cond}), count(*) FROM {table} WHERE is_valid").fetchone()
        con.execute("INSERT INTO dq_metrics VALUES (?, ?, ?, ?, ?)", [mid, table, desc, n, total])
    n, total = con.execute("""SELECT count(*) FILTER (WHERE rn > 1), count(*) FROM (
        SELECT row_number() OVER (PARTITION BY contact_token ORDER BY created_date, lead_id) AS rn
        FROM stg_leads WHERE is_valid)""").fetchone()
    con.execute("INSERT INTO dq_metrics VALUES ('DQ-MET-leads-duplicate-contact', 'stg_leads', "
                "'Leads con contact_token ya visto en un lead anterior (duplicados del CRM)', ?, ?)", [n, total])
def add_ingest_results(con: duckdb.DuckDBPyConnection, count_problems: int, checksum_changes: int) -> None:
    """Resultados BLOCKING de ingesta (si fallan, el build ya terminó antes de llegar aquí)."""
    n = len(TABLES)
    con.executemany(
        "INSERT INTO dq_results VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            ("DQ-ING-headers", "raw_*", None, "Encabezados exactos (nombre y orden) en los CSV", BLOCKING, 0.0, 0, n, "PASS"),
            ("DQ-ING-counts", "raw_*", None, "Filas CSV = filas raw = filas staging", BLOCKING, 0.0, count_problems, n,
             "FAIL" if count_problems else "PASS"),
            ("DQ-ING-checksums", "raw_*", None, "SHA-256 de data/raw sin cambios durante el build", BLOCKING, 0.0,
             checksum_changes, n, "FAIL" if checksum_changes else "PASS"),
        ],
    )


def run_mart_checks(con: duckdb.DuckDBPyConnection) -> None:
    """Reglas BLOCKING sobre marts: filas = registros válidos, PK única, FK resueltas, 36 meses con eventos."""
    rows = []

    def add(rule_id, table, column, description, affected, total):
        rows.append((rule_id, table, column, description, BLOCKING, 0.0, affected, total, "FAIL" if affected else "PASS"))

    for stg, mart in MART_OF.items():
        n_mart = con.execute(f"SELECT count(*) FROM {mart}").fetchone()[0]
        n_valid = con.execute(f"SELECT count(*) FROM stg_{stg} WHERE is_valid").fetchone()[0]
        pk = SPEC[stg].pk[0]
        add(f"DQ-MART-count-{mart}", mart, None, "Filas del mart = registros válidos de staging", abs(n_mart - n_valid), n_valid)
        dup = n_mart - con.execute(f"SELECT count(DISTINCT {pk}) FROM {mart}").fetchone()[0]
        add(f"DQ-MART-pk-{mart}", mart, pk, "PK única y no nula en el mart", dup + con.execute(f"SELECT count(*) FROM {mart} WHERE {pk} IS NULL").fetchone()[0], n_mart)
    for child, col, parent, pcol in FK_RULES:
        cm, pm = MART_OF[child], MART_OF[parent]
        total = con.execute(f"SELECT count(*) FROM {cm} WHERE {col} IS NOT NULL").fetchone()[0]
        orphans = con.execute(f"SELECT count(*) FROM {cm} c WHERE c.{col} IS NOT NULL AND NOT EXISTS (SELECT 1 FROM {pm} p WHERE p.{pcol} = c.{col})").fetchone()[0]
        add(f"DQ-FKM-{child}-{col}", cm, col, "Toda FK del mart existe en su dimensión o hecho padre", orphans, total)
    for mart, month_col in MART_MONTH.items():
        missing = con.execute(
            f"SELECT count(DISTINCT month_start_date) FROM dim_date d WHERE NOT EXISTS (SELECT 1 FROM {mart} f WHERE f.{month_col} = d.month_start_date)"
        ).fetchone()[0]
        add(f"DQ-COV-{mart}", mart, month_col, "Los 36 meses del periodo tienen eventos", missing, 36)
    con.executemany("INSERT INTO dq_results VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", rows)


def blocking_failures(con: duckdb.DuckDBPyConnection) -> list[str]:
    return [r[0] for r in con.execute(
        "SELECT rule_id FROM dq_results WHERE severity = 'BLOCKING' AND status = 'FAIL' ORDER BY rule_id").fetchall()]
