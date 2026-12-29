"""Contratos de exportación JSON como datos (sin fórmulas de KPI).

Cada contrato declara la vista fuente, el grano, las medidas aditivas, las tasas (numerador, denominador, escala),
la base de supresión y la partición de la fila "Otros". Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations

from dataclasses import dataclass, field

OTHER = "__other__"  # valor de dimensión de la fila "Otros" (el frontend lo muestra como "Otros")

# Llaves e identificadores de registro prohibidos en cualquier JSON público.
FORBIDDEN_KEYS = frozenset({
    "sale_id", "unit_id", "lead_id", "listing_id", "event_id", "snapshot_id", "price_list_id", "signal_id", "contact_token",
    "record_id", "source_row_number", "deed_date", "created_date", "sale_date", "published_date", "withdrawn_date", "event_date",
})
ID_PATTERNS = (r"SAL-\d{6}", r"UNI-\d{5}", r"LEA-\d{6}", r"LST-\d{6}", r"EVT-\d{7}", r"SNP-\d{7}", r"PLS-\d{4}", r"SIG-\d{5}", r"CT-\d{6}")
WARNING_TEXTS = {
    "WARN_LIST_NOT_CLOSING": "Precio de lista no es precio de cierre. Los listados y las listas de precio propias son precios publicados.",
    "WARN_DISCOUNT": "El descuento compara el precio de cierre con el precio de lista vigente en la fecha de venta, sobre las mismas ventas.",
    "WARN_SNAPSHOT": "Las columnas snapshot son el estado al cierre de cada mes y nunca se suman entre meses: use un mes, la serie por mes o el último mes.",
    "WARN_SIMULATED": "Resultado simulado: proviene de un generador sintético o de un escenario con supuestos, no de mediciones reales.",
    "WARN_SCENARIO": "Escenario simulado a precio de lista, con elasticidad supuesta. No es ingreso real ni rentabilidad: no hay costos ni márgenes.",
    "WARN_ABSORPTION": "Absorción = ventas del mes / disponibles al inicio del mes. Es nula en el mes de lanzamiento (denominador 0).",
    "WARN_PPM2": "Precio por m² = Σ precio de lista / Σ m². Con menos de 30 listados la cifra es frágil (muestra pequeña).",
    "WARN_PERIOD_VIEW": "Vista de todo el periodo: el filtro de mes no aplica.",
    "WARN_COHORT": "Cohorte por mes de creación del lead. Cada etapa cuenta leads que alcanzaron el hito; los leads recientes pueden seguir abiertos.",
    "WARN_CRM_NO_RECON": "El CRM y el registro de ventas no comparten llave: sus volúmenes no se concilian y se reportan por separado.",
    "WARN_FRESHNESS": "Frescura = días desde la última actualización / frecuencia esperada, a la fecha de corte del dataset. Mayor que 1 = vencida.",
    "WARN_ONE_DIMENSION": "Esta vista admite un subconjunto de filtros. Los demás no aplican.",
    "WARN_SUPPRESSION": "Las celdas con menos de 10 registros se suprimen y se agrupan en 'Otros'. Las celdas suprimidas no se suman.",
    "WARN_VALIDITY": "Los registros inválidos se excluyen y se informan en las reglas de calidad de datos.",
    "WARN_EXEMPT": "Agregado sin personas (catálogo, fuente o índice simulado): se publica sin supresión.",
}
@dataclass(frozen=True)
class Ratio:
    """Tasa = suma(numerador con signo) * scale / denominador. El frontend la recalcula sumando componentes."""

    numerator: tuple[tuple[str, int], ...]  # (columna aditiva, signo)
    denominator: str
    scale: int = 1


def R(num: str, den: str, scale: int = 1) -> Ratio:
    return Ratio(((num, 1),), den, scale)


@dataclass(frozen=True)
class Contract:
    file: str
    view: str
    grain: tuple[str, ...]
    month: str | None = None
    additive: tuple[str, ...] = ()
    ratios: dict[str, Ratio] = field(default_factory=dict)
    base: str | None = None  # conteo de registros de la celda (base de supresión)
    partition: tuple = ()  # ("category", claves, columna_categoría, extras_nulos) | ("series", claves, columna_mes)
    small_sample_on: str | None = None  # denominador bajo el cual se marca small_sample
    supported: dict[str, str] = field(default_factory=dict)  # filtro -> columna
    not_applicable: tuple[str, ...] = ()
    warnings: tuple[str, ...] = ()
    exempt: bool = False  # metadatos de calidad: sin supresión
    simulated_note: bool = False
    snapshot: tuple[str, ...] = ()  # columnas snapshot: nunca se suman entre meses
    assumptions: str | None = None  # clave de plausibility.toml con supuestos visibles (escenarios simulados)


S, V = "WARN_SUPPRESSION", "WARN_VALIDITY"
DISC = Ratio((("list_price_sum_gtq", 1), ("closing_price_sum_gtq", -1)), "list_price_sum_gtq")
FUNNEL_COUNTS = ("leads_count", "contacted_count", "visit_count", "proposal_count", "reservation_count", "deed_count", "lost_count")
FUNNEL_RATIOS = {"contact_rate": R("contacted_count", "leads_count"), "visit_rate": R("visit_count", "contacted_count"),
                 "proposal_rate": R("proposal_count", "visit_count"), "reservation_rate": R("reservation_count", "proposal_count"),
                 "deed_rate": R("deed_count", "reservation_count"), "global_reservation_rate": R("reservation_count", "leads_count"),
                 "lost_rate": R("lost_count", "leads_count")}
CONTRACTS: tuple[Contract, ...] = (
    Contract("market_supply_monthly.json", "sem_market_supply_monthly", ("market_month", "zone_id", "segment"), "market_month",
             ("active_listings_count", "list_price_sum_gtq", "area_sum_m2", "new_listings_count", "withdrawn_listings_count", "days_on_market_sum"),
             {"price_per_m2_gtq": R("list_price_sum_gtq", "area_sum_m2"), "average_days_on_market": R("days_on_market_sum", "withdrawn_listings_count")},
             "active_listings_count", ("category", ("market_month", "segment"), "zone_id", ()), small_sample_on="active_listings_count",
             supported={"month": "market_month", "zone": "zone_id", "segment": "segment"}, not_applicable=("project", "channel", "competitor"),
             warnings=("WARN_LIST_NOT_CLOSING", "WARN_SNAPSHOT", "WARN_PPM2", V, S),
             snapshot=("active_listings_count", "list_price_sum_gtq", "area_sum_m2")),
    Contract("market_competitors_monthly.json", "sem_market_competitors_monthly", ("market_month", "competitor_id", "segment"), "market_month",
             ("active_listings_count", "list_price_sum_gtq", "area_sum_m2"), {"price_per_m2_gtq": R("list_price_sum_gtq", "area_sum_m2")},
             "active_listings_count", ("category", ("market_month", "segment"), "competitor_id", ()), small_sample_on="active_listings_count",
             supported={"month": "market_month", "competitor": "competitor_id", "segment": "segment"}, not_applicable=("zone", "project", "channel"),
             warnings=("WARN_LIST_NOT_CLOSING", "WARN_SNAPSHOT", "WARN_PPM2", "WARN_ONE_DIMENSION", V, S),
             snapshot=("active_listings_count", "list_price_sum_gtq", "area_sum_m2")),
    Contract("own_offer_monthly.json", "sem_own_offer_monthly", ("snapshot_month", "zone_id", "segment"), "snapshot_month",
             ("available_units_count", "available_list_price_sum_gtq", "available_area_sum_m2"),
             {"own_price_per_m2_gtq": R("available_list_price_sum_gtq", "available_area_sum_m2")},
             "available_units_count", ("category", ("snapshot_month", "segment"), "zone_id", ()), small_sample_on="available_units_count",
             supported={"month": "snapshot_month", "zone": "zone_id", "segment": "segment"}, not_applicable=("project", "channel", "competitor"),
             warnings=("WARN_LIST_NOT_CLOSING", "WARN_SNAPSHOT", "WARN_PPM2", V, S),
             snapshot=("available_units_count", "available_list_price_sum_gtq", "available_area_sum_m2")),
    Contract("demand_signals_simulated_monthly.json", "sem_demand_signals_simulated_monthly", ("signal_month", "zone_id", "segment"), "signal_month",
             ("demand_index_sum_simulated", "demand_index_count_simulated"),
             {"average_demand_index_simulated": R("demand_index_sum_simulated", "demand_index_count_simulated")},
             supported={"month": "signal_month", "zone": "zone_id", "segment": "segment"}, not_applicable=("project", "channel", "competitor"),
             warnings=("WARN_SIMULATED", "WARN_EXEMPT", V), exempt=True),
    Contract("market_sources.json", "sem_market_sources", ("source_id",),
             additive=("active_listings_count", "zones_covered_count", "zones_total_count", "days_since_update", "update_frequency_days"),
             ratios={"freshness_ratio": R("days_since_update", "update_frequency_days")},
             not_applicable=("month", "zone", "segment", "project", "channel", "competitor"),
             warnings=("WARN_FRESHNESS", "WARN_EXEMPT", V), exempt=True),
    Contract("inventory_monthly.json", "sem_inventory_monthly", ("snapshot_month", "segment"), "snapshot_month",
             ("units_count", "available_units_count", "reserved_units_count", "sold_units_count", "delivered_units_count"), {}, "units_count", ("category", ("snapshot_month",), "segment", ()),
             supported={"month": "snapshot_month", "segment": "segment"}, not_applicable=("zone", "project", "channel", "competitor"),
             warnings=("WARN_SNAPSHOT", V, S), snapshot=("units_count", "available_units_count", "reserved_units_count", "sold_units_count", "delivered_units_count")),
    Contract("inventory_by_project_monthly.json", "sem_inventory_by_project_monthly", ("snapshot_month", "project_id"), "snapshot_month",
             ("units_count", "available_units_count", "reserved_units_count", "sold_units_count", "delivered_units_count"), {}, "units_count", ("category", ("snapshot_month",), "project_id", ()),
             supported={"month": "snapshot_month", "project": "project_id"}, not_applicable=("zone", "segment", "channel", "competitor"),
             warnings=("WARN_SNAPSHOT", "WARN_ONE_DIMENSION", V, S), snapshot=("units_count", "available_units_count", "reserved_units_count", "sold_units_count", "delivered_units_count")),
    Contract("sales_segment_monthly.json", "sem_sales_segment_monthly", ("sale_month", "segment"), "sale_month",
             ("sales_count", "closing_price_sum_gtq", "list_price_sum_gtq", "area_sum_m2", "opening_available_units_count"),
             {"absorption_rate": R("sales_count", "opening_available_units_count"), "average_discount_rate": DISC},
             "sales_count", ("category", ("sale_month",), "segment", ()),
             supported={"month": "sale_month", "segment": "segment"}, not_applicable=("zone", "project", "channel", "competitor"),
             warnings=("WARN_LIST_NOT_CLOSING", "WARN_DISCOUNT", "WARN_ABSORPTION", "WARN_SNAPSHOT", V, S),
             snapshot=("opening_available_units_count",)),
    Contract("sales_zone_monthly.json", "sem_sales_zone_monthly", ("sale_month", "zone_id"), "sale_month",
             ("sales_count", "closing_price_sum_gtq", "list_price_sum_gtq", "area_sum_m2"), {"average_discount_rate": DISC},
             "sales_count", ("category", ("sale_month",), "zone_id", ()),
             supported={"month": "sale_month", "zone": "zone_id"}, not_applicable=("segment", "project", "channel", "competitor"),
             warnings=("WARN_LIST_NOT_CLOSING", "WARN_DISCOUNT", "WARN_ONE_DIMENSION", V, S)),
    Contract("project_summary.json", "sem_project_summary", ("project_id",),
             additive=("units_total_count", "available_units_count", "sales_count", "closing_price_sum_gtq", "list_price_sum_gtq",
                       "sales_last_window_count", "active_months_count"),
             ratios={"sell_through_rate": R("sales_count", "units_total_count"), "sales_velocity": R("sales_count", "active_months_count"),
                     "months_of_inventory": R("available_units_count", "sales_last_window_count", 6), "average_discount_rate": DISC},
             base="units_total_count",
             partition=("category", (), "project_id", ("project_name", "segment", "zone_id", "launch_date", "project_status")),
             supported={"project": "project_id", "segment": "segment", "zone": "zone_id"}, not_applicable=("month", "channel", "competitor"),
             warnings=("WARN_PERIOD_VIEW", "WARN_LIST_NOT_CLOSING", "WARN_DISCOUNT", "WARN_SNAPSHOT", V, S), snapshot=("available_units_count",)),
    Contract("typology_summary.json", "sem_typology_summary", ("typology_id",),
             additive=("units_total_count", "available_units_count"), not_applicable=("month", "zone", "channel", "competitor"),
             supported={"project": "project_id", "segment": "segment"},
             warnings=("WARN_PERIOD_VIEW", "WARN_LIST_NOT_CLOSING", "WARN_SNAPSHOT", "WARN_EXEMPT", V), exempt=True, snapshot=("available_units_count",)),
    Contract("pricing_scenarios_simulated.json", "sem_pricing_scenarios_simulated", ("project_id", "price_change_pct"),
             additive=("available_units_count", "available_list_price_sum_gtq", "sales_last_window_count", "projected_units_sold_simulated",
                       "projected_revenue_gtq_simulated"),
             supported={"project": "project_id"}, not_applicable=("month", "zone", "segment", "channel", "competitor"),
             warnings=("WARN_SIMULATED", "WARN_SCENARIO", "WARN_LIST_NOT_CLOSING", "WARN_PERIOD_VIEW", "WARN_EXEMPT", V), exempt=True,
             snapshot=("available_units_count", "available_list_price_sum_gtq"), assumptions="scenarios"),
    Contract("crm_funnel_channel_monthly.json", "sem_crm_funnel_channel_monthly", ("lead_month", "channel_id", "segment"), "lead_month",
             (*FUNNEL_COUNTS, "lead_to_reservation_days_sum", "lead_to_reservation_days_count"),
             {**FUNNEL_RATIOS, "average_lead_to_reservation_days": R("lead_to_reservation_days_sum", "lead_to_reservation_days_count")},
             "leads_count", ("category", ("lead_month", "channel_id"), "segment", ()), small_sample_on="leads_count",
             supported={"month": "lead_month", "channel": "channel_id", "channel_group": "is_digital", "segment": "segment"},
             not_applicable=("zone", "project", "competitor"), warnings=("WARN_COHORT", "WARN_CRM_NO_RECON", V, S)),
    Contract("crm_funnel_zone_monthly.json", "sem_crm_funnel_zone_monthly", ("lead_month", "zone_id"), "lead_month",
             FUNNEL_COUNTS, FUNNEL_RATIOS, "leads_count", ("category", ("lead_month",), "zone_id", ()), small_sample_on="leads_count",
             supported={"month": "lead_month", "zone": "zone_id"}, not_applicable=("segment", "project", "channel", "competitor"),
             warnings=("WARN_COHORT", "WARN_CRM_NO_RECON", "WARN_ONE_DIMENSION", V, S)),
    Contract("crm_loss_reasons_monthly.json", "sem_crm_loss_reasons_monthly", ("lead_month", "loss_reason"), "lead_month",
             ("lost_count",), {}, "lost_count", ("category", ("lead_month",), "loss_reason", ()),
             supported={"month": "lead_month"}, not_applicable=("zone", "segment", "project", "channel", "competitor"),
             warnings=("WARN_COHORT", "WARN_ONE_DIMENSION", V, S)),
    Contract("crm_quality_monthly.json", "sem_crm_quality_monthly", ("lead_month", "channel_id"), "lead_month",
             ("leads_count", "complete_leads_count", "duplicate_leads_count"),
             {"complete_rate": R("complete_leads_count", "leads_count"), "duplicate_rate": R("duplicate_leads_count", "leads_count")},
             "leads_count", ("category", ("lead_month",), "channel_id", ("is_digital",)), small_sample_on="leads_count",
             supported={"month": "lead_month", "channel": "channel_id", "channel_group": "is_digital"},
             not_applicable=("zone", "segment", "project", "competitor"), warnings=("WARN_COHORT", "WARN_ONE_DIMENSION", V, S)),
    Contract("crm_activity_monthly.json", "sem_crm_activity_monthly", ("event_month", "stage"), "event_month",
             ("events_count", "days_in_stage_sum", "days_in_stage_count"),
             {"average_days_in_stage": R("days_in_stage_sum", "days_in_stage_count")},
             "events_count", ("category", ("event_month",), "stage", ()),
             supported={"month": "event_month"}, not_applicable=("zone", "segment", "project", "channel", "competitor"),
             warnings=("WARN_ONE_DIMENSION", V, S)),
    Contract("filter_options.json", "sem_filter_options", ("filter_name", "filter_value"), exempt=True),
    Contract("dq_results.json", "sem_dq_results", ("rule_id",), exempt=True),
    Contract("dq_metrics.json", "sem_dq_metrics", ("metric_id",), exempt=True),
    Contract("dq_exception_counts.json", "sem_dq_exception_counts", ("rule_id", "column_name"), exempt=True),
)
BY_FILE = {c.file: c for c in CONTRACTS}


def render_markdown() -> str:
    """docs/json_contracts.md se genera desde CONTRACTS (una prueba verifica que no se desvía)."""
    from .config import DISCLAIMER

    out = [
        "# Contratos JSON", "",
        f"> {DISCLAIMER}. por Ricardo Girón. POC para Coordinador de Inteligencia de Negocio.", "",
        "Generado con `python -m pipeline.contracts` desde `pipeline/contracts.py`. No editar a mano.", "",
        "Cada archivo de `data/exports/` es un JSON estático pre-agregado desde una vista `sem_*`. Estructura común: "
        "`schema_version`, `file`, `source_view`, `generated_at`, `synthetic`, `disclaimer`, `period`, `grain`, `min_cell_size`, "
        "`small_sample_threshold`, `small_sample_on`, `columns`, `ratios`, `filters`, `warnings`, `suppressed_cell_count`, `rows`.", "",
        "Cada fila lleva además `suppressed` (celda con menos de 10 registros: medidas nulas, mostrar \"Suprimido\"), "
        f"`is_other_bucket` (fila \"Otros\": dimensión de categoría `{OTHER}`, tasas nulas, recalcular desde componentes) y "
        "`small_sample` (denominador menor que 30; nulo si la celda está suprimida). Las tasas se recalculan en el frontend "
        "sumando componentes (`ratios`): nunca se promedian porcentajes. Tasa nula = denominador 0 (\"Sin dato\").", "",
        "No hay identificadores ni atributos por registro. El resto de los archivos (`dq_*`, `filter_options`) son metadatos exentos de supresión.", "",
        "| Archivo | Vista fuente | Grano | Medidas aditivas | Snapshot (no se suman entre meses) | Tasas (numerador / denominador) | Base de supresión | Filtros que aplican | No aplican |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for c in CONTRACTS:
        ratios = "; ".join(f"`{n}` = ({' + '.join(('' if s > 0 else '-') + f'`{col}`' for col, s in r.numerator)})"
                           f"{' x ' + str(r.scale) if r.scale != 1 else ''} / `{r.denominator}`" for n, r in c.ratios.items()) or "-"
        out.append(f"| `{c.file}` | `{c.view}` | {', '.join(f'`{g}`' for g in c.grain)} | "
                   f"{', '.join(f'`{m}`' for m in c.additive) or '-'} | {', '.join(f'`{m}`' for m in c.snapshot) or '-'} | {ratios} | {f'`{c.base}`' if c.base else 'exento'} | "
                   f"{', '.join(c.supported) or '-'} | {', '.join(c.not_applicable) or '-'} |")
    out += ["", "`manifest.json` lista los archivos con `sha256`, `content_sha256` (sin `generated_at`), filas, celdas suprimidas, "
            "conteos de fuente, resumen de calidad y parámetros de supresión.", "",
            "## Advertencias por archivo", ""]
    for c in CONTRACTS:
        if c.warnings:
            out.append(f"- `{c.file}`: " + "; ".join(f"`{w}`" for w in c.warnings))
    out += ["", "## Textos de advertencia", ""] + [f"- `{k}`: {v}" for k, v in WARNING_TEXTS.items()]
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    from pathlib import Path

    (Path(__file__).resolve().parent.parent / "docs" / "json_contracts.md").write_text(render_markdown(), encoding="utf-8")
