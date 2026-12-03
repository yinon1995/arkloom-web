"""Shared library for production-security scripts. Python 3.11+ stdlib only."""
from __future__ import annotations

import csv
import tomllib
from datetime import date
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
CATALOG = SKILL_DIR / "data" / "controls.toml"
ASVS_CSV = SKILL_DIR / "data" / "asvs-5.0.0-en.csv"
LEVELS = ["S0", "S1", "S2", "S3"]
LEVEL_NAMES = {"S0": "Internal", "S1": "Public", "S2": "Commercial", "S3": "Critical"}
FEATURES = [
    "auth", "api", "database", "browser_app", "user_data", "multi_tenant", "admin_interface",
    "file_upload", "outbound_fetch", "shell_exec", "payments", "webhooks", "ai_llm",
    "ai_agent_tools", "containers", "iac", "ci_cd", "published_artifacts", "platform_deploy",
]
# Markers that a CI job deploys to production.
DEPLOY_MARKERS = [
    "actions/deploy-pages", "peaceiris/actions-gh-pages", "JamesIves/github-pages-deploy-action",
    "amondnet/vercel-action", "vercel deploy", "vercel --prod", "netlify deploy", "nwtgck/actions-netlify",
    "cloudflare/wrangler-action", "cloudflare/pages-action", "wrangler deploy", "wrangler pages deploy",
    "firebase deploy", "FirebaseExtended/action-hosting-deploy", "flyctl deploy", "superfly/flyctl-actions",
    "railway up", "render deploy", "gcloud run deploy", "google-github-actions/deploy-",
    "aws s3 sync", "aws-actions/amazon-ecs-deploy", "kubectl apply", "helm upgrade", "docker push",
    "docker/build-push-action", "npm publish", "pnpm publish", "twine upload", "pypa/gh-action-pypi-publish",
    "cargo publish", "appleboy/ssh-action", "rsync ", "scp ", "environment: production",
]
# Files indicating a deploy path that may bypass CI (platform git integrations / CLI deploys).
PLATFORM_FILES = {
    "vercel.json": "Vercel", ".vercel/project.json": "Vercel", "netlify.toml": "Netlify",
    "wrangler.toml": "Cloudflare", "wrangler.json": "Cloudflare", "wrangler.jsonc": "Cloudflare",
    "firebase.json": "Firebase", ".firebaserc": "Firebase", "render.yaml": "Render", "fly.toml": "Fly.io",
    "app.yaml": "Google App Engine", "Procfile": "Heroku-style", "railway.json": "Railway", "amplify.yml": "AWS Amplify",
}
# Maximum exception lifetime (days) per level.
EXCEPTION_MAX_DAYS = {"S0": 365, "S1": 180, "S2": 90, "S3": 30}


def lvl(level: str) -> int:
    if level not in LEVELS:
        raise ValueError(f"unknown level {level!r}; expected one of {LEVELS}")
    return LEVELS.index(level)


def load_catalog() -> list[dict]:
    data = tomllib.loads(CATALOG.read_text(encoding="utf-8"))
    controls = data["control"]
    for c in controls:
        c.setdefault("recommend", c["level"])
        c.setdefault("when", [])
        c.setdefault("max_age", 365)
        c.setdefault("asvs", [])
        c.setdefault("refs", [])
    return controls


def load_asvs() -> dict[str, dict]:
    """Return {id: row} for every chapter, section and requirement id in ASVS 5.0.0."""
    ids: dict[str, dict] = {}
    with ASVS_CSV.open(encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            ids[row["req_id"]] = row
            ids.setdefault(row["section_id"], {"section_name": row["section_name"]})
            ids.setdefault(row["chapter_id"], {"chapter_name": row["chapter_name"]})
    return ids


# --------------------------------------------------------------------------- classification

FACTOR_DEFAULTS = {
    "internet_exposure": "none",        # none | private | public
    "authentication": False,
    "user_data": "none",                # none | basic | sensitive
    "data_volume": "small",             # small | large (>10k people or bulk records)
    "multi_tenant": False,
    "payments": "none",                 # none | hosted | direct
    "privileged_integrations": False,   # holds creds with write/admin power over infra, prod data or others' accounts
    "availability": "best_effort",      # best_effort | business | critical
    "compromise_impact": "low",         # low | moderate | severe
    "ai_agent": "none",                 # none | llm | tools
    "untrusted_input_to_agent": False,
    "commercial": False,
}
FACTOR_ENUMS = {
    "internet_exposure": {"none", "private", "public"},
    "user_data": {"none", "basic", "sensitive"},
    "data_volume": {"small", "large"},
    "payments": {"none", "hosted", "direct"},
    "availability": {"best_effort", "business", "critical"},
    "compromise_impact": {"low", "moderate", "severe"},
    "ai_agent": {"none", "llm", "tools"},
}


def normalize_factors(raw: dict) -> tuple[dict, list[str]]:
    errors = []
    f = dict(FACTOR_DEFAULTS)
    for k, v in (raw or {}).items():
        if k not in FACTOR_DEFAULTS:
            errors.append(f"unknown factor {k!r}")
            continue
        if k in FACTOR_ENUMS and v not in FACTOR_ENUMS[k]:
            errors.append(f"factor {k}={v!r} not in {sorted(FACTOR_ENUMS[k])}")
            continue
        if k not in FACTOR_ENUMS and not isinstance(v, bool):
            errors.append(f"factor {k} must be true/false")
            continue
        f[k] = v
    return f, errors


# Annual exceptions cover operational evidence gaps only; no scanner fingerprints.
INFORMATIONAL_RESIDUALS = frozenset({
    "SEC-03", "CI-02", "WEB-01", "DATA-03", "AZ-04", "CI-04",
    "AVL-02", "AVL-03", "LOG-01", "LOG-02",
})


def informational_site(profile):
    mode = profile.get("governance", {}).get("website_mode")
    if mode not in ("static", "managed_contact_analytics"):
        return False
    if profile.get("governance", {}).get("maintainer_mode") != "solo":
        return False
    factors, errors = normalize_factors(profile.get("factors", {}))
    allowed = dict(FACTOR_DEFAULTS, internet_exposure="public")
    if mode == "managed_contact_analytics":
        allowed["user_data"] = factors["user_data"]
    features = profile.get("features", {})
    permitted = {"browser_app", "ci_cd", "published_artifacts", "platform_deploy"}
    if mode == "managed_contact_analytics":
        permitted.add("api")
    return (not errors and factors == allowed and factors["user_data"] in ("none", "basic")
            and all(isinstance(v, bool) and (not v or k in permitted) for k, v in features.items()))


def exception_days(profile, level, entry, control):
    owner = profile.get("project", {}).get("owner")
    if (level in ("S1", "S2") and informational_site(profile) and control
            and control["verify"] == "evidence" and control["status"] == "not_tested"
            and entry.get("applies_to") in INFORMATIONAL_RESIDUALS
            and entry.get("kind") == "accepted_risk" and owner
            and entry.get("owner") == entry.get("approved_by") == owner
            and all(isinstance(entry.get(k), str) and entry[k].strip()
                    for k in ("authorization_record", "tracking", "compensating_controls"))):
        return 365
    return EXCEPTION_MAX_DAYS[level]


def classify(raw_factors: dict) -> tuple[str, list[str], list[str]]:
    """Deterministic risk classification. Returns (level, reasons, errors)."""
    f, errors = normalize_factors(raw_factors)
    exposed = f["internet_exposure"] in ("private", "public")
    public = f["internet_exposure"] == "public"
    s3, s2 = [], []

    if f["user_data"] == "sensitive" and (exposed or f["data_volume"] == "large"):
        s3.append("sensitive personal data reachable by other people")
    if f["payments"] == "direct":
        s3.append("direct financial operations / money movement / card data")
    if f["privileged_integrations"] and public:
        s3.append("internet-exposed system holding privileged credentials")
    if f["multi_tenant"] and f["user_data"] != "none" and (f["data_volume"] == "large" or f["privileged_integrations"]):
        s3.append("multi-tenant customer data at scale or with privileged integrations")
    if f["ai_agent"] == "tools" and f["untrusted_input_to_agent"] and (
        f["privileged_integrations"] or f["user_data"] != "none" or f["payments"] != "none"
    ):
        s3.append("tool-using AI agent exposed to untrusted input with access to data, money or privileged systems")
    if f["availability"] == "critical":
        s3.append("availability is critical")
    if f["compromise_impact"] == "severe":
        s3.append("owner rates compromise impact as severe")

    if f["authentication"] and exposed:
        s2.append("authenticated users on a reachable system")
    if f["user_data"] != "none":
        s2.append(f"stores {f['user_data']} personal/customer data")
    if f["multi_tenant"]:
        s2.append("multi-tenant")
    if f["payments"] == "hosted":
        s2.append("payments via hosted provider / webhooks")
    if f["commercial"]:
        s2.append("commercial operation")
    if f["ai_agent"] == "tools":
        s2.append("AI agent with tool access")
    if f["ai_agent"] == "llm" and public:
        s2.append("public LLM feature (cost abuse, prompt injection)")
    if f["privileged_integrations"]:
        s2.append("holds privileged credentials")
    if f["availability"] == "business":
        s2.append("business availability requirement")
    if f["compromise_impact"] == "moderate":
        s2.append("owner rates compromise impact as moderate")
    if f["data_volume"] == "large":
        s2.append("large data volume")

    if s3:
        return "S3", s3, errors
    if s2:
        return "S2", s2, errors
    if public:
        return "S1", ["publicly reachable on the internet"], errors
    return "S0", ["not internet-exposed, no sensitive data, no privileged access"], errors


def derived_features(factors: dict, features: dict) -> set[str]:
    f, _ = normalize_factors(factors)
    out = {k for k, v in (features or {}).items() if v is True}
    if f["authentication"]:
        out.add("auth")
    if f["multi_tenant"]:
        out.add("multi_tenant")
    if f["user_data"] != "none":
        out.add("user_data")
    if f["payments"] != "none":
        out.add("payments")
    if f["ai_agent"] != "none":
        out.add("ai_llm")
    if f["ai_agent"] == "tools":
        out.add("ai_agent_tools")
    return out


def applicable(control: dict, level: str, features: set[str]) -> str | None:
    """Return 'mandatory', 'recommended' or None."""
    if control["when"] and not (set(control["when"]) & features):
        return None
    if lvl(level) >= lvl(control["level"]):
        return "mandatory"
    if lvl(level) >= lvl(control["recommend"]):
        return "recommended"
    return None


def load_profile(repo: Path) -> tuple[dict | None, str | None]:
    p = repo / ".security" / "profile.toml"
    if not p.exists():
        return None, "missing .security/profile.toml"
    try:
        return tomllib.loads(p.read_text(encoding="utf-8")), None
    except tomllib.TOMLDecodeError as e:
        return None, f"invalid TOML in .security/profile.toml: {e}"


def parse_date(v) -> date | None:
    if isinstance(v, date):
        return v
    try:
        return date.fromisoformat(str(v))
    except (TypeError, ValueError):
        return None


# --------------------------------------------------------------------------- deploy-path analysis
import re as _re


def _jobs(text: str) -> dict[str, str]:
    """Split a GitHub Actions workflow into {job_id: job_block_text} (indentation based, no YAML dep)."""
    lines = text.splitlines()
    out, in_jobs, indent, cur = {}, False, None, None
    for line in lines:
        if line.lstrip().startswith("#"):
            continue
        line = _re.sub(r"\s+#[^'\"]*$", "", line)  # drop trailing comments (not inside quotes)
        if _re.match(r"^jobs:\s*$", line):
            in_jobs = True
            continue
        if in_jobs and line.strip() and not line.startswith((" ", "\t")) and not line.lstrip().startswith("#"):
            in_jobs = False  # next top-level key
        if not in_jobs or not line.strip() or line.lstrip().startswith("#"):
            if cur and in_jobs:
                out[cur] += line + "\n"
            continue
        ind = len(line) - len(line.lstrip())
        m = _re.match(r"^\s*([A-Za-z0-9_-]+):\s*$", line)
        if indent is None and m:
            indent = ind
        if m and ind == indent:
            cur = m.group(1)
            out[cur] = ""
        elif cur:
            out[cur] += line + "\n"
    return out


def _needs(block: str, base_indent: int | None = None) -> list[str]:
    m = _re.search(r"^\s*needs:\s*\[([^\]]*)\]", block, _re.M)
    if m:
        return [x.strip().strip("'\"") for x in m.group(1).split(",") if x.strip()]
    m = _re.search(r"^\s*needs:\s*([A-Za-z0-9_-]+)\s*$", block, _re.M)
    if m:
        return [m.group(1)]
    m = _re.search(r"^(\s*)needs:\s*\n((?:\1\s+-\s*\S+\s*\n)+)", block, _re.M)
    if m:
        return [x.strip()[1:].strip().strip("'\"") for x in m.group(2).splitlines() if x.strip()]
    return []


def analyze_deploy_path(repo: Path) -> dict:
    wf_dir = repo / ".github" / "workflows"
    files = sorted(list(wf_dir.glob("*.yml")) + list(wf_dir.glob("*.yaml"))) if wf_dir.exists() else []
    gate_workflows, deploy_jobs = [], []
    texts = {f: f.read_text(errors="replace") for f in files}
    for f, t in texts.items():
        if "security_gate.py" in t:
            name = _re.search(r"^name:\s*['\"]?([^'\"\n]+)", t, _re.M)
            on_push = bool(_re.search(r"^on:.*push|^\s+push:", t, _re.M)) or "\n  push" in t
            gate_workflows.append({"file": f.name, "name": name.group(1).strip() if name else f.stem,
                                   "on_push": on_push, "on_pr": "pull_request" in t,
                                   "workflow_call": "workflow_call" in t})
    gate_names = {g["name"] for g in gate_workflows} | {g["file"] for g in gate_workflows}
    for f, t in texts.items():
        jobs = _jobs(t)
        gate_jobs = {j for j, b in jobs.items()
                     if "security_gate.py" in b or _re.search(r"uses:\s*\./\.github/workflows/security-gate\.ya?ml", b)}
        wr = _re.search(r"workflow_run:\s*\n\s+workflows:\s*\[?([^\]\n]+)", t)
        wr_gated = bool(wr and any(n.strip(" '\"") in gate_names for n in wr.group(1).split(","))
                        and "conclusion == 'success'" in t.replace('"', "'"))
        for j, b in jobs.items():
            if j in gate_jobs:
                continue
            marker = next((m for m in DEPLOY_MARKERS if m in b), None)
            if not marker:
                continue
            # transitive needs
            seen, stack, gated = set(), list(_needs(b)), False
            while stack:
                n = stack.pop()
                if n in seen:
                    continue
                seen.add(n)
                if n in gate_jobs:
                    gated = True
                    break
                if n in jobs:
                    stack += _needs(jobs[n])
            reason = "needs security-gate" if gated else ("workflow_run on successful gate" if wr_gated else "not gated")
            deploy_jobs.append({"file": f.name, "job": j, "marker": marker.strip(), "gated": gated or wr_gated, "reason": reason})
    platform = sorted({v + f" ({k})" for k, v in PLATFORM_FILES.items() if (repo / k).exists()})
    return {"workflows": [f.name for f in files], "gate_workflows": gate_workflows,
            "deploy_jobs": deploy_jobs, "platform_indicators": platform}


GATE_FILES = ["scripts/pslib.py", "scripts/security_gate.py", "scripts/classify.py", "scripts/catalog_tool.py", "data/controls.toml"]


def gate_fingerprint(root: Path) -> str:
    """Content hash of the gate files (skill dir or a vendored .security/gate dir). Line-ending insensitive."""
    import hashlib
    h = hashlib.sha256()
    for rel in GATE_FILES:
        p = Path(root) / rel
        h.update(rel.encode() + b"\0" + (p.read_bytes().replace(b"\r\n", b"\n") if p.exists() else b"<missing>") + b"\0")
    return h.hexdigest()[:12]
