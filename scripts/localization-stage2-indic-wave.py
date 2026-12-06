"""Private, exact-source continuation of Stage 2 draft generation.
Public input = previously public English source and bounded source-index grants.
Never write a native approval, runtime admission, private selection or plaintext artifact.
The historical Stage12 pilot and its limits remain unchanged.
"""
import argparse
import base64
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import zlib

ROOT = Path(__file__).resolve().parents[1]
POLICY = ROOT / ".github/localization/stage2-indic-wave-20261206.json"
POLICY_SHA = "671141d92f2feb8261642c8165b658516e2fb06fb1a7314cc11c797acc5c42d4"
BASE = "92b867acbaa396302053fd294b824cc6baf1d38e"
BASE_TREE = "53a3c77fc73abcd3b945ab9a071535fb87c5f92d"
LOCALES = ["bn", "mr", "te", "ta", "gu", "kn", "ml", "pa"]
CORPUS = "0720ac71d4d5d696ddd1ab88adcdc597d00d02723dcc7fc39e4144b32bf9c8ab"
REGISTRY = "5f68b891a0aba14778010a5b22cc59deeff4dc78c036e1b308e3cb1234e660a9"
WORKER_PIN = "c93f9eef4cfe5dba6ebc0d02adca848800f4dc146bcd39bd62cd54517e320ff4"
CERT = ROOT / ".github/localization/stage12-20261205.crt.pem"
CERT_PIN = "65ec3cebcbe5b485840d7264df4cf9cd48c855323b335a12c45f4cc5aada6bed"
MODEL = "cstr/madlad400-3b-ct2-int8"
REVISION = "724392861bbe8d3d43fc0407ca1e4975f80a3e57"
MAX_UNITS = 1600
RUNTIME = {"ctranslate2": "4.6.0", "tokenizers": "0.21.2", "huggingface-hub": "0.34.4"}
ALLOWED_ADDITIONS = {".github/localization/stage2-indic-wave-20261206.json",
                     "scripts/localization-stage2-indic-wave.py",
                     ".github/workflows/stage2-indic-draft-wave.yml"}

def encode(x):
    return json.dumps(x, ensure_ascii=False, separators=(",", ":")).encode()

def digest(x):
    return hashlib.sha256(x).hexdigest()

def pin(p):
    return digest(p.read_bytes())

def read(p):
    return json.loads(p.read_bytes())

def write(p, value):
    p.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    p.write_bytes(encode(value) + b"\n")

def need(test, reason):
    if not test:
        raise ValueError(reason)

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()

def prepare(corpus_path, registry_path, prepared):
    need(git("rev-parse", BASE + "^{tree}") == BASE_TREE, "BASE_TREE_CHANGED")
    changed = git("diff", "--name-status", BASE, "HEAD").splitlines()
    need(set(changed) == {"A\t" + name for name in ALLOWED_ADDITIONS}, "UNEXPECTED_SOURCE_CHANGES")
    need(pin(POLICY) == POLICY_SHA, "GRANT_DIGEST_CHANGED")
    need(pin(CERT) == CERT_PIN, "RECIPIENT_CHANGED")
    need(pin(ROOT / "scripts/localization-offline-mt.py") == WORKER_PIN, "VALIDATOR_CHANGED")
    manifest = read(POLICY)
    need(manifest["schemaVersion"] == 1 and manifest["sourceCommit"] == BASE
         and manifest["sourceTree"] == BASE_TREE and manifest["sourceCorpusSha256"] == CORPUS
         and manifest["sourceUnitCount"] == 7507 and manifest["registryCount"] == 140
         and manifest["registrySha256"] == REGISTRY and manifest["locales"] == LOCALES
         and manifest["maxUnitsPerLocale"] == MAX_UNITS
         and manifest["model"] == {"repository": MODEL, "revision": REVISION, "license": "Apache-2.0"}
         and manifest["recipient"] == {"path": ".github/localization/stage12-20261205.crt.pem", "sha256": CERT_PIN}
         and manifest["nativeReviewPassed"] == 0 and manifest["releaseAuthorized"] is False,
         "POLICY_CHANGED")
    need(set(manifest["grants"]) == set(LOCALES), "LOCALE_NOT_AUTHORIZED")
    corpus, registry = read(corpus_path), read(registry_path)
    units = corpus["units"]
    need(corpus["schemaVersion"] == 1 and len(units) == 7507
         and corpus["corpusSha256"] == CORPUS and digest(encode(units)) == CORPUS,
         "CORPUS_CHANGED")
    for name, sha in corpus["sourceHashes"].items():
        path = (ROOT / name).resolve()
        need(path.is_relative_to(ROOT) and pin(path) == sha, "SOURCE_PIN_CHANGED")
    need(len(registry) == 140 and digest(encode(registry)) == REGISTRY, "REGISTRY_CHANGED")
    codes = [row["code"] for row in registry]
    need(codes == corpus["targetLocales"] and len(set(codes)) == 140, "REGISTRY_SCOPE_CHANGED")
    need(all(digest(u["source"].encode()) == u["sourceSha256"] for u in units)
         and len({u["id"] for u in units}) == len(units), "UNIT_IDENTITY_CHANGED")
    api = runpy.run_path(str(ROOT / "scripts/localization-offline-mt.py"))
    allowed = {}
    for locale in LOCALES:
        g = manifest["grants"][locale]
        mask = zlib.decompress(base64.b64decode(g["maskZlibB64"], validate=True))
        need(len(mask) == (len(units) + 7) // 8 and digest(mask) == g["maskSha256"], "GRANT_MASK_CHANGED")
        indexes = [i for i in range(len(mask) * 8) if mask[i // 8] & (1 << (i % 8))]
        need(len(indexes) == g["count"] == MAX_UNITS and max(indexes) < len(units), "GRANT_COUNT_CHANGED")
        grants = [units[i] for i in indexes]
        need(digest(encode([[u["id"], u["sourceSha256"]] for u in grants])) == g["grantsSha256"], "GRANT_IDENTITY_CHANGED")
        need(len({u["source"] for u in grants}) == len(grants)
             and all(not u["id"].startswith(("zodiac.", "glossary."))
                     and u["source"] not in api["CANONICAL"] for u in grants), "AMBIGUOUS_GRANT")
        allowed[locale] = {u["id"]: u for u in grants}

    prepared.mkdir(mode=0o700, parents=True, exist_ok=False)
    write(prepared / "corpus.json", {k: corpus[k] for k in ("schemaVersion", "corpusSha256", "targetLocales", "units")})
    write(prepared / "registry.json", registry)
    for code in codes:
        write(prepared / "recovered" / (code + ".json"),
              {"schemaVersion": 1, "locale": code, "corpusSha256": CORPUS,
               "releaseAuthorized": False, "eligibleMissingIds": sorted(allowed.get(code, {}))})
    return api, units, allowed

def run(args):
    os.umask(0o077)
    prepared = args.work / "prepared"
    api, units, allowed = prepare(args.corpus, args.registry, prepared)
    for name, version in RUNTIME.items():
        need(importlib.metadata.version(name) == version, "UNPINNED_RUNTIME")
    out = args.work / "workers"
    command = [sys.executable, str(ROOT / "scripts/localization-offline-mt.py"),
               "--registry", str(prepared / "registry.json"), "--corpus", str(prepared / "corpus.json"),
               "--seed-dir", str(prepared / "recovered"), "--out", str(out),
               "--locales", ",".join(LOCALES), "--max-locales", str(len(LOCALES)),
               "--max-units", str(MAX_UNITS), "--seconds", "3600",
               "--per-locale-seconds", "430", "--threads", "4"]
    env = {k: v for k, v in os.environ.items()
           if not any(x in k.upper() for x in ("TOKEN", "SECRET", "PASSWORD", "API_KEY"))}
    env.update({"HF_HUB_DISABLE_XET": "1", "HF_HUB_DISABLE_TELEMETRY": "1",
                "HF_HUB_DOWNLOAD_TIMEOUT": "120", "HF_HUB_ETAG_TIMEOUT": "30",
                "OMP_NUM_THREADS": "4", "TOKENIZERS_PARALLELISM": "false"})
    with (args.work / "private-worker.log").open("xb") as log:
        try:
            result = subprocess.run(command, cwd=ROOT, env=env, stdout=log,
                                    stderr=subprocess.STDOUT, timeout=4200, check=False)
            code = result.returncode
        except subprocess.TimeoutExpired:
            code = 124
    args.out.mkdir(parents=True, exist_ok=False, mode=0o700)
    receipt = {"schemaVersion": 1, "wave": read(POLICY)["wave"], "sourceCommit": BASE,
               "sourceTree": BASE_TREE, "sourceCorpusSha256": CORPUS,
               "policySha256": POLICY_SHA, "requested": sum(map(len, allowed.values())),
               "model": MODEL, "revision": REVISION, "workerExitCode": code,
               "nativeReviewPassed": 0, "runtimeAdmissions": 0, "releaseAuthorized": False,
               "paidProviderCalls": 0, "targetTextLogged": False}
    if not out.is_dir():
        receipt.update(status="NO_DRAFT_CHECKPOINT", generated=0, rejected=0)
        write(args.out / "sanitized-receipt.json", receipt)
        print(json.dumps(receipt))
        return 1
    need(set(p.name for p in out.iterdir()) <= {x + ".json" for x in LOCALES} | {"receipt.json"},
         "UNEXPECTED_WORKER_FILES")
    expected_source = digest(encode(sorted(units, key=api["priority"])))
    counts = []
    for locale in LOCALES:
        file = out / (locale + ".json")
        if not file.is_file():
            counts.append({"locale": locale, "generated": 0, "rejected": 0, "unattempted": len(allowed[locale])})
            continue
        pack = read(file)
        grant = allowed[locale]
        need(pack["locale"] == locale and pack["model"] == MODEL and pack["revision"] == REVISION
             and pack["sourceSha256"] == expected_source and pack["releaseAuthorized"] is False
             and pack["complete"] is False, "WORKER_IDENTITY_CHANGED")
        entries, rejected = pack["entries"], pack["rejected"]
        need(set(entries) <= set(grant) and len(entries) <= len(grant), "UNAUTHORIZED_OUTPUT")
        for uid, row in entries.items():
            need(row["sourceSha256"] == grant[uid]["sourceSha256"]
                 and row["reviewStatus"] == "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"
                 and api["valid"](grant[uid], row["text"], locale) is None, "INVALID_DRAFT")
        rejected_ids = [r["id"] for r in rejected]
        need(len(set(rejected_ids)) == len(rejected_ids) and not set(rejected_ids).intersection(entries)
             and set(rejected_ids) <= set(grant)
             and all(r["sourceSha256"] == grant[r["id"]]["sourceSha256"] for r in rejected),
             "INVALID_REJECTION_LEDGER")
        counts.append({"locale": locale, "generated": len(entries), "rejected": len(rejected),
                       "unattempted": len(grant) - len(entries) - len(rejected)})
    generated = sum(x["generated"] for x in counts)
    rejected = sum(x["rejected"] for x in counts)
    receipt.update(counts=counts, generated=generated, rejected=rejected,
                   unattempted=receipt["requested"]-generated-rejected)
    if generated == 0:
        receipt["status"] = "NO_DRAFT_CHECKPOINT"
        write(args.out / "sanitized-receipt.json", receipt)
        print(json.dumps(receipt))
        return 1
    crypto = runpy.run_path(str(ROOT / "scripts/localization-private-shards.py"))
    crypto["seal"](prepared, out, args.out, CERT)
    receipt.update(status="DRAFT_CHECKPOINT" if code == 0 else "PARTIAL_DRAFT_CHECKPOINT",
                   encryptedEnvelopeSha256=pin(args.out / "drafts.cms"))
    write(args.out / "sanitized-receipt.json", receipt)
    need({p.name for p in args.out.iterdir()} == {"drafts.cms", "sanitized-receipt.json"}, "UNEXPECTED_PUBLIC_OUTPUT")
    print(json.dumps(receipt))
    return 0 if code == 0 else 1

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for arg in ("corpus", "registry", "work", "out"):
        parser.add_argument("--" + arg, required=True, type=Path)
    try:
        sys.exit(run(parser.parse_args()))
    except Exception as exc:
        print("STAGE2_DRAFT_WAVE_FAILED:" + type(exc).__name__)
        sys.exit(1)
