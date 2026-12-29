"""Punto de entrada: python -m pipeline.build

Reconstruye la base DuckDB desde data/raw/ aplicando el SQL en orden (staging, marts, semantic).
Flujo: síntesis opcional, ingesta (BOM), staging, calidad de datos, marts, capa semántica, exportación JSON a carpeta
temporal, validación de contratos y privacidad, auditoría entre archivos y publicación atómica.
Si cualquier paso falla, lo ya publicado en data/exports/ no cambia.
Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import logging
import re
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

import duckdb

from . import audit, dq, export_json, export_validate, ingest
from .config import (DEFAULT_CONFIG_PATH, SQL_DIR, TABLES, ExitCode, load_settings, resolve_db_path, resolve_export_dir,
                     resolve_raw_dir)

log = logging.getLogger("pipeline")


class BuildError(Exception):
    def __init__(self, code: ExitCode, message: str):
        super().__init__(message)
        self.code = code


def _sorted_sql(layer: str) -> list[Path]:
    """Archivos SQL de una capa, ordenados por prefijo numérico (incluye subcarpetas por dominio)."""
    files = list((SQL_DIR / layer).rglob("*.sql"))
    return sorted(files, key=lambda p: (int(re.match(r"(\d+)_", p.name).group(1)), p.name))


def run_sql_layer(con: duckdb.DuckDBPyConnection, layer: str) -> None:
    for path in _sorted_sql(layer):
        log.info("SQL %s/%s", layer, path.name)
        try:
            con.execute("BEGIN")
            con.execute(path.read_text(encoding="utf-8"))
            con.execute("COMMIT")
        except Exception as exc:  # reporta archivo y error de DuckDB
            try:
                con.execute("ROLLBACK")
            except Exception:
                pass
            raise BuildError(ExitCode.SQL, f"Fallo en {layer}/{path.name}: {exc}") from exc


def _reset_db(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    for p in (db_path, Path(str(db_path) + ".wal")):
        if p.exists():
            p.unlink()


def build(raw_dir: Path, db_path: Path, export_dir: Path, settings: dict, synth: bool = False,
          allow_dq_fail: bool = False, config_path: Path | None = None) -> ExitCode:
    if synth:
        from .synth.generate import generate

        try:
            generate(raw_dir, settings)
        except Exception as exc:
            raise BuildError(ExitCode.SYNTH, f"El generador sintético falló: {exc}") from exc
    problems = ingest.validate_sources(raw_dir)
    if problems:
        raise BuildError(ExitCode.SOURCES, "Fuentes inválidas:\n  " + "\n  ".join(problems))
    _reset_db(db_path)  # reconstrucción desde cero; nunca toca data/exports/
    con = duckdb.connect(str(db_path))
    try:
        log.info("Landing raw_* desde %s", raw_dir)
        manifest = ingest.land_raw(con, raw_dir)
        bad = [m["file_name"] for m in manifest if m["csv_data_rows"] != m["landed_rows"]]
        if bad:
            raise BuildError(ExitCode.INGEST_INTEGRITY, f"Conteo CSV distinto de raw_* en: {bad}")
        dq.create_support_tables(con, settings)
        run_sql_layer(con, "staging")
        mismatches = ingest.verify_row_counts(con, raw_dir)
        if mismatches:
            raise BuildError(ExitCode.INGEST_INTEGRITY, "Conteos csv/raw/stg distintos: " + "; ".join(mismatches))
        dq.run_dq(con, settings)
        changed = ingest.finalize_checksums(con, raw_dir)
        if changed:
            raise BuildError(ExitCode.INGEST_INTEGRITY, f"Checksum de data/raw cambió en: {changed}")
        dq.add_ingest_results(con, len(mismatches), len(changed))
        failed = dq.blocking_failures(con)
        _print_summary(con)
        if failed:  # no se publica nada
            log.error("Reglas BLOCKING en FAIL: %s. No se publican exportaciones.", ", ".join(failed))
            return ExitCode.OK if allow_dq_fail else ExitCode.DQ_BLOCKING_FAIL
        run_sql_layer(con, "marts")
        dq.run_mart_checks(con)
        failed = dq.blocking_failures(con)
        _print_marts(con)
        if failed:
            log.error("Reglas BLOCKING de marts en FAIL: %s. No se publican exportaciones.", ", ".join(failed))
            return ExitCode.OK if allow_dq_fail else ExitCode.DQ_BLOCKING_FAIL
        run_sql_layer(con, "semantic")
        _export(con, export_dir, settings, db_path.parent, config_path or DEFAULT_CONFIG_PATH)
        return ExitCode.OK
    finally:
        con.close()


def _export(con: duckdb.DuckDBPyConnection, export_dir: Path, settings: dict, work_dir: Path, config_path: Path) -> None:
    """Exporta a carpeta temporal, valida y audita; solo entonces publica. Si algo falla, lo publicado queda intacto."""
    tmp = export_dir.with_name(export_dir.name + ".tmp")
    try:
        ts = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        results = export_json.build_all(con, settings, ts)
        errors = export_validate.validate_all(results, settings["export"]["min_cell_size"], settings["export"]["small_sample_threshold"])
        if errors:
            raise BuildError(ExitCode.EXPORT_INVALID, "Exportación inválida:\n  " + "\n  ".join(errors[:25]))
        report = audit.run({r.contract.file: r.doc for r in results}, audit.default_identities())
        work_dir.mkdir(parents=True, exist_ok=True)
        (work_dir / "audit_report.json").write_text(json.dumps(report.as_dict(), ensure_ascii=False, indent=2), encoding="utf-8")
        if not report.ok:
            raise BuildError(ExitCode.AUDIT_FAIL, f"Auditoría de privacidad: {len(report.leaks)} fugas, "
                             f"{len(report.inconsistencies)} identidades rotas. Ver audit_report.json")
        counts = [(r[0].removesuffix(".csv"), r[1]) for r in
                  con.execute("SELECT file_name, csv_data_rows FROM ingest_manifest ORDER BY file_name").fetchall()]
        summary = con.execute("SELECT severity, status, count(*) FROM dq_results GROUP BY 1, 2 ORDER BY 1, 2").fetchall()
        manifest = export_json.build_manifest(results, counts, summary, settings, ts,
                                              hashlib.sha256(config_path.read_bytes()).hexdigest())
        export_json.write_tmp(tmp, results, manifest)
        names = export_json.publish(tmp, export_dir)
        log.info("Publicados %d archivos JSON en %s (celdas suprimidas: %d). Auditoría: %d identidades, 0 fugas",
                 len(names), export_dir, manifest["suppressed_cell_count_total"], len(report.identities))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _print_summary(con: duckdb.DuckDBPyConnection) -> None:
    log.info("%-24s %8s %8s %9s", "tabla", "raw", "stg", "inválidas")
    for spec in TABLES:
        raw = con.execute(f"SELECT count(*) FROM raw_{spec.name}").fetchone()[0]
        stg, inv = con.execute(f"SELECT count(*), count(*) FILTER (WHERE NOT is_valid) FROM stg_{spec.name}").fetchone()
        log.info("%-24s %8d %8d %9d", spec.name, raw, stg, inv)
    counts = {k: n for k, n in con.execute("SELECT status, count(*) FROM dq_results GROUP BY status").fetchall()}
    log.info("dq_results: %d PASS, %d FAIL (datos sintéticos, POC conceptual no oficial de Cementos Progreso)",
             counts.get("PASS", 0), counts.get("FAIL", 0))


def _print_marts(con: duckdb.DuckDBPyConnection) -> None:
    for name in sorted(r[0] for r in con.execute("SELECT table_name FROM duckdb_tables() WHERE table_name LIKE 'dim\\_%' ESCAPE '\\' OR table_name LIKE 'fct\\_%' ESCAPE '\\'").fetchall()):
        log.info("%-28s %8d filas", name, con.execute(f"SELECT count(*) FROM {name}").fetchone()[0])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m pipeline.build", description=__doc__)
    parser.add_argument("--synth", action="store_true", help="Regenera los CSV sintéticos en --raw-dir antes de construir")
    parser.add_argument("--raw-dir", help="Carpeta con los 8 CSV (por defecto data/raw/)")
    parser.add_argument("--db", help="Archivo DuckDB (por defecto data/processed/rem_poc.duckdb)")
    parser.add_argument("--export-dir", help="Carpeta de los JSON publicados (por defecto data/exports/)")
    parser.add_argument("--config", help="plausibility.toml alterno")
    parser.add_argument("--allow-dq-fail", action="store_true",
                        help="Diagnóstico local: un FAIL BLOCKING sale con código 0, pero nunca publica exportaciones")
    args = parser.parse_args(argv)
    db_path = resolve_db_path(args.db)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        handlers=[logging.StreamHandler(), logging.FileHandler(db_path.parent / "build.log", mode="w")],
    )
    try:
        cfg_path = Path(args.config) if args.config else DEFAULT_CONFIG_PATH
        settings = load_settings(cfg_path)
        return int(build(resolve_raw_dir(args.raw_dir), db_path, resolve_export_dir(args.export_dir), settings,
                         args.synth, args.allow_dq_fail, cfg_path))
    except BuildError as exc:
        log.error("%s", exc)
        return int(exc.code)
    except Exception:
        log.exception("Error interno")
        return int(ExitCode.INTERNAL)


if __name__ == "__main__":
    sys.exit(main())
