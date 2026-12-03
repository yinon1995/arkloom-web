#!/usr/bin/env python3
"""Classify a project into S0-S3 from .security/profile.toml [factors] and list the controls that apply.

Usage:
  classify.py <repo>                 # reads <repo>/.security/profile.toml
  classify.py --factors '<toml>'     # inline factors, e.g. 'internet_exposure="public"'
  classify.py <repo> --json
Exit: 0 ok, 3 input error. Never writes files.
"""
from __future__ import annotations

import argparse
import json
import sys
import tomllib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pslib  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("repo", nargs="?", default=".")
    ap.add_argument("--factors", help="inline TOML key=value lines for [factors]")
    ap.add_argument("--features", default="", help="comma-separated feature flags")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()

    if a.factors is not None:
        factors = tomllib.loads(a.factors.replace(";", "\n"))
        features = {x.strip(): True for x in a.features.split(",") if x.strip()}
        declared = None
    else:
        prof, err = pslib.load_profile(Path(a.repo))
        if err:
            print(f"error: {err}. Create it from templates/profile.toml.", file=sys.stderr)
            return 3
        factors = prof.get("factors", {})
        features = prof.get("features", {})
        declared = prof.get("classification", {}).get("declared_level")

    level, reasons, errors = pslib.classify(factors)
    if errors:
        print("error: " + "; ".join(errors), file=sys.stderr)
        return 3
    unknown = [k for k in features if k not in pslib.FEATURES]
    feats = pslib.derived_features(factors, features)
    effective = level
    if declared and declared in pslib.LEVELS and pslib.lvl(declared) > pslib.lvl(level):
        effective = declared  # owner may choose stricter, never weaker
    mand, rec = [], []
    for c in pslib.load_catalog():
        kind = pslib.applicable(c, effective, feats)
        if kind == "mandatory":
            mand.append(c["id"])
        elif kind == "recommended":
            rec.append(c["id"])
    out = {
        "computed_level": level,
        "declared_level": declared,
        "effective_level": effective,
        "downgrade_attempt": bool(declared and declared in pslib.LEVELS and pslib.lvl(declared) < pslib.lvl(level)),
        "reasons": reasons,
        "features": sorted(feats),
        "unknown_features": unknown,
        "mandatory_controls": mand,
        "recommended_controls": rec,
    }
    if a.json:
        print(json.dumps(out, indent=2))
    else:
        print(f"Level: {effective} ({pslib.LEVEL_NAMES[effective]})  computed={level} declared={declared}")
        if out["downgrade_attempt"]:
            print("WARNING: declared level is LOWER than computed; the computed level applies.")
        print("Why: " + "; ".join(reasons))
        print("Features: " + (", ".join(out["features"]) or "-"))
        if unknown:
            print("Unknown features (ignored): " + ", ".join(unknown))
        print(f"Mandatory controls ({len(mand)}): " + ", ".join(mand))
        print(f"Recommended controls ({len(rec)}): " + (", ".join(rec) or "-"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
