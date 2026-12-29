"""R11 y R12: documentación coherente con el esquema, dependencias aprobadas y sin restos del dominio anterior."""
from __future__ import annotations

import re
import tomllib
from pathlib import Path

from pipeline.config import CREDIT, CREDIT_TAG, DISCLAIMER, TABLES

ROOT = Path(__file__).resolve().parent.parent
# Rutas ya migradas al dominio actual. Se amplía en cada paso; al terminar la Fase 3 cubre todo el repositorio.
MIGRATED = ["pipeline", "tests", "sql", "docs", "README.md", "README_DICCIONARIO.md", "pyproject.toml", ".env.example", ".kiro/steering"]
OLD_DOMAIN = re.compile(r"\bBAC\b|vana|microcr|nbo_|speech|\bNPS\b|customer_id|Channel & Experience|cei_poc|CEI_", re.IGNORECASE)


def _files(rel: str):  # noqa: D103
    p = ROOT / rel
    return [p] if p.is_file() else [f for f in p.rglob("*") if f.is_file() and "__pycache__" not in f.parts]


def test_data_dictionary_lists_every_table_and_column_in_order():  # R11.1
    text = (ROOT / "README_DICCIONARIO.md").read_text(encoding="utf-8")
    for spec in TABLES:
        section = text.split(f"## {spec.name}\n", 1)[1].split("\n## ", 1)[0]
        cols = re.findall(r"^\| `([a-z0-9_]+)` \|", section, re.MULTILINE)
        assert cols == list(spec.columns), spec.name
        for c in spec.columns:
            assert (c in spec.optional) == bool(re.search(rf"\| `{c}` \| [^|]+ \| no \|", section)), (spec.name, c)


def test_only_approved_python_dependencies():  # R12.2
    deps = tomllib.loads((ROOT / "pyproject.toml").read_text())["project"]
    assert [d.split(">")[0] for d in deps["dependencies"]] == ["duckdb"]
    assert [d.split(">")[0] for d in deps["optional-dependencies"]["test"]] == ["pytest"]


def test_readme_has_disclaimer_and_credit():  # R11.3
    text = (ROOT / "README.md").read_text(encoding="utf-8")
    assert DISCLAIMER in text and CREDIT in text and CREDIT_TAG in text


def test_no_old_domain_terms_in_migrated_files():  # R12.1
    hits = [(str(f.relative_to(ROOT)), m.group(0)) for rel in MIGRATED for f in _files(rel) if f.name not in ("test_repo_hygiene.py", "test_sql_static.py") and f.suffix != ".pyc"
            for m in [OLD_DOMAIN.search(f.read_text(encoding="utf-8", errors="ignore"))] if m]
    assert hits == []


def test_json_contracts_doc_matches_contracts():  # R11.1
    from pipeline.contracts import render_markdown

    assert (ROOT / "docs" / "json_contracts.md").read_text(encoding="utf-8") == render_markdown()


def test_frontend_public_data_matches_published_exports():  # el frontend versionado sirve exactamente los JSON publicados
    import hashlib

    pub, front = ROOT / "data" / "exports", ROOT / "frontend" / "public" / "data"
    if not (pub.exists() and front.exists()):
        return
    sha = lambda d: {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(d.glob("*.json"))}  # noqa: E731
    assert sha(pub) == sha(front)


def test_vercel_config_and_lockfile_are_consistent():  # lección 9
    import json

    cfg = json.loads((ROOT / "frontend" / "vercel.json").read_text())
    assert cfg["installCommand"] == "npm ci" and cfg["outputDirectory"] == "dist" and cfg["framework"] == "vite"
    csp = next(h["value"] for blk in cfg["headers"] for h in blk["headers"] if h["key"] == "Content-Security-Policy")
    assert "connect-src 'self'" in csp and "http" not in csp
    pkg = json.loads((ROOT / "frontend" / "package.json").read_text())
    lock = json.loads((ROOT / "frontend" / "package-lock.json").read_text())
    assert lock["name"] == pkg["name"] == "rem-frontend"
    approved = {"react", "react-dom", "recharts", "lucide-react"}
    assert set(pkg["dependencies"]) == approved
    assert set(pkg["devDependencies"]) <= {"@tailwindcss/vite", "@types/node", "@types/react", "@types/react-dom", "@vitejs/plugin-react",
                                           "tailwindcss", "typescript", "vite", "playwright-core"}

def test_no_real_company_data_or_logo_assets_are_committed():
    brand = ROOT / "frontend" / "public" / "brand"
    assert not brand.exists() or all(p.name in {"logo.png", "logo.svg", "README.md"} for p in brand.iterdir())
    palette = (ROOT / "frontend" / "src" / "theme" / "tokens.css").read_text(encoding="utf-8") if (ROOT / "frontend" / "src" / "theme" / "tokens.css").exists() else ""
    assert "#5B94FF".lower() not in palette.lower()
