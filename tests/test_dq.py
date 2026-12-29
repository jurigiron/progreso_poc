"""R3: reglas, cascada, oráculo independiente y bloqueo."""
from __future__ import annotations
from collections import Counter
from pipeline.config import TABLES
from tests.helpers import read_rows
def test_oracle_matches_sql_validity_row_by_row(built_db, expected):
    for spec in TABLES:
        sql = {n: (v, i) for n, v, i in built_db.execute(f"SELECT source_row_number, is_valid, dq_issue FROM stg_{spec.name}").fetchall()}
        for i, issues in enumerate(expected[spec.name], 1):
            valid, issue = sql[i]
            assert valid == (not issues), (spec.name, i, issues, issue)
            assert {x.split(":")[0] for x in (issue or "").split(";") if x} == issues, (spec.name, i, issues, issue)
def test_injected_anomalies_are_found_with_exact_counts(built_db, manifest):
    for a in manifest["anomalies"]:
        n = built_db.execute("SELECT count(DISTINCT source_row_number) FROM dq_exceptions WHERE rule_id = ?", [a["rule_id"]]).fetchone()[0]
        assert n == a["count"], a
def test_cascade_marks_children_of_invalid_parents_and_marts_resolve(built_db):
    n = built_db.execute("SELECT count(*) FROM dq_exceptions WHERE rule_id LIKE 'DQ-CAS-%'").fetchone()[0]
    assert n > 0  # eventos de leads inválidos
    assert built_db.execute("SELECT count(*) FROM dq_results WHERE rule_id LIKE 'DQ-FKM-%' AND status = 'FAIL'").fetchone()[0] == 0
def test_rules_have_severity_threshold_and_pass_fail(built_db):
    res = built_db.execute("SELECT severity, status, count(*) FROM dq_results GROUP BY 1, 2").fetchall()
    assert {r[0] for r in res} == {"WARNING", "BLOCKING"} and {r[1] for r in res} == {"PASS"}
    assert built_db.execute("SELECT count(*) FROM dq_results WHERE severity = 'WARNING' AND threshold IS NULL AND rule_id NOT LIKE 'DQ-REC-%'").fetchone()[0] == 0
    assert built_db.execute("SELECT count(*) FROM dq_results WHERE rule_id LIKE 'DQ-ING-%' AND severity = 'BLOCKING'").fetchone()[0] == 3
def test_invalid_rows_are_kept_not_deleted(built_db, raw_dir):
    for spec in TABLES:
        assert built_db.execute(f"SELECT count(*) FROM stg_{spec.name}").fetchone()[0] == len(read_rows(raw_dir / spec.csv_name))
    assert built_db.execute("SELECT count(*) FROM stg_sales WHERE NOT is_valid").fetchone()[0] > 0
def test_informative_metrics_are_reported_not_errors(built_db):
    ids = {r[0] for r in built_db.execute("SELECT metric_id FROM dq_metrics").fetchall()}
    assert {"DQ-MET-leads-incomplete", "DQ-MET-leads-duplicate-contact", "DQ-MET-listings-open", "DQ-MET-sales-no-deed"} <= ids
    assert built_db.execute("SELECT count(*) FROM dq_results WHERE rule_id = 'DQ-REC-crm-sales'").fetchone()[0] == 1
def test_rule_ids_in_oracle_cover_all_exception_rules(built_db, expected):
    sql_rules = Counter(r[0] for r in built_db.execute("SELECT DISTINCT rule_id FROM dq_exceptions").fetchall())
    oracle_rules = {x for t in expected.values() for s in t for x in s}
    assert set(sql_rules) == oracle_rules
