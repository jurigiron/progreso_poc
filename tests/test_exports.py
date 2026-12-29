"""R6: contratos JSON, privacidad, supresión, snapshots y etiquetado de simulados."""
from __future__ import annotations
import json
import re
from pipeline import export_validate
from pipeline.config import DISCLAIMER, load_settings
from pipeline.contracts import BY_FILE, CONTRACTS, FORBIDDEN_KEYS, ID_PATTERNS, OTHER
def test_published_files_match_contracts(published):
    assert set(published) == {c.file for c in CONTRACTS} | {"manifest.json"}
    for c in CONTRACTS:
        d = published[c.file]
        assert d["disclaimer"] == DISCLAIMER and d["synthetic"] is True and d["grain"] == list(c.grain)
        assert d["snapshot_columns"] == list(c.snapshot)
def test_validator_accepts_the_real_exports(results):
    cfg = load_settings()["export"]
    assert export_validate.validate_all(list(results.values()), cfg["min_cell_size"], cfg["small_sample_threshold"]) == []
def test_no_record_identifiers_or_forbidden_keys(published):
    text = json.dumps(published)
    assert not re.search("|".join(ID_PATTERNS), text)
    def walk(o):
        if isinstance(o, dict):
            assert not (set(o) & FORBIDDEN_KEYS), set(o) & FORBIDDEN_KEYS
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(published)
def test_published_cells_respect_min_size_and_suppressed_are_null(published):
    for c in CONTRACTS:
        if c.exempt:
            continue
        for r in published[c.file]["rows"]:
            if r["suppressed"]:
                assert all(r[m] is None for m in (*c.additive, *c.ratios)), c.file  # "Suprimido", nunca 0
            elif c.base:
                assert r[c.base] >= 10, (c.file, r)
        assert any(r["is_other_bucket"] for r in published[c.file]["rows"]) or published[c.file]["suppressed_cell_count"] == 0
def test_other_bucket_never_below_minimum_and_has_no_ratios(published):
    for c in CONTRACTS:
        for r in published[c.file]["rows"]:
            if r.get("is_other_bucket"):
                assert r[c.base] >= 10 and all(r[x] is None for x in c.ratios)
def test_ratios_have_numerator_and_denominator_and_null_when_denominator_is_zero(published):
    for c in CONTRACTS:
        doc = published[c.file]
        assert set(doc["ratios"]) == set(c.ratios)
        for name, rt in doc["ratios"].items():
            assert rt["denominator"] in c.additive and all(n["column"] in c.additive for n in rt["numerator"])
        if c.exempt:
            continue
        for r in doc["rows"]:
            for name, ratio in c.ratios.items():
                if not r["suppressed"] and not r["is_other_bucket"] and r[ratio.denominator] == 0:
                    assert r[name] is None
def test_average_discount_and_price_per_m2_recompute_from_components(published):
    for r in published["sales_segment_monthly.json"]["rows"]:
        if not r["suppressed"] and not r["is_other_bucket"] and r["list_price_sum_gtq"]:
            assert r["average_discount_rate"] == __import__("pytest").approx(1 - float(r["closing_price_sum_gtq"]) / float(r["list_price_sum_gtq"]))
    for r in published["market_supply_monthly.json"]["rows"]:
        if not r["suppressed"] and not r["is_other_bucket"]:
            assert r["price_per_m2_gtq"] == __import__("pytest").approx(float(r["list_price_sum_gtq"]) / float(r["area_sum_m2"]))
def test_snapshot_columns_are_declared_and_simulated_columns_are_labeled(published):
    for name in ("inventory_monthly.json", "inventory_by_project_monthly.json", "own_offer_monthly.json", "market_supply_monthly.json"):
        assert published[name]["snapshot_columns"], name
    assert "sales_count" not in published["sales_segment_monthly.json"]["snapshot_columns"]
    assert published["sales_segment_monthly.json"]["snapshot_columns"] == ["opening_available_units_count"]
    for doc in published.values():
        for col in doc.get("columns", []):
            assert ("simulated" in col["name"]) == col["simulated"]
    sc = published["pricing_scenarios_simulated.json"]
    assert sc["assumptions"]["elasticity_simulated"] == load_settings()["scenarios"]["elasticity_simulated"]
    assert {r["price_change_pct"] for r in sc["rows"]} == {-10, -5, 0, 5, 10}
    assert any(w["code"] == "WARN_SCENARIO" for w in sc["warnings"])
def test_filters_not_supported_are_declared_not_applicable(published):
    f = published["project_summary.json"]["filters"]
    assert "month" in f["not_applicable"] and set(f["supported"]) == {"project", "segment", "zone"}
    f = published["crm_funnel_channel_monthly.json"]["filters"]
    assert {"month", "channel", "channel_group", "segment"} == set(f["supported"]) and "zone" in f["not_applicable"]
def test_totals_conserve_between_published_and_view(results):
    for r in results.values():
        c = r.contract
        if c.exempt:
            continue
        for m in c.additive:
            pub = sum(float(x[m]) for x in r.doc["rows"] if not x["suppressed"] and x[m] is not None)
            view = sum(float(x[m]) for x in r.view_rows if x[m] is not None)
            assert abs(pub + float(r.hidden.get(m, 0)) - view) < 1e-6, (c.file, m)
def test_small_cell_edge_case_is_suppressed_with_complementary_other(results):
    r = results["sales_zone_monthly.json"]
    assert r.doc["suppressed_cell_count"] > 0 and any(x["is_other_bucket"] for x in r.doc["rows"])
def test_manifest_hashes_and_counts(published):
    m = published["manifest.json"]
    assert m["suppressed_cell_count_total"] == sum(published[c.file]["suppressed_cell_count"] for c in CONTRACTS)
    assert {x["entity"] for x in m["source_row_counts"]} >= {"sales", "leads", "market_listings"}
