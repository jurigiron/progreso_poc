"""R5.1: cada KPI de los contratos está en el diccionario con todos sus campos y vista real."""
from __future__ import annotations
import re
from pipeline.config import ROOT
from pipeline.contracts import CONTRACTS
DOC = (ROOT / "docs" / "kpi_dictionary.md").read_text(encoding="utf-8")
FIELDS = ("Nombre", "Identificador técnico", "Vista fuente", "Columnas usadas", "Fórmula", "Numerador", "Denominador", "Grano",
          "Dimensión de tiempo", "Filtros", "Unidad", "Limitaciones")
def entries():
    for sec in re.split(r"^### ", DOC.split("## Metadatos de calidad")[0], flags=re.MULTILINE)[1:]:
        yield sec
def test_every_entry_has_all_fields_and_a_real_view():
    sql_views = {m for p in (ROOT / "sql" / "semantic").rglob("*.sql") for m in re.findall(r"CREATE OR REPLACE VIEW (\w+)", p.read_text(encoding="utf-8"))}
    n = 0
    for sec in entries():
        n += 1
        for f in FIELDS:
            assert f"- **{f}:**" in sec, (sec[:40], f)
        assert re.search(r"\*\*Vista fuente:\*\* `(\w+)`", sec).group(1) in sql_views
    assert n >= 30
def test_every_contract_ratio_is_documented_for_its_view():
    pairs = {(re.search(r"Identificador técnico:\*\* `(\w+)`", s).group(1), re.search(r"Vista fuente:\*\* `(\w+)`", s).group(1)) for s in entries()}
    documented_names = {i for i, _ in pairs}
    for c in CONTRACTS:
        for ratio in c.ratios:
            assert ratio in documented_names, (c.file, ratio)
def test_simulated_and_scenario_entries_say_simulated():
    for s in entries():
        if "_simulated" in s.split("\n")[0] or "simulated" in re.search(r"Identificador técnico:\*\* `(\w+)`", s).group(1):
            assert "SIMULADO" in s.upper()
def test_dictionary_states_list_vs_closing_and_snapshot_rules():
    assert "Precio de lista no es precio de cierre" in DOC and "nunca se suman entre meses" in DOC and "no es rentabilidad" in DOC.lower()
