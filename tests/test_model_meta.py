"""El explorador del modelo se alimenta de frontend/src/lib/model.json, derivado del SQL y de la base real."""
from __future__ import annotations
import json
import re
from pipeline import model_meta
from pipeline.config import MART_OF, ROOT, SPEC
from pipeline.contracts import CONTRACTS
def test_model_json_is_up_to_date(built_db):
    on_disk = json.loads((ROOT / "frontend" / "src" / "lib" / "model.json").read_text(encoding="utf-8"))
    assert on_disk == json.loads(json.dumps(model_meta.build(built_db), ensure_ascii=False)), "regenera con: python -m pipeline.model_meta"
def test_nodes_edges_and_lineage_match_the_real_model(built_db):
    m = model_meta.build(built_db)
    marts = {x["id"]: x for x in m["marts"]}
    assert set(marts) == set(MART_OF.values()) | {"dim_date"} and len(marts) == 15
    assert sum(x["kind"] == "fact" for x in marts.values()) == 7
    pairs = {(e["from"], e["to"]) for e in m["edges"]}
    for fact in (x for x in marts if x.startswith("fct_")):  # todo hecho llega a dim_date
        assert (fact, "dim_date") in pairs, fact
    assert {("fct_sales", "dim_unit"), ("fct_unit_status_snapshot", "dim_unit"), ("fct_market_listing", "dim_competitor"),
            ("fct_market_listing", "dim_source"), ("fct_market_listing", "dim_zone"), ("fct_lead", "dim_channel"), ("fct_demand_signal", "dim_zone")} <= pairs
    refs = {(e["from"], e["to"]) for e in m["edges"] if e["kind"] == "reference" and e["from"].startswith("fct_") and e["to"].startswith("fct_")}
    assert refs == {("fct_crm_stage_event", "fct_lead")}  # referencia de llave, no una unión
    for e in m["edges"]:
        if e["to"] != "dim_date":
            assert e["column"] in marts[e["from"]]["columns"], e
    sql_views = {re.search(r"CREATE OR REPLACE VIEW (\w+)", p.read_text(encoding="utf-8")).group(1)
                 for p in (ROOT / "sql" / "semantic").rglob("*.sql") if "CREATE OR REPLACE VIEW" in p.read_text(encoding="utf-8")}
    assert {v["id"] for v in m["views"]} == sql_views and len(sql_views) == 23
    assert {v["json"] for v in m["views"] if v["json"]} == {c.file for c in CONTRACTS}
    assert all(v["marts"] or v["uses_dq"] or v["id"] == "sem_pricing_scenarios_simulated" for v in m["views"])
    assert {s["id"] for s in m["sources"]} == {f"{t}.csv" for t in MART_OF}
    assert all(SPEC[mm["source_table"]].pk == tuple(mm["pk"]) for mm in m["marts"] if mm["source_table"])
    assert not any(k in json.dumps(m) for k in ("row_count", "SAL-0", "LEA-0", "UNI-0"))
