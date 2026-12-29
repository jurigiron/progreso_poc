"""Validación de contratos, privacidad y totales de los JSON antes de publicarlos (R8).

Devuelve una lista de errores; vacía = válido. Datos sintéticos. Proyecto conceptual no oficial de Cementos Progreso.
"""
from __future__ import annotations

import re
from decimal import Decimal

from .config import DISCLAIMER
from .contracts import FORBIDDEN_KEYS, ID_PATTERNS, OTHER
from .export_json import FLAGS, FileResult

_ID = re.compile("|".join(ID_PATTERNS))
_KIND_OK = {
    "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
    "number": lambda v: isinstance(v, (int, float, Decimal)) and not isinstance(v, bool),
    "string": lambda v: isinstance(v, str),
    "boolean": lambda v: isinstance(v, bool),
    "date": lambda v: hasattr(v, "isoformat"),
}


def _walk(o, errs: list[str], where: str) -> None:
    if isinstance(o, dict):
        for k, v in o.items():
            if k in FORBIDDEN_KEYS:
                errs.append(f"{where}: llave prohibida '{k}'")
            _walk(v, errs, f"{where}.{k}")
    elif isinstance(o, (list, tuple)):
        for v in o:
            _walk(v, errs, where)
    elif isinstance(o, str) and _ID.search(o):
        errs.append(f"{where}: valor con formato de identificador '{o[:20]}'")


def _num(v) -> Decimal:
    return Decimal(str(v))


def validate_file(res: FileResult, min_cell: int, small_n: int) -> list[str]:
    c, doc, f = res.contract, res.doc, res.contract.file
    errs: list[str] = []
    _walk(doc, errs, f)
    if doc["disclaimer"] != DISCLAIMER or doc["synthetic"] is not True:
        errs.append(f"{f}: disclaimer o bandera sintética incorrectos")
    expected_cols = [*res.columns, *FLAGS]
    if [col["name"] for col in doc["columns"]] != expected_cols:
        errs.append(f"{f}: columnas distintas de la vista y las banderas")
    kinds = {col["name"]: col["type"] for col in doc["columns"]}
    for col in doc["columns"]:
        if ("simulated" in col["name"]) != col["simulated"]:
            errs.append(f"{f}: columna '{col['name']}' con bandera simulated incoherente")
    rows = doc["rows"]
    seen = set()
    for i, r in enumerate(rows):
        if list(r) != expected_cols:
            errs.append(f"{f}[{i}]: llaves de fila distintas del contrato")
            break
        for name, kind in kinds.items():
            v = r[name]
            if v is not None and not _KIND_OK[kind](v):
                errs.append(f"{f}[{i}].{name}: tipo {type(v).__name__} no es {kind}")
        key = tuple(r[g] for g in c.grain) + (r["is_other_bucket"],)
        if key in seen:
            errs.append(f"{f}[{i}]: grano duplicado {key}")
        seen.add(key)
        if c.exempt:
            continue
        if r["suppressed"]:
            vals = [r[m] for m in (*c.additive, *c.ratios)]
            if any(v is not None for v in vals):
                errs.append(f"{f}[{i}]: celda suprimida con valores")
            if r["small_sample"] is not None:
                errs.append(f"{f}[{i}]: celda suprimida con small_sample")
            continue
        if c.base and r[c.base] is not None and r[c.base] < min_cell:
            errs.append(f"{f}[{i}]: celda publicada con base {r[c.base]} < {min_cell}")
        if any(r[m] is None for m in c.additive):
            errs.append(f"{f}[{i}]: medida aditiva nula en celda no suprimida")
        if r["is_other_bucket"]:
            if any(r[m] is not None for m in c.ratios):
                errs.append(f"{f}[{i}]: la fila Otros no debe llevar tasas")
            continue
        for name, ratio in c.ratios.items():  # R8.4: tasa recalculada desde sus componentes
            den = r[ratio.denominator]
            num = sum(_num(r[col]) * s for col, s in ratio.numerator)
            if den in (None, 0):
                if r[name] is not None:
                    errs.append(f"{f}[{i}].{name}: tasa no nula con denominador 0")
            elif r[name] is None or abs(float(num * ratio.scale / _num(den)) - float(r[name])) > 1e-6 * max(1.0, abs(float(r[name]))):
                errs.append(f"{f}[{i}].{name}: no coincide con numerador/denominador")
        if c.small_sample_on:
            n = r[c.small_sample_on]
            if r["small_sample"] != (n is not None and n < small_n):
                errs.append(f"{f}[{i}]: small_sample incoherente con {c.small_sample_on}={n}")
    if not c.exempt:
        if not any(r["is_other_bucket"] for r in rows) and not rows:
            errs.append(f"{f}: sin filas")
        # R8.6 y R9.4: totales del archivo = totales de la vista (publicadas + Otros + ocultas no publicadas)
        for m in c.additive:
            pub = sum(_num(r[m]) for r in rows if not r["suppressed"] and r[m] is not None)
            view = sum(_num(r[m]) for r in res.view_rows if r[m] is not None)
            if pub + _num(res.hidden.get(m, 0)) != view:
                errs.append(f"{f}.{m}: total publicado {pub} + oculto {res.hidden.get(m, 0)} distinto de la vista {view}")
    return errs


def validate_all(results: list[FileResult], min_cell: int, small_n: int) -> list[str]:
    errs: list[str] = []
    for r in results:
        errs += validate_file(r, min_cell, small_n)
    return errs
