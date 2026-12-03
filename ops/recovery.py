"""Workstation recovery for the public main branch. No access to contact providers."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tempfile
import time
from datetime import datetime, timezone, timedelta

STATE = Path.home() / ".local/state/arkloom-recovery"
CERT = STATE / "recipient.pem"
KEY = STATE / "recipient-key.pem"
ARCHIVES = STATE / "archives"
REPO = "https://github.com/yinon1995/arkloom-web.git"
PS = "/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe"
FIXTURE = b'{"synthetic":true,"subject":"ArkLoom recovery rehearsal","reply":"fixture@example.invalid"}\n'


def run(*args, **opts):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, **opts).stdout


def key_password(create=False):
    # The encrypted key's password crosses a private pipe only at setup/restore.
    init = """
    if (Test-Path $file) { throw 'Existing DPAPI envelope; refusing to overwrite' }
    $key = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($key)
    [IO.Directory]::CreateDirectory($dir) | Out-Null
    [IO.File]::WriteAllBytes($file,[Security.Cryptography.ProtectedData]::Protect($key,$null,'CurrentUser'))
    """ if create else ""
    command = """
    $ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.Security
    $dir = Join-Path $env:LOCALAPPDATA 'ArkLoom-Recovery'
    $file = Join-Path $dir 'archive-key.dpapi'
    """ + init + """
    $plain = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file),$null,'CurrentUser')
    [Convert]::ToBase64String($plain)
    """
    password = run(PS, "-NoProfile", "-NonInteractive", "-Command", command).strip()
    if len(base64.b64decode(password, validate=True)) != 32:
        raise ValueError("Invalid recovery envelope")
    return password + b"\n"


def setup():
    if CERT.exists() or KEY.exists():
        raise SystemExit("Recovery already initialized; existing keys preserved")
    password = key_password(create=True)
    run("openssl", "req", "-x509", "-newkey", "rsa:3072", "-days", "3650",
        "-subj", "/CN=ArkLoom Recovery", "-keyout", KEY, "-out", CERT,
        "-passout", "stdin", input=password, stderr=subprocess.DEVNULL)


def backup():
    now = datetime.now(timezone.utc)
    name = now.strftime("%Y%m%dT%H%M%S%fZ.cms")
    with tempfile.TemporaryDirectory(dir=STATE) as directory:
        temp = Path(directory)
        repo = temp / "source.git"
        run("git", "-c", "credential.helper=", "clone", "-q", "--bare", "--single-branch",
            "--branch", "main", REPO, repo, env={**os.environ, "GIT_TERMINAL_PROMPT": "0"})
        sha = run("git", "-C", repo, "rev-parse", "refs/heads/main").decode().strip()
        run("git", "-C", repo, "bundle", "create", temp / "website.bundle", "refs/heads/main")
        (temp / "synthetic.json").write_bytes(FIXTURE)
        manifest = {"commit": sha, "captured": now.isoformat(), "files": {}}
        for file in ("website.bundle", "synthetic.json"):
            manifest["files"][file] = hashlib.sha256((temp / file).read_bytes()).hexdigest()
        (temp / "manifest.json").write_text(json.dumps(manifest))
        with tarfile.open(temp / "snapshot.tar", "w") as tar:
            for file in ("manifest.json", *manifest["files"]):
                tar.add(temp / file, arcname=file)
        run("openssl", "cms", "-encrypt", "-binary", "-aes-256-gcm", "-in", temp / "snapshot.tar",
            "-outform", "DER", "-out", temp / name, "-recip", CERT)
        (temp / name).rename(ARCHIVES / name)
    for old in ARCHIVES.glob("*.cms"):
        if re.fullmatch(r"\d{8}T\d{12}Z\.cms", old.name) and old.stat().st_mtime < (now-timedelta(days=31)).timestamp():
            old.unlink()
    print("Encrypted snapshot:", name, sha)


def restore_test():
    start = time.monotonic()
    latest = max(ARCHIVES.glob("*.cms"))
    with tempfile.TemporaryDirectory(dir=STATE) as directory:
        temp = Path(directory)
        run("openssl", "cms", "-decrypt", "-binary", "-inform", "DER", "-in", latest,
            "-inkey", KEY, "-recip", CERT, "-passin", "stdin", "-out", temp / "snapshot.tar",
            input=key_password())
        with tarfile.open(temp / "snapshot.tar") as tar:
            if set(tar.getnames()) != {"manifest.json", "website.bundle", "synthetic.json"}:
                raise ValueError("Unexpected archive inventory")
            manifest = json.load(tar.extractfile("manifest.json"))
            for file in ("website.bundle", "synthetic.json"):
                content = tar.extractfile(file).read()
                if hashlib.sha256(content).hexdigest() != manifest["files"][file]:
                    raise ValueError("Checksum mismatch")
                (temp / file).write_bytes(content)
        run("git", "clone", "-q", "--branch", "main", temp / "website.bundle", temp / "restored")
        run("git", "-C", temp / "restored", "fsck", "--full")
        restored = run("git", "-C", temp / "restored", "rev-parse", "HEAD").decode().strip()
        if restored != manifest["commit"] or (temp / "synthetic.json").read_bytes() != FIXTURE:
            raise ValueError("Restore mismatch")
        now = datetime.now(timezone.utc)
        record = {"snapshot": latest.name, "verified": now.isoformat(), "commit": restored,
                  "restore_seconds": round(time.monotonic()-start, 2),
                  "snapshot_age_seconds": round((now-datetime.fromisoformat(manifest["captured"])).total_seconds(), 2)}
        (STATE / "restore-test.json").write_text(json.dumps(record))
        print(json.dumps(record))


if __name__ == "__main__":
    os.umask(0o077)
    ARCHIVES.mkdir(parents=True, exist_ok=True)
    {"setup": setup, "backup": backup, "restore-test": restore_test}[sys.argv[1]]()
