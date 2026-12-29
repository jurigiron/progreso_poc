"""Utilidades de prueba: lectura independiente de CSV y construcción de datasets pequeños."""
from __future__ import annotations

import csv
from pathlib import Path

from pipeline.build import main
from pipeline.config import SOURCE_SCHEMAS


def read_rows(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def make_raw(src: Path, dst: Path, rows: int = 5, bom: bool = True, edit: dict | None = None) -> Path:
    """Copia las primeras `rows` filas de cada CSV. edit[nombre_csv] = fn(lista_de_filas) -> lista_de_filas."""
    dst.mkdir(parents=True, exist_ok=True)
    for name in SOURCE_SCHEMAS:
        with (src / name).open(encoding="utf-8-sig", newline="") as f:
            data = list(csv.reader(f))
        header, body = data[0], data[1 : rows + 1]
        if edit and name in edit:
            body = edit[name](body)
        with (dst / name).open("w", encoding="utf-8-sig" if bom else "utf-8", newline="") as f:
            csv.writer(f).writerows([header, *body])
    return dst


def run(raw: Path, db: Path, allow_dq_fail: bool = True) -> int:
    """Los datasets pequeños no cubren los 36 meses (DQ-COV, BLOCKING): por defecto se permite el FAIL en diagnóstico."""
    return main(["--raw-dir", str(raw), "--db", str(db)] + (["--allow-dq-fail"] if allow_dq_fail else []))
