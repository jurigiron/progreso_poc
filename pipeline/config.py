"""Rutas, esquemas fuente, perfiles categóricos y códigos de salida.
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations
import os
from dataclasses import dataclass
from enum import IntEnum
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
DEFAULT_RAW_DIR = ROOT / "data" / "raw"
DEFAULT_DB_PATH = ROOT / "data" / "processed" / "rem_poc.duckdb"
DEFAULT_EXPORT_DIR = ROOT / "data" / "exports"
DEFAULT_CONFIG_PATH = ROOT / "pipeline" / "plausibility.toml"
SQL_DIR = ROOT / "sql"
DISCLAIMER = "Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso"
CREDIT = "por Ricardo Girón"
CREDIT_TAG = "POC para Coordinador de Inteligencia de Negocio"
def load_settings(path: Path | None = None) -> dict:
    """Carga plausibility.toml (supuestos de la POC, no políticas de ninguna empresa)."""
    import tomllib
    with (path or DEFAULT_CONFIG_PATH).open("rb") as f:
        return tomllib.load(f)
def dq_config_rows(settings: dict) -> dict[str, str]:
    """Parámetros escalares que leen las vistas y marts desde la tabla dq_config."""
    d, p, e, s = settings["dataset"], settings["plausibility"], settings["export"], settings["scenarios"]
    rows = {
        "dataset_period_start_date": d["period_start_date"],
        "dataset_period_end_date": d["period_end_date"],
        "dim_date_end_date": d["dim_date_end_date"],
        "max_anomaly_share": str(settings["dq"]["max_anomaly_share"]),
        "min_cell_size": str(e["min_cell_size"]),
        "small_sample_threshold": str(e["small_sample_threshold"]),
        "scenario_elasticity_simulated": str(s["elasticity_simulated"]),
        "scenario_horizon_months": str(s["horizon_months"]),
        "scenario_velocity_window_months": str(s["velocity_window_months"]),
    }
    rows.update({f"plausibility_{k}": str(v) for k, v in p.items()})
    return rows
# --- Catálogos genéricos definidos por el proyecto (ficticios) ---
SEGMENTS = ("comercio", "oficinas", "vivienda")
UNIT_STATUSES = ("disponible", "reservada", "vendida", "entregada")
PROJECT_STATUSES = ("preventa", "construcción", "entrega")
RATINGS = ("A", "B", "C")
STAGES = ("nuevo", "contactado", "visita", "propuesta", "reserva", "escritura", "perdido")
FUNNEL_STAGES = STAGES[:-1]
LOSS_REASONS = (
    "Precio fuera de presupuesto", "Financiamiento no aprobado", "Eligió otro proyecto",
    "Sin respuesta del cliente", "Ubicación no conveniente", "Cambio de planes",
)
BUDGET_RANGES = ("Hasta Q500 mil", "Q500 mil a Q1 millón", "Q1 a Q2 millones", "Q2 a Q5 millones", "Más de Q5 millones")
# (zone_id, zone_name, municipality): geografía genérica de Guatemala
ZONE_CATALOG: tuple[tuple[str, str, str], ...] = (
    ("ZN01", "Zona 4", "Guatemala"), ("ZN02", "Zona 10", "Guatemala"), ("ZN03", "Zona 14", "Guatemala"),
    ("ZN04", "Zona 15", "Guatemala"), ("ZN05", "Mixco", "Mixco"), ("ZN06", "Villa Nueva", "Villa Nueva"),
    ("ZN07", "Santa Catarina Pinula", "Santa Catarina Pinula"), ("ZN08", "Carretera a El Salvador", "Guatemala"),
    ("ZN09", "Antigua Guatemala", "Antigua Guatemala"), ("ZN10", "Quetzaltenango", "Quetzaltenango"),
)
# (channel_id, channel_name, is_digital): canales de captación ilustrativos
CHANNEL_CATALOG: tuple[tuple[str, str, int], ...] = (
    ("CH01", "Sitio web", 1), ("CH02", "Redes sociales", 1), ("CH03", "Referidos", 0), ("CH04", "Corredores", 0),
    ("CH05", "Sala de ventas", 0), ("CH06", "Ferias y eventos", 0), ("CH07", "Llamada entrante", 0),
)
COMPETITOR_CATALOG: tuple[tuple[str, str], ...] = (
    ("CMP01", "Desarrolladora Norte (demo)"), ("CMP02", "Grupo Altavista (demo)"), ("CMP03", "Inmobiliaria Meridiana (demo)"),
    ("CMP04", "Constructora Sol Naciente (demo)"), ("CMP05", "Desarrollos Quetzal (demo)"), ("CMP06", "Urbania (demo)"),
    ("CMP07", "Proyectos Cumbre (demo)"), ("CMP08", "Habitat Siete (demo)"),
)
# (source_id, name, update_frequency_days, days_before_cutoff_of_last_update, reliability_rating)
SOURCE_CATALOG: tuple[tuple[str, str, int, int, str], ...] = (
    ("SRC01", "Portal de anuncios (demo)", 1, 0, "B"), ("SRC02", "Boletín semanal de oferta (demo)", 7, 5, "A"),
    ("SRC03", "Sondeo de campo mensual (demo)", 30, 21, "A"), ("SRC04", "Registro de corredores (demo)", 30, 74, "C"),
    ("SRC05", "Panel trimestral de constructoras (demo)", 90, 40, "B"), ("SRC06", "Agregador de listados (demo)", 15, 9, "C"),
)
# (tabla, columna) -> valores válidos. Un valor fuera del perfil invalida el registro (dq_exceptions).
PROFILES: dict[tuple[str, str], tuple[str, ...]] = {
    ("zones", "zone_name"): tuple(z[1] for z in ZONE_CATALOG),
    ("projects", "segment"): SEGMENTS,
    ("projects", "project_status"): PROJECT_STATUSES,
    ("unit_status_snapshots", "unit_status"): UNIT_STATUSES,
    ("market_listings", "segment"): SEGMENTS,
    ("market_sources", "reliability_rating"): RATINGS,
    ("demand_signals", "segment"): SEGMENTS,
    ("leads", "segment"): SEGMENTS,
    ("leads", "budget_range"): BUDGET_RANGES,
    ("crm_stage_events", "stage"): STAGES,
    ("crm_stage_events", "loss_reason"): LOSS_REASONS,
}
class ExitCode(IntEnum):
    OK = 0
    INTERNAL = 1
    SOURCES = 2  # archivos faltantes o encabezados distintos
    SQL = 3  # fallo de un archivo SQL
    INGEST_INTEGRITY = 4  # conteos o checksums no coinciden
    SYNTH = 5  # el generador falló
    EXPORT_INVALID = 6  # contrato JSON inválido o totales no concilian
    DQ_BLOCKING_FAIL = 8  # regla BLOCKING en FAIL: no se publica nada
    AUDIT_FAIL = 9  # la auditoría de privacidad encontró una fuga
@dataclass(frozen=True)
class TableSpec:
    """Una tabla fuente: columnas esperadas, llaves y tipado en staging."""
    name: str
    columns: tuple[str, ...]
    pk: tuple[str, ...]
    typed: dict[str, str]  # columna -> date | int | money | decimal | bool01
    optional: tuple[str, ...] = ()  # columnas que pueden estar vacías sin ser error
    @property
    def csv_name(self) -> str:
        return f"{self.name}.csv"
    @property
    def required(self) -> tuple[str, ...]:
        return tuple(c for c in self.columns if c not in self.optional)
# Única definición del esquema esperado (encabezados exactos de data/raw/).
TABLES: tuple[TableSpec, ...] = (
    TableSpec("zones", ("zone_id", "zone_name", "municipality"), ("zone_id",), {}),
    TableSpec("channels", ("channel_id", "channel_name", "is_digital"), ("channel_id",), {"is_digital": "bool01"}),
    TableSpec("competitors", ("competitor_id", "competitor_name"), ("competitor_id",), {}),
    TableSpec("market_sources",
              ("source_id", "source_name", "update_frequency_days", "last_update_date", "reliability_rating"),
              ("source_id",), {"update_frequency_days": "int", "last_update_date": "date"}),
    TableSpec("projects",
              ("project_id", "project_name", "segment", "zone_id", "launch_date", "delivery_date", "project_status"),
              ("project_id",), {"launch_date": "date", "delivery_date": "date"}),
    TableSpec("typologies", ("typology_id", "project_id", "typology_name", "area_m2", "bedrooms"),
              ("typology_id",), {"area_m2": "decimal", "bedrooms": "int"}, optional=("bedrooms",)),
    TableSpec("price_list", ("price_list_id", "typology_id", "valid_from", "valid_to", "list_price_gtq"),
              ("price_list_id",), {"valid_from": "date", "valid_to": "date", "list_price_gtq": "money"}, optional=("valid_to",)),
    TableSpec("units", ("unit_id", "typology_id", "floor_level"), ("unit_id",), {"floor_level": "int"}),
    TableSpec("unit_status_snapshots", ("snapshot_id", "unit_id", "snapshot_month", "unit_status"),
              ("snapshot_id",), {"snapshot_month": "date"}),
    TableSpec("sales", ("sale_id", "unit_id", "sale_date", "deed_date", "closing_price_gtq"),
              ("sale_id",), {"sale_date": "date", "deed_date": "date", "closing_price_gtq": "money"}, optional=("deed_date",)),
    TableSpec("market_listings",
              ("listing_id", "competitor_id", "source_id", "zone_id", "segment", "area_m2", "list_price_gtq",
               "published_date", "withdrawn_date"),
              ("listing_id",),
              {"area_m2": "decimal", "list_price_gtq": "money", "published_date": "date", "withdrawn_date": "date"},
              optional=("withdrawn_date",)),
    TableSpec("demand_signals", ("signal_id", "signal_month", "zone_id", "segment", "demand_index_simulated"),
              ("signal_id",), {"signal_month": "date", "demand_index_simulated": "decimal"}),
    TableSpec("leads", ("lead_id", "created_date", "channel_id", "zone_id", "segment", "budget_range", "contact_token"),
              ("lead_id",), {"created_date": "date"}, optional=("zone_id", "segment", "budget_range")),
    TableSpec("crm_stage_events", ("event_id", "lead_id", "event_date", "stage", "loss_reason"),
              ("event_id",), {"event_date": "date"}, optional=("loss_reason",)),
)
# Relaciones de integridad referencial (tabla hija, columna, tabla padre, columna padre). Nulo permitido en opcionales.
FK_RULES: tuple[tuple[str, str, str, str], ...] = (
    ("projects", "zone_id", "zones", "zone_id"),
    ("typologies", "project_id", "projects", "project_id"),
    ("price_list", "typology_id", "typologies", "typology_id"),
    ("units", "typology_id", "typologies", "typology_id"),
    ("unit_status_snapshots", "unit_id", "units", "unit_id"),
    ("sales", "unit_id", "units", "unit_id"),
    ("market_listings", "competitor_id", "competitors", "competitor_id"),
    ("market_listings", "source_id", "market_sources", "source_id"),
    ("market_listings", "zone_id", "zones", "zone_id"),
    ("demand_signals", "zone_id", "zones", "zone_id"),
    ("leads", "channel_id", "channels", "channel_id"),
    ("leads", "zone_id", "zones", "zone_id"),
    ("crm_stage_events", "lead_id", "leads", "lead_id"),
)
# Etapas de la cascada de invalidez (padres antes que hijos).
CASCADE_STAGES: tuple[tuple[str, ...], ...] = (
    ("projects", "market_listings", "demand_signals", "leads"),
    ("typologies", "crm_stage_events"),
    ("price_list", "units"),
    ("unit_status_snapshots", "sales"),
)
# Fecha del evento por tabla de hechos (para la regla de fecha futura).
EVENT_DATES = {"sales": "sale_date", "market_listings": "published_date", "leads": "created_date",
               "crm_stage_events": "event_date", "unit_status_snapshots": "snapshot_month",
               "demand_signals": "signal_month"}
# Tabla de staging -> objeto de marts (1 a 1 sobre registros válidos).
MART_OF = {"zones": "dim_zone", "channels": "dim_channel", "competitors": "dim_competitor", "market_sources": "dim_source",
           "projects": "dim_project", "typologies": "dim_typology", "units": "dim_unit", "price_list": "fct_price_list",
           "unit_status_snapshots": "fct_unit_status_snapshot", "sales": "fct_sales", "market_listings": "fct_market_listing",
           "demand_signals": "fct_demand_signal", "leads": "fct_lead", "crm_stage_events": "fct_crm_stage_event"}
# Columna de mes de cada hecho con cobertura esperada en los 36 meses.
MART_MONTH = {"fct_unit_status_snapshot": "snapshot_month", "fct_sales": "sale_month", "fct_market_listing": "published_month",
              "fct_demand_signal": "signal_month", "fct_lead": "created_month", "fct_crm_stage_event": "event_month"}
SOURCE_SCHEMAS: dict[str, tuple[str, ...]] = {t.csv_name: t.columns for t in TABLES}
SPEC = {t.name: t for t in TABLES}
def _resolve(cli_value: str | None, env: str, default: Path) -> Path:
    return Path(cli_value or os.environ.get(env) or default)
def resolve_raw_dir(cli_value: str | None) -> Path:
    return _resolve(cli_value, "REM_RAW_DIR", DEFAULT_RAW_DIR)
def resolve_db_path(cli_value: str | None) -> Path:
    return _resolve(cli_value, "REM_DB_PATH", DEFAULT_DB_PATH)
def resolve_export_dir(cli_value: str | None) -> Path:
    return _resolve(cli_value, "REM_EXPORT_DIR", DEFAULT_EXPORT_DIR)
