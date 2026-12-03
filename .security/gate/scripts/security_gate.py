#!/usr/bin/env python3
"""Production release gate: evidence-based, risk-proportionate security decision.

Outcomes (precedence high -> low):
  BLOCKED                         exit 1  failed mandatory control, unresolved blocking finding,
                                          or classification downgrade
  INCOMPLETE_VERIFICATION         exit 2  a mandatory control could not be verified
  PASS_WITH_DOCUMENTED_ACCEPTED_RISK exit 0  only owner-approved, unexpired exceptions remain
  PASS                            exit 0
  (--tools-only) NOT_A_RELEASE_DECISION exit 1 if blocking findings else 0
Exit 3 = usage/configuration error.

Usage:
  security_gate.py <repo> [--json out.json] [--md out.md] [--tools-only] [--offline]
                          [--skip semgrep,osv] [--today YYYY-MM-DD]
The gate only reads the repository; tool caches/reports go to a temp dir.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import tomllib
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pslib  # noqa: E402

SEV_ORDER = ["info", "low", "medium", "high", "critical"]
# Finding severities that block a release, per level.
BLOCK_AT = {"S0": "critical", "S1": "critical", "S2": "high", "S3": "medium"}
SKIP_DIRS = {".git", "node_modules", ".venv", "venv", "__pycache__", "dist", "build", ".next", "vendor", "target", ".tox"}
TOOL_TIMEOUT = 600


def sev_ge(a: str, b: str) -> bool:
    return SEV_ORDER.index(a) >= SEV_ORDER.index(b)


def fp(*parts) -> str:
    return hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()[:12]


def run(cmd: list[str], cwd: Path | None = None, timeout: int = TOOL_TIMEOUT) -> tuple[int, str, str]:
    env = {k: v for k, v in os.environ.items() if k in ("PATH", "HOME", "LANG", "TMPDIR", "XDG_CACHE_HOME", "SEMGREP_SEND_METRICS")}
    env["SEMGREP_SEND_METRICS"] = "off"
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, env=env)
        return p.returncode, p.stdout, p.stderr
    except FileNotFoundError:
        return 127, "", f"{cmd[0]} not found"
    except subprocess.TimeoutExpired:
        return 124, "", f"{cmd[0]} timed out after {timeout}s"


def tool_version(cmd: list[str]) -> str | None:
    if not shutil.which(cmd[0]):
        return None
    rc, out, err = run(cmd, timeout=60)
    txt = (out or err).strip().splitlines()
    return txt[0] if txt else None


class Gate:
    def __init__(self, repo: Path, args):
        self.repo = repo
        self.args = args
        self.today = pslib.parse_date(args.today) if args.today else date.today()
        self.tmp = Path(tempfile.mkdtemp(prefix="prodsec-gate-"))
        self.findings: list[dict] = []
        self.checks: dict[str, dict] = {}   # auto check name -> {status, detail}
        self.tools: dict[str, str | None] = {}
        self.notes: list[str] = []

    # ------------------------------------------------------------------ helpers
    def walk(self):
        for root, dirs, files in os.walk(self.repo):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
            for f in files:
                yield Path(root) / f

    def add_finding(self, tool, rule, path, line, severity, message, classification="suspected", check=None):
        rel = str(Path(path).resolve().relative_to(self.repo)) if path and Path(path).is_absolute() else (path or "")
        self.findings.append({
            "fingerprint": fp(tool, rule, rel, line),
            "tool": tool, "rule": rule, "path": rel, "line": line,
            "severity": severity, "message": message[:300],
            "classification": classification, "check": check,
        })

    def skipped(self, name: str) -> bool:
        return name in self.args.skip

    # ------------------------------------------------------------------ auto checks
    def check_profile(self, ctx):
        if ctx["profile_error"]:
            return "failed", ctx["profile_error"]
        if ctx["downgrade"]:
            return "failed", f"declared level {ctx['declared']} is lower than computed {ctx['computed']}"
        return "verified", f"profile present; computed {ctx['computed']}, effective {ctx['level']}"

    def check_threat_model(self, ctx):
        p = self.repo / "docs" / "security" / "threat-model.md"
        if not p.exists():
            return "failed", "docs/security/threat-model.md missing"
        txt = p.read_text(encoding="utf-8", errors="replace")
        lines = [l for l in txt.splitlines() if l.strip()]
        if re.search(r"TODO|TBD|<fill|\{\{|YYYY-MM-DD|<project>|<name>|Level: S\?", txt) or len(lines) < 15:
            return "failed", "threat model is a stub (placeholders or <15 lines)"
        return "verified", f"threat model present ({len(lines)} non-empty lines); content quality is a review item"

    def _gitleaks(self, mode: str):
        if self.skipped("gitleaks"):
            return "not_tested", "skipped by --skip"
        if not shutil.which("gitleaks"):
            return "not_tested", "gitleaks not installed"
        rep = self.tmp / f"gitleaks-{mode}.json"
        cmd = ["gitleaks", mode, str(self.repo), "--no-banner", "--redact", "--exit-code", "0",
               "--report-format", "json", "--report-path", str(rep)]
        if mode == "dir":
            cmd += ["--max-target-megabytes", "5"]
        rc, out, err = run(cmd)
        if rc != 0 or not rep.exists():
            return "not_tested", f"gitleaks {mode} error rc={rc}: {err.strip()[-200:]}"
        data = json.loads(rep.read_text() or "[]")
        for r in data:
            if any(part in SKIP_DIRS for part in Path(r.get("File", "")).parts):
                continue
            self.add_finding("gitleaks", r.get("RuleID"), r.get("File"), r.get("StartLine"), "high",
                             f"possible secret ({r.get('RuleID')}) commit={r.get('Commit', '')[:10] or 'worktree'}",
                             check=f"gitleaks-{mode}")
        n = sum(1 for f in self.findings if f["check"] == f"gitleaks-{mode}")
        return ("failed" if n else "verified"), f"{n} potential secret(s)"

    def check_gitleaks_dir(self, ctx):
        return self._gitleaks("dir")

    def check_gitleaks_git(self, ctx):
        if not (self.repo / ".git").exists():
            return "not_applicable", "not a git repository (no history)"
        return self._gitleaks("git")

    def manifests(self):
        pairs = {
            "package.json": ["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lockb", "bun.lock", "npm-shrinkwrap.json"],
            "pyproject.toml": ["uv.lock", "poetry.lock", "pdm.lock", "Pipfile.lock", "requirements.txt"],
            "Pipfile": ["Pipfile.lock"],
            "go.mod": ["go.sum"],
            "Cargo.toml": ["Cargo.lock"],
            "Gemfile": ["Gemfile.lock"],
            "composer.json": ["composer.lock"],
        }
        for p in self.walk():
            if p.name in pairs:
                yield p, pairs[p.name]
            elif p.name == "requirements.txt" or (p.name.startswith("requirements") and p.suffix == ".txt"):
                yield p, None

    def check_lockfile(self, ctx):
        missing, seen = [], 0
        for m, locks in self.manifests():
            seen += 1
            if locks is None:  # requirements*.txt must pin exact versions
                bad = [l.strip() for l in m.read_text(errors="replace").splitlines()
                       if l.strip() and not l.strip().startswith(("#", "-")) and "==" not in l]
                if bad:
                    missing.append(f"{m.relative_to(self.repo)} has unpinned: {', '.join(bad[:3])}")
            elif m.name == "go.mod" and "require" not in m.read_text(errors="replace"):
                continue
            elif m.name == "package.json" and not json.loads(m.read_text() or "{}").get("dependencies") \
                    and not json.loads(m.read_text() or "{}").get("devDependencies"):
                continue
            elif not any((m.parent / l).exists() for l in locks):
                missing.append(f"{m.relative_to(self.repo)} has no lockfile")
        for msg in missing:
            self.add_finding("lockfile", "missing-lockfile", msg.split(" ")[0], 0, "medium", msg, "verified", "lockfile")
        if seen == 0:
            return "not_applicable", "no dependency manifests"
        return ("failed" if missing else "verified"), (f"{len(missing)} issue(s)" if missing else f"{seen} manifest(s) locked")

    def check_osv(self, ctx):
        if self.skipped("osv") or self.args.offline:
            return "not_tested", "skipped (--skip/--offline)"
        if not shutil.which("osv-scanner"):
            return "not_tested", "osv-scanner not installed"
        if not any(True for _ in self.manifests()):
            return "not_applicable", "no dependency manifests"
        rc, out, err = run(["osv-scanner", "scan", "source", "-r", "--format", "json", str(self.repo)])
        if rc == 128:
            return "not_tested", "osv-scanner found no scannable lockfile/manifest (add a lockfile)"
        if rc not in (0, 1) or not out.strip().startswith("{"):
            return "not_tested", f"osv-scanner error rc={rc}: {err.strip()[-200:]}"
        data = json.loads(out)
        thr = BLOCK_AT[ctx["level"]]
        blocking = 0
        for res in data.get("results", []):
            src = res.get("source", {}).get("path", "")
            for pkg in res.get("packages", []):
                name = f"{pkg['package'].get('ecosystem')}:{pkg['package'].get('name')}@{pkg['package'].get('version')}"
                groups = {tuple(g.get("ids", [])): g for g in pkg.get("groups", [])}
                for v in pkg.get("vulnerabilities", []):
                    vid = v.get("id", "")
                    score = None
                    for ids, g in groups.items():
                        if vid in ids and g.get("max_severity"):
                            try:
                                score = float(g["max_severity"])
                            except ValueError:
                                pass
                    if vid.startswith("MAL-"):
                        sev = "critical"
                    elif score is None:
                        sev = {"CRITICAL": "critical", "HIGH": "high", "MODERATE": "medium", "MEDIUM": "medium",
                               "LOW": "low"}.get(str(v.get("database_specific", {}).get("severity", "")).upper(), "medium")
                    else:
                        sev = "critical" if score >= 9 else "high" if score >= 7 else "medium" if score >= 4 else "low"
                    self.add_finding("osv-scanner", vid, src, 0, sev, f"{name}: {v.get('summary', '')}", "verified", "osv")
                    if sev_ge(sev, thr if ctx["level"] != "S0" else "critical"):
                        blocking += 1
        n = sum(1 for f in self.findings if f["check"] == "osv")
        return "verified", f"{n} known vulnerable dependency match(es); {blocking} at/above {thr}"

    def check_semgrep(self, ctx):
        if self.skipped("semgrep") or self.args.offline:
            return "not_tested", "skipped (--skip/--offline)"
        if not shutil.which("semgrep"):
            return "not_tested", "semgrep not installed"
        configs = ctx["gate_cfg"].get("semgrep_configs", ["p/default"])
        cmd = ["semgrep", "scan", "--metrics=off", "--json", "--quiet", "--timeout", "30",
               "--max-target-bytes", "1000000", "--disable-version-check"]
        for c in configs:
            cmd += ["--config", c]
        cmd.append(str(self.repo))
        rc, out, err = run(cmd, cwd=self.tmp)
        if not out.strip().startswith("{"):
            return "not_tested", f"semgrep error rc={rc}: {err.strip()[-300:]}"
        data = json.loads(out)
        if rc not in (0, 1) and not data.get("results"):
            return "not_tested", f"semgrep rc={rc}: {[e.get('message','')[:120] for e in data.get('errors', [])][:2]}"
        for r in data.get("results", []):
            s = r.get("extra", {}).get("severity", "INFO")
            sev = {"ERROR": "high", "WARNING": "medium", "INFO": "low"}.get(s, "low")
            self.add_finding("semgrep", r.get("check_id", "").split(".")[-1], r.get("path"),
                             r.get("start", {}).get("line"), sev, r.get("extra", {}).get("message", ""),
                             "suspected", "semgrep")
        n = sum(1 for f in self.findings if f["check"] == "semgrep")
        return "verified", f"{n} finding(s) from {', '.join(configs)}"

    def check_workflows(self, ctx):
        wf = self.repo / ".github" / "workflows"
        files = sorted(list(wf.glob("*.yml")) + list(wf.glob("*.yaml"))) if wf.exists() else []
        if not files:
            return "not_tested", "ci_cd declared but no .github/workflows found (other CI systems need evidence)"
        issues = 0
        uses_re = re.compile(r"^\s*-?\s*uses:\s*['\"]?([^'\"\s#]+)")
        inj_re = re.compile(r"\$\{\{\s*github\.event\.(issue|pull_request|comment|review|review_comment|head_commit|commits|discussion|pages)[^}]*(title|body|message|name|label|ref|email)[^}]*\}\}")
        for f in files:
            txt = f.read_text(errors="replace")
            lines = txt.splitlines()
            in_run = False
            for i, line in enumerate(lines, 1):
                m = uses_re.match(line)
                if m:
                    ref = m.group(1)
                    if not ref.startswith(("./", "docker://")) and "@" in ref:
                        sha = ref.rsplit("@", 1)[1]
                        if not re.fullmatch(r"[0-9a-f]{40}", sha):
                            self.add_finding("workflows", "unpinned-action", str(f), i, "medium",
                                             f"{ref} is not pinned to a full commit SHA", "verified", "workflows")
                            issues += 1
                if re.match(r"^\s*-?\s*run:", line):
                    in_run = True
                elif re.match(r"^\s*-?\s*(uses|name|with|env|if|id):", line):
                    in_run = False
                if in_run and inj_re.search(line):
                    self.add_finding("workflows", "script-injection", str(f), i, "high",
                                     "attacker-controlled github.event field interpolated into run:", "verified", "workflows")
                    issues += 1
            if "pull_request_target" in txt and re.search(r"ref:\s*\$\{\{\s*github\.event\.pull_request\.head", txt):
                self.add_finding("workflows", "pwn-request", str(f), 0, "critical",
                                 "pull_request_target checks out untrusted PR head code", "verified", "workflows")
                issues += 1
            if not re.search(r"^permissions:", txt, re.M):
                self.add_finding("workflows", "default-token-permissions", str(f), 0, "medium",
                                 "no top-level permissions: block (GITHUB_TOKEN may be over-privileged)", "verified", "workflows")
                issues += 1
        return ("failed" if issues else "verified"), f"{len(files)} workflow(s), {issues} issue(s)"

    def check_dep_automation(self, ctx):
        cands = [".github/dependabot.yml", ".github/dependabot.yaml", "renovate.json", "renovate.json5",
                 ".renovaterc", ".renovaterc.json", ".github/renovate.json"]
        hit = [c for c in cands if (self.repo / c).exists()]
        return ("verified", f"found {hit[0]}") if hit else ("failed", "no Dependabot/Renovate config")

    def check_deploy_path(self, ctx):
        a = pslib.analyze_deploy_path(self.repo)
        ungated = [d for d in a["deploy_jobs"] if not d["gated"]]
        for d in ungated:
            self.add_finding("deploy-path", "ungated-deploy-job", f".github/workflows/{d['file']}", 0, "high",
                             f"job '{d['job']}' deploys ({d['marker']}) without needing the security gate", "verified", "deploy-path")
        if ungated:
            return "failed", f"{len(ungated)} deploy job(s) not gated"
        if not a["gate_workflows"]:
            return "failed", "no CI workflow runs security_gate.py (install with scripts/install_project_gate.sh)"
        if a["deploy_jobs"]:
            return "verified", f"{len(a['deploy_jobs'])} deploy job(s) gated; platform indicators: {', '.join(a['platform_indicators']) or 'none'}"
        if a["platform_indicators"]:
            return "not_tested", f"deploys via {', '.join(a['platform_indicators'])}: gate it on the platform side and record CI-04 evidence"
        return "not_tested", "no deploy path found in the repo; record how production is deployed"

    def check_trivy_config(self, ctx):
        if "trivy-config" in self.checks:
            return self.checks["trivy-config"]["status"], self.checks["trivy-config"]["detail"]
        if self.skipped("trivy"):
            return "not_tested", "skipped by --skip"
        if not shutil.which("trivy"):
            return "not_tested", "trivy not installed locally; run the CI template (trivy-action >= 0.35.0 pinned by SHA)"
        rc, out, err = run(["trivy", "config", "--quiet", "--format", "json", "--exit-code", "0", str(self.repo)])
        if rc != 0 or not out.strip().startswith("{"):
            return "not_tested", f"trivy error rc={rc}: {err.strip()[-200:]}"
        n = 0
        for res in json.loads(out).get("Results", []) or []:
            for m in res.get("Misconfigurations", []) or []:
                sev = m.get("Severity", "LOW").lower()
                sev = sev if sev in SEV_ORDER else "low"
                self.add_finding("trivy", m.get("ID"), res.get("Target"), (m.get("CauseMetadata") or {}).get("StartLine", 0),
                                 sev, m.get("Title", ""), "verified", "trivy-config")
                n += 1
        return "verified", f"{n} misconfiguration(s)"

    # ------------------------------------------------------------------ evaluation
    def evaluate(self) -> dict:
        prof, perr = pslib.load_profile(self.repo)
        prof = prof or {}
        factors = prof.get("factors", {})
        computed, reasons, ferr = pslib.classify(factors)
        if ferr:
            raise SystemExit(f"config error: {'; '.join(ferr)}")
        declared = prof.get("classification", {}).get("declared_level")
        if perr:
            # No profile: we cannot know exposure. Assume S2 floor so nothing is silently under-tested.
            computed, reasons = "S2", ["no profile: assumed S2 until classified (fail-safe default)"]
        downgrade = bool(declared in pslib.LEVELS and pslib.lvl(declared) < pslib.lvl(computed))
        level = declared if declared in pslib.LEVELS and pslib.lvl(declared) > pslib.lvl(computed) else computed
        feats = pslib.derived_features(factors, prof.get("features", {}))
        ctx = {"profile_error": perr, "computed": computed, "declared": declared, "level": level,
               "downgrade": downgrade, "gate_cfg": prof.get("gate", {})}

        governance = prof.get("governance", {})
        solo = governance.get("maintainer_mode") == "solo" and level == "S2"
        controls = []
        for c in pslib.load_catalog():
            if solo and "solo_title" in c:
                c = dict(c, title=c["solo_title"])
            kind = pslib.applicable(c, level, feats)
            if kind:
                controls.append(dict(c, applicability=kind))

        evidence = prof.get("evidence", {})
        for c in controls:
            v = c["verify"]
            if self.args.tools_only and not v.startswith("auto:"):
                c["status"], c["detail"] = "not_evaluated", "tools-only run"
                continue
            if v.startswith("auto:"):
                name = v.split(":", 1)[1]
                if name not in self.checks:
                    fn = getattr(self, "check_" + name.replace("-", "_"))
                    st, det = fn(ctx)
                    self.checks[name] = {"status": st, "detail": det}
                c["status"], c["detail"] = self.checks[name]["status"], self.checks[name]["detail"]
                # an auto check that ran but surfaced blocking findings fails the control
                if c["status"] == "verified" and name in ("osv", "semgrep", "trivy-config"):
                    thr = BLOCK_AT[level]
                    if name == "semgrep" and level in ("S1", "S2"):
                        thr = "high"
                    if any(f["check"] == name and sev_ge(f["severity"], thr) for f in self.findings):
                        c["status"] = "failed"
            else:
                record = evidence.get(c["id"])
                if not solo and "solo_title" in c and record and record.get("review_mode") == "solo":
                    c["status"], c["detail"] = "not_tested", "solo review evidence cannot satisfy human-review requirements"
                elif solo and "solo_title" in c and (
                    not prof.get("project", {}).get("owner") or
                    not record or record.get("review_mode") != "solo"
                ):
                    c["status"], c["detail"] = "not_tested", "named owner and fresh solo-mode enforcement evidence required"
                else:
                    c["status"], c["detail"] = self.evidence_status(c, record)

        # ---- exceptions
        exc_applied, exc_rejected = self.apply_exceptions(controls, level, prof)

        # ---- finding disposition
        thr = BLOCK_AT[level]
        for f in self.findings:
            if f.get("disposition"):
                continue
            check_controls = [c for c in controls if c["verify"] == f"auto:{f['check']}"]
            mandatory = any(c["applicability"] == "mandatory" for c in check_controls)
            if f["check"] in ("gitleaks-dir", "gitleaks-git", "workflows", "lockfile", "deploy-path"):
                blocking = mandatory
            elif f["check"] == "semgrep" and level in ("S1", "S2"):
                blocking = mandatory and sev_ge(f["severity"], "high")
            else:
                blocking = mandatory and sev_ge(f["severity"], thr)
            f["disposition"] = "blocking" if blocking else ("defense_in_depth" if f["severity"] in ("info", "low") else "triage")

        # a control whose blocking findings were ALL excepted becomes accepted
        for c in controls:
            if c["status"] == "failed" and c["verify"].startswith("auto:") and c["verify"] != "auto:profile":
                name = c["verify"].split(":", 1)[1]
                related = [f for f in self.findings if f["check"] == name]
                if related and not any(f["disposition"] == "blocking" for f in related):
                    if any(f["disposition"] in ("accepted", "false_positive") for f in related):
                        c["status"] = "accepted" if any(f["disposition"] == "accepted" for f in related) else "verified"
                        c["detail"] += " (findings resolved by approved exceptions)"
                    else:
                        c["status"] = "verified"

        mand = [c for c in controls if c["applicability"] == "mandatory"]
        failed = [c for c in mand if c["status"] == "failed"]
        untested = [c for c in mand if c["status"] == "not_tested"]
        accepted = [c for c in mand if c["status"] == "accepted"] + [f for f in self.findings if f["disposition"] == "accepted"]
        blocking = [f for f in self.findings if f["disposition"] == "blocking"]

        canary = (self.repo / ".security" / "ENFORCEMENT-CANARY").exists()
        if self.args.tools_only:
            outcome = "NOT_A_RELEASE_DECISION"
        elif canary or downgrade or failed or blocking:
            outcome = "BLOCKED"
        elif untested:
            outcome = "INCOMPLETE_VERIFICATION"
        elif accepted:
            outcome = "PASS_WITH_DOCUMENTED_ACCEPTED_RISK"
        else:
            outcome = "PASS"

        rc, head, _ = run(["git", "-C", str(self.repo), "rev-parse", "HEAD"], timeout=30)
        rc2, dirty, _ = run(["git", "-C", str(self.repo), "status", "--porcelain"], timeout=30)
        return {
            "schema": "production-security/gate-report/1",
            "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "evaluated_for_date": self.today.isoformat(),
            "repo": str(self.repo),
            "commit": head.strip() if rc == 0 else None,
            "dirty_worktree": bool(dirty.strip()) if rc2 == 0 else None,
            "catalog_version": tomllib.loads(pslib.CATALOG.read_text())["catalog_version"],
            "classification": {"computed": computed, "declared": declared, "effective": level,
                               "reasons": reasons, "features": sorted(feats), "downgrade_attempt": downgrade},
            "outcome": outcome,
            "blocking_reasons": (["enforcement canary present (.security/ENFORCEMENT-CANARY): deliberate failure to prove the gate blocks"] if canary else [])
                                + (["classification downgrade attempt"] if downgrade else [])
                                + [f"{c['id']} failed: {c['detail']}" for c in failed]
                                + [f"{f['tool']}:{f['rule']} {f['path']}:{f['line']} [{f['fingerprint']}]" for f in blocking],
            "unverified_mandatory": [f"{c['id']}: {c['detail']}" for c in untested],
            "controls": [{k: c[k] for k in ("id", "domain", "title", "applicability", "verify", "status", "detail", "asvs")}
                         for c in controls],
            "findings": self.findings,
            "exceptions_applied": exc_applied,
            "exceptions_rejected": exc_rejected,
            "tools": self.tools,
            "notes": self.notes + [
                "Agent-level/CI policy decision, not a certification or ASVS compliance claim.",
                "Tool findings are 'suspected' until validated; OSV/lockfile/workflow matches are deterministic facts "
                "about versions/config, not proof of exploitability.",
                "Only the controls listed were evaluated; absence of findings is not absence of vulnerabilities.",
            ],
        }

    def evidence_status(self, c, ev):
        if not ev:
            return "not_tested", "no evidence recorded in .security/profile.toml"
        st = ev.get("status")
        if st == "not_applicable":
            return ("not_applicable", ev.get("reason", "")) if ev.get("reason") else ("not_tested", "not_applicable needs a reason")
        if st == "failed":
            return "failed", ev.get("evidence", "owner recorded failure")
        if st != "verified":
            return "not_tested", f"evidence status {st!r}"
        if not ev.get("evidence") or not ev.get("verified_by"):
            return "not_tested", "verified evidence needs 'evidence' and 'verified_by'"
        d = pslib.parse_date(ev.get("verified_at"))
        if not d:
            return "not_tested", "verified evidence needs verified_at (YYYY-MM-DD)"
        if d > self.today:
            return "not_tested", "verified_at is in the future"
        age = (self.today - d).days
        if age > c["max_age"]:
            return "not_tested", f"evidence stale ({age}d > {c['max_age']}d)"
        return "verified", f"{ev['evidence']} (by {ev['verified_by']}, {d})"

    def apply_exceptions(self, controls, level, profile):
        p = self.repo / ".security" / "exceptions.toml"
        applied, rejected = [], []
        if not p.exists():
            return applied, rejected
        try:
            data = tomllib.loads(p.read_text(encoding="utf-8"))
        except tomllib.TOMLDecodeError as e:
            rejected.append({"id": "-", "reason": f"invalid TOML: {e}"})
            return applied, rejected
        by_id = {c["id"]: c for c in controls}
        by_fp = {f["fingerprint"]: f for f in self.findings}
        for e in data.get("exception", []):
            eid = e.get("id", "?")
            req = ["id", "applies_to", "kind", "reason", "owner", "approved_by", "approved_at", "expires"]
            miss = [k for k in req if not e.get(k)]
            if miss:
                rejected.append({"id": eid, "reason": f"missing fields: {miss}"}); continue
            if e["kind"] not in ("accepted_risk", "false_positive"):
                rejected.append({"id": eid, "reason": "kind must be accepted_risk or false_positive"}); continue
            exp, appr = pslib.parse_date(e["expires"]), pslib.parse_date(e["approved_at"])
            if not exp or not appr:
                rejected.append({"id": eid, "reason": "bad dates"}); continue
            if exp < self.today:
                rejected.append({"id": eid, "reason": f"expired {exp}"}); continue
            limit = pslib.exception_days(profile, level, e, by_id.get(e["applies_to"]))
            if appr > self.today or exp < appr or (exp - appr).days > limit:
                rejected.append({"id": eid, "reason": f"invalid approval period (maximum {limit}d for {level})"}); continue
            if e["kind"] == "accepted_risk" and level in ("S2", "S3") and not e.get("compensating_controls"):
                rejected.append({"id": eid, "reason": "S2/S3 accepted risk needs compensating_controls"}); continue
            tgt = e["applies_to"]
            if tgt in ("GOV-01",) or tgt.startswith("classification"):
                rejected.append({"id": eid, "reason": "classification cannot be excepted"}); continue
            if tgt in by_fp:
                f = by_fp[tgt]
                if f["severity"] == "critical" and e["kind"] == "accepted_risk":
                    rejected.append({"id": eid, "reason": "critical findings cannot be risk-accepted; fix or prove false positive"}); continue
                f["disposition"] = "accepted" if e["kind"] == "accepted_risk" else "false_positive"
                if e["kind"] == "false_positive":
                    f["classification"] = "false_positive"
                f["exception"] = eid
                applied.append({"id": eid, "target": tgt, "kind": e["kind"], "expires": str(exp), "approved_by": e["approved_by"]})
            elif tgt in by_id:
                c = by_id[tgt]
                if c["verify"].startswith("auto:") and c["status"] == "failed":
                    rejected.append({"id": eid, "reason": "tool-verified control failed: except individual finding fingerprints instead"}); continue
                if c["status"] in ("failed", "not_tested"):
                    if e["kind"] == "false_positive":
                        rejected.append({"id": eid, "reason": "false_positive applies to findings, not controls"}); continue
                    c["detail"] += f" | accepted via {eid} until {exp}"
                    c["status"] = "accepted"
                    applied.append({"id": eid, "target": tgt, "kind": e["kind"], "expires": str(exp), "approved_by": e["approved_by"]})
            else:
                rejected.append({"id": eid, "reason": f"target {tgt} not found in this run"})
        return applied, rejected


def render_md(r: dict) -> str:
    c = r["classification"]
    L = [f"# Security release gate: {r['outcome']}", "",
         f"- Repo: `{r['repo']}`  commit: `{r['commit']}`  dirty: {r['dirty_worktree']}",
         f"- Level: **{c['effective']}** (computed {c['computed']}, declared {c['declared']}) — {'; '.join(c['reasons'])}",
         f"- Features: {', '.join(c['features']) or '-'}",
         f"- Generated: {r['generated_at']}  catalog {r['catalog_version']}", ""]
    if r["blocking_reasons"]:
        L += ["## Blocking", *[f"- {x}" for x in r["blocking_reasons"]], ""]
    if r["unverified_mandatory"]:
        L += ["## Mandatory controls not verified", *[f"- {x}" for x in r["unverified_mandatory"]], ""]
    L += ["## Controls", "| ID | Req | Status | Detail |", "|---|---|---|---|"]
    for x in r["controls"]:
        L.append(f"| {x['id']} | {x['applicability'][:4]} | {x['status']} | {x['title'][:60]} — {x['detail'][:90]} |")
    if r["findings"]:
        L += ["", "## Findings", "| FP | Tool | Rule | Location | Sev | Class | Disposition |", "|---|---|---|---|---|---|---|"]
        for f in sorted(r["findings"], key=lambda f: -SEV_ORDER.index(f["severity"]))[:200]:
            L.append(f"| {f['fingerprint']} | {f['tool']} | {f['rule']} | {f['path']}:{f['line']} | {f['severity']} | {f['classification']} | {f['disposition']} |")
    if r["exceptions_applied"] or r["exceptions_rejected"]:
        L += ["", "## Exceptions", *[f"- applied {e['id']} -> {e['target']} ({e['kind']}, expires {e['expires']}, approved by {e['approved_by']})" for e in r["exceptions_applied"]],
              *[f"- REJECTED {e['id']}: {e['reason']}" for e in r["exceptions_rejected"]]]
    L += ["", "## Tools", *[f"- {k}: {v or 'not installed'}" for k, v in r["tools"].items()],
          "", "## Limits", *[f"- {n}" for n in r["notes"]]]
    return "\n".join(L) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("repo")
    ap.add_argument("--json")
    ap.add_argument("--md")
    ap.add_argument("--tools-only", action="store_true", help="run scanners only; not a release decision")
    ap.add_argument("--offline", action="store_true", help="skip network-dependent tools (osv, semgrep registry)")
    ap.add_argument("--skip", default="", help="comma list: gitleaks,osv,semgrep,trivy")
    ap.add_argument("--today", help="evaluation date override (testing)")
    a = ap.parse_args()
    a.skip = {s.strip() for s in a.skip.split(",") if s.strip()}
    repo = Path(a.repo).resolve()
    if not repo.is_dir():
        print(f"error: {repo} is not a directory", file=sys.stderr)
        return 3
    g = Gate(repo, a)
    g.tools = {"gitleaks": tool_version(["gitleaks", "version"]), "osv-scanner": tool_version(["osv-scanner", "--version"]),
               "semgrep": tool_version(["semgrep", "--version"]), "trivy": tool_version(["trivy", "--version"])}
    try:
        r = g.evaluate()
    except SystemExit as e:
        print(str(e), file=sys.stderr)
        return 3
    finally:
        shutil.rmtree(g.tmp, ignore_errors=True)
    md = render_md(r)
    if a.json:
        Path(a.json).write_text(json.dumps(r, indent=2, default=str))
    if a.md:
        Path(a.md).write_text(md)
    print(md if not a.json else f"outcome={r['outcome']} level={r['classification']['effective']} "
          f"blocking={len(r['blocking_reasons'])} unverified={len(r['unverified_mandatory'])} -> {a.json}")
    if r["outcome"] == "NOT_A_RELEASE_DECISION":
        return 1 if any(f["disposition"] == "blocking" for f in r["findings"]) else 0
    return {"PASS": 0, "PASS_WITH_DOCUMENTED_ACCEPTED_RISK": 0, "BLOCKED": 1, "INCOMPLETE_VERIFICATION": 2}[r["outcome"]]


if __name__ == "__main__":
    sys.exit(main())
