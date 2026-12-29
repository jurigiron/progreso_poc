"""python -m pipeline.synth [--out data/raw] [--config plausibility.toml]"""
from __future__ import annotations

import argparse
from pathlib import Path

from ..config import load_settings, resolve_raw_dir
from .generate import generate


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="python -m pipeline.synth", description=__doc__)
    p.add_argument("--out", help="Carpeta de salida (por defecto data/raw/)")
    p.add_argument("--config", help="plausibility.toml alterno")
    args = p.parse_args(argv)
    out = resolve_raw_dir(args.out)
    m = generate(out, load_settings(Path(args.config) if args.config else None))
    for name, info in m["files"].items():
        print(f"{name:28s} {info['rows']:>7d} filas  {info['sha256'][:12]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
