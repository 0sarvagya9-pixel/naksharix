"""One frozen, public-source CPU draft pilot; target text leaves only in AES-GCM.

This adapter does not change the historical workers, selected memory, locale
release gates, or private-wave importer. The source-bound grant is the complete
generation authority. A draft is never a native approval or a runtime admission.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
POLICY = ".github/localization/stage12-20261205-pilot.json"
LOCALES = ["es", "fr"]
PREFIX = "seo.numerology.monthly."
LIMITS = {"maxLocales": 2, "maxUnitsPerLocale": 8, "maxTotalEntries": 16,
          "secondsAfterModelLoad": 240, "perLocaleSeconds": 120, "threads": 2,
          "workerWallSeconds": 840, "workflowTimeoutMinutes": 20}
MODEL = {"repository": "cstr/madlad400-3b-ct2-int8",
         "revision": "724392861bbe8d3d43fc0407ca1e4975f80a3e57",
         "license": "Apache-2.0",
         "checksums": {"model.bin": "890ed3b7e4654dcf1b9e7f2ce6ce641447462e782881e81aac443568eb1ca702",
                       "tokenizer.json": "a2799ccc696b752ba00c34f58726bfe253a04921ceb6cfc620400f560474790b"}}
RUNTIME = {"ctranslate2": "4.6.0", "tokenizers": "0.21.2", "huggingface-hub": "0.34.4"}
CONTRACT_FILES = {"scripts/localization-stage12-pilot.py", "scripts/localization-offline-mt.py",
                  "scripts/localization_text_quality.py", "scripts/localization-private-shards.py",
                  "scripts/build-localization-corpus.mjs", "lib/global-languages.mjs"}
POLICY_KEYS = {"schemaVersion", "wave", "purpose", "sourceCorpusSha256", "sourceUnitCount",
               "sourceHashes", "registrySha256", "registryCount", "locales", "grants",
               "selectionFingerprintSha256", "recipient", "model", "runtime", "limits",
               "implementationPins", "nativeReviewPassed", "releaseAuthorized"}


def read(path):
    return json.loads(Path(path).read_bytes())


def encoded(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def digest(value):
    return hashlib.sha256(value).hexdigest()


def pin(path):
    return digest(Path(path).read_bytes())


def require(condition, code):
    if not condition:
        raise ValueError(code)


def write(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with path.open("xb") as stream:
        stream.write(encoded(value) + b"\n")


def safe_path(name):
    value = Path(name)
    require(not value.is_absolute() and ".." not in value.parts and str(value) == name, "INVALID_PIN_PATH")
    path = (ROOT / value).resolve()
    require(path.is_relative_to(ROOT), "PIN_OUTSIDE_SOURCE")
    return path


def policy(path=None):
    manifest = read(path or ROOT / POLICY)
    require(set(manifest) == POLICY_KEYS, "UNEXPECTED_POLICY_FIELDS")
    require(manifest["schemaVersion"] == 1 and manifest["wave"] == "stage12-numerology-es-fr-20261205",
            "WRONG_WAVE")
    require(manifest["purpose"] == "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED", "WRONG_PURPOSE")
    require(manifest["nativeReviewPassed"] == 0 and manifest["releaseAuthorized"] is False, "RELEASE_NOT_AUTHORIZED")
    require(manifest["locales"] == LOCALES and manifest["limits"] == LIMITS, "PILOT_LIMIT_CHANGED")
    require(manifest["model"] == MODEL and manifest["runtime"] == RUNTIME, "MODEL_CONTRACT_CHANGED")
    require(manifest["sourceUnitCount"] == 4825 and manifest["registryCount"] == 140, "SCOPE_CHANGED")
    require(re.fullmatch(r"[0-9a-f]{64}", manifest["selectionFingerprintSha256"]) is not None,
            "MISSING_SELECTION_ATTESTATION")
    require(set(manifest["implementationPins"]) == CONTRACT_FILES, "IMPLEMENTATION_PIN_SET_CHANGED")
    for name, expected in manifest["implementationPins"].items():
        require(pin(safe_path(name)) == expected, "IMPLEMENTATION_PIN_CHANGED")
    require(set(manifest["recipient"]) == {"path", "sha256"}, "INVALID_RECIPIENT")
    require(manifest["recipient"]["path"] == ".github/localization/stage12-20261205.crt.pem", "WRONG_RECIPIENT")
    require(pin(safe_path(manifest["recipient"]["path"])) == manifest["recipient"]["sha256"], "RECIPIENT_PIN_CHANGED")
    require(set(manifest["grants"]) == set(LOCALES), "UNREQUESTED_LOCALE")
    require(manifest["grants"]["es"] == manifest["grants"]["fr"] and len(manifest["grants"]["es"]) == 8,
            "GRANT_SET_CHANGED")
    require(all(key.startswith(PREFIX) and re.fullmatch(r"[0-9a-f]{64}", value)
                for key, value in manifest["grants"]["es"].items()), "NON_PILOT_GRANT")
    return manifest


def source_check(manifest, corpus, registry):
    require(corpus.get("schemaVersion") == 1 and corpus.get("sourceHashes") == manifest["sourceHashes"],
            "SOURCE_PIN_SET_CHANGED")
    for name, expected in manifest["sourceHashes"].items():
        require(pin(safe_path(name)) == expected, "SOURCE_PIN_CHANGED")
    units = corpus["units"]
    require(len(units) == manifest["sourceUnitCount"] and digest(encoded(units)) == manifest["sourceCorpusSha256"]
            and corpus.get("corpusSha256") == manifest["sourceCorpusSha256"], "CORPUS_CHANGED")
    require(all(set(unit) == {"id", "source", "sourceSha256", "sourceRef"}
                and isinstance(unit["source"], str) and digest(unit["source"].encode()) == unit["sourceSha256"]
                for unit in units), "INVALID_SOURCE_UNIT")
    by_id = {unit["id"]: unit for unit in units}
    require(len(by_id) == len(units), "DUPLICATE_SOURCE_UNIT")
    require(digest(encoded(registry)) == manifest["registrySha256"] and len(registry) == manifest["registryCount"],
            "REGISTRY_CHANGED")
    codes = [row["code"] for row in registry]
    require(len(set(codes)) == len(codes) and codes == corpus["targetLocales"], "TARGET_SCOPE_CHANGED")
    require(not {"tcy", "kfa", "grt", "trp"}.intersection(codes), "DEFERRED_LOCALE_REQUESTED")
    actual = {unit["id"]: unit["sourceSha256"] for unit in units if unit["id"].startswith(PREFIX)}
    require(actual == manifest["grants"]["es"], "GRANTED_SOURCE_CHANGED")
    return by_id


def prepare(corpus_path, registry_path, out, policy_path=None):
    manifest = policy(policy_path)
    corpus, registry = read(corpus_path), read(registry_path)
    source_check(manifest, corpus, registry)
    require(not out.exists(), "PREPARED_OUTPUT_ALREADY_EXISTS")
    out.mkdir(parents=True, mode=0o700)
    write(out / "corpus.json", {key: corpus[key] for key in ("schemaVersion", "corpusSha256", "targetLocales", "units")})
    write(out / "registry.json", registry)
    for code in corpus["targetLocales"]:
        write(out / "recovered" / (code + ".json"), {"schemaVersion": 1, "locale": code,
              "corpusSha256": manifest["sourceCorpusSha256"], "releaseAuthorized": False,
              "eligibleMissingIds": sorted(manifest["grants"].get(code, {}))})
    write(out / "prepared.json", {"schemaVersion": 1, "wave": manifest["wave"],
          "policySha256": pin(policy_path or ROOT / POLICY), "sourceCorpusSha256": manifest["sourceCorpusSha256"],
          "sourceHashes": manifest["sourceHashes"], "releaseAuthorized": False, "nativeReviewPassed": 0})


def prepared_check(prepared, policy_path=None):
    manifest = policy(policy_path)
    receipt = read(prepared / "prepared.json")
    expected = {"schemaVersion": 1, "wave": manifest["wave"], "policySha256": pin(policy_path or ROOT / POLICY),
                "sourceCorpusSha256": manifest["sourceCorpusSha256"], "sourceHashes": manifest["sourceHashes"],
                "releaseAuthorized": False, "nativeReviewPassed": 0}
    require(receipt == expected, "PREPARED_IDENTITY_CHANGED")
    corpus = read(prepared / "corpus.json")
    require(set(corpus) == {"schemaVersion", "corpusSha256", "targetLocales", "units"}, "PRIVATE_FIELDS_IN_PUBLIC_INPUT")
    by_id = source_check(manifest, {**corpus, "sourceHashes": receipt["sourceHashes"]}, read(prepared / "registry.json"))
    grant_dir = prepared / "recovered"
    require({p.name for p in grant_dir.iterdir()} == {code + ".json" for code in corpus["targetLocales"]},
            "GRANT_FILES_CHANGED")
    for code in corpus["targetLocales"]:
        require(read(grant_dir / (code + ".json")) == {"schemaVersion": 1, "locale": code,
                "corpusSha256": manifest["sourceCorpusSha256"], "releaseAuthorized": False,
                "eligibleMissingIds": sorted(manifest["grants"].get(code, {}))}, "PREPARED_GRANT_CHANGED")
    return manifest, corpus, by_id


def worker_api():
    return runpy.run_path(str(ROOT / "scripts/localization-offline-mt.py"))


def verify_workers(prepared, workers, policy_path=None):
    manifest, corpus, units = prepared_check(prepared, policy_path)
    require(workers.is_dir(), "NO_WORKER_CHECKPOINT")
    names = {p.name for p in workers.iterdir()}
    require("receipt.json" in names and names <= {"receipt.json", "es.json", "fr.json"}, "UNEXPECTED_WORKER_FILES")
    api = worker_api()
    source_digest = digest(encoded(sorted(corpus["units"], key=api["priority"])))
    summary = read(workers / "receipt.json")
    require(set(summary) <= {"schemaVersion", "model", "revision", "license", "sourceSha256", "requested", "results",
                            "providerCalls", "nativeReviewPassed", "releaseAuthorized", "status", "generated"},
            "UNEXPECTED_WORKER_RECEIPT_FIELDS")
    require(summary.get("schemaVersion") == 1 and summary.get("model") == MODEL["repository"]
            and summary.get("revision") == MODEL["revision"] and summary.get("license") == MODEL["license"]
            and summary.get("sourceSha256") == source_digest and summary.get("requested") == LOCALES,
            "WORKER_IDENTITY_CHANGED")
    require(summary.get("providerCalls") == 0 and summary.get("nativeReviewPassed") == 0
            and summary.get("releaseAuthorized") is False, "WORKER_ADMISSION_REFUSED")
    require(summary.get("status") in {"STARTED", "MODEL_LOADED", "BOUNDED_RUN_FINISHED"}, "UNEXPECTED_WORKER_STATUS")
    result_rows = summary.get("results")
    require(isinstance(result_rows, list) and len(result_rows) <= 2, "INVALID_RESULT_COUNT")
    result_codes = [row.get("locale") for row in result_rows]
    require(result_codes == LOCALES[:len(result_codes)], "RESULT_LOCALES_CHANGED")
    counts = []
    for code in LOCALES:
        path = workers / (code + ".json")
        if not path.is_file():
            continue
        pack = read(path)
        require(set(pack) == {"schemaVersion", "locale", "sourceSha256", "model", "revision", "entries", "rejected",
                              "complete", "releaseAuthorized"}, "UNEXPECTED_PACK_FIELDS")
        require(pack["schemaVersion"] == 1 and pack["locale"] == code and pack["sourceSha256"] == source_digest
                and pack["model"] == MODEL["repository"] and pack["revision"] == MODEL["revision"], "PACK_IDENTITY_CHANGED")
        require(pack["complete"] is False and pack["releaseAuthorized"] is False, "PACK_ADMISSION_REFUSED")
        entries, rejected = pack["entries"], pack["rejected"]
        require(isinstance(entries, dict) and isinstance(rejected, list), "INVALID_PACK")
        allowed = manifest["grants"][code]
        require(set(entries) <= set(allowed) and len(entries) <= 8, "UNGRANTED_ENTRY")
        for uid, row in entries.items():
            require(set(row) == {"sourceSha256", "text", "reviewStatus"}, "UNEXPECTED_ENTRY_FIELDS")
            require(row["sourceSha256"] == allowed[uid] and row["reviewStatus"] == "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED",
                    "UNREVIEWED_OR_STALE_ENTRY")
            require(isinstance(row["text"], str) and api["valid"](units[uid], row["text"], code) is None, "DRAFT_QUALITY_REFUSED")
        rejected_ids = []
        for row in rejected:
            require(set(row) == {"id", "sourceSha256", "reason"} and row["id"] in allowed
                    and row["sourceSha256"] == allowed[row["id"]]
                    and re.fullmatch(r"[A-Z][A-Z0-9_]{1,100}", row["reason"]) is not None, "INVALID_REJECTION")
            rejected_ids.append(row["id"])
        require(len(set(rejected_ids)) == len(rejected_ids) and not set(rejected_ids).intersection(entries)
                and len(entries) + len(rejected_ids) <= 8, "ATTEMPT_LIMIT_EXCEEDED")
        rows = [row for row in result_rows if row["locale"] == code]
        if rows:
            row = rows[0]
            require(row.get("status") == "DRAFT_ONLY" and row.get("generated") == len(entries)
                    and row.get("rejected") == len(rejected) and row.get("reused") == 0,
                    "RESULT_COUNTS_CHANGED")
        counts.append({"locale": code, "generated": len(entries), "rejected": len(rejected),
                       "unresolvedGranted": 8 - len(entries)})
    require(counts and sum(row["generated"] for row in counts) <= 16, "NO_VALID_CHECKPOINT")
    if summary["status"] == "BOUNDED_RUN_FINISHED":
        require(summary.get("generated") == sum(row["generated"] for row in counts), "TOTAL_COUNT_CHANGED")
    return manifest, counts, summary["status"]


def run_worker(prepared, work, policy_path=None):
    manifest, _, _ = prepared_check(prepared, policy_path)
    require(not work.exists(), "WORKER_OUTPUT_ALREADY_EXISTS")
    for name, version in RUNTIME.items():
        require(importlib.metadata.version(name) == version, "RUNTIME_VERSION_CHANGED")
    work.mkdir(parents=True, mode=0o700)
    command = [sys.executable, str(ROOT / "scripts/localization-offline-mt.py"),
               "--registry", str(prepared / "registry.json"), "--corpus", str(prepared / "corpus.json"),
               "--seed-dir", str(prepared / "recovered"), "--out", str(work / "workers"),
               "--locales", ",".join(LOCALES), "--max-locales", "2", "--max-units", "8",
               "--seconds", str(LIMITS["secondsAfterModelLoad"]), "--per-locale-seconds", str(LIMITS["perLocaleSeconds"]),
               "--threads", str(LIMITS["threads"])]
    environment = os.environ.copy()
    # Anonymous model downloads need no provider keys or credential inheritance.
    for name in list(environment):
        if any(part in name.upper() for part in ("TOKEN", "SECRET", "PASSWORD", "API_KEY")):
            environment.pop(name)
    environment.update({"HF_HUB_DISABLE_XET": "1", "HF_HUB_DISABLE_TELEMETRY": "1", "HF_HUB_DOWNLOAD_TIMEOUT": "120",
                        "HF_HUB_ETAG_TIMEOUT": "30", "OMP_NUM_THREADS": "2", "TOKENIZERS_PARALLELISM": "false"})
    timed_out = False
    # Never stream model/library exceptions or target text to hosted job logs.
    with (work / "private-worker.log").open("xb") as log:
        try:
            result = subprocess.run(command, cwd=ROOT, env=environment, stdout=log, stderr=subprocess.STDOUT,
                                    timeout=LIMITS["workerWallSeconds"], check=False)
            returncode = result.returncode
        except subprocess.TimeoutExpired:
            returncode, timed_out = 124, True
    write(work / "run-status.json", {"schemaVersion": 1, "wave": manifest["wave"],
          "returncode": returncode, "wallTimeout": timed_out, "nativeReviewPassed": 0, "releaseAuthorized": False})
    prepared_check(prepared, policy_path)
    print(json.dumps({"workerExitCode": returncode, "wallTimeout": timed_out, "targetTextLogged": False}))
    return returncode


def seal(prepared, work, out, policy_path=None):
    manifest, counts, status = verify_workers(prepared, work / "workers", policy_path)
    require(not out.exists(), "SEALED_OUTPUT_ALREADY_EXISTS")
    run = read(work / "run-status.json")
    require(set(run) == {"schemaVersion", "wave", "returncode", "wallTimeout", "nativeReviewPassed", "releaseAuthorized"}
            and run["schemaVersion"] == 1 and run["wave"] == manifest["wave"]
            and isinstance(run["returncode"], int) and isinstance(run["wallTimeout"], bool)
            and run["nativeReviewPassed"] == 0 and run["releaseAuthorized"] is False, "INVALID_RUN_STATUS")
    crypto = runpy.run_path(str(ROOT / "scripts/localization-private-shards.py"))
    crypto["seal"](prepared, work / "workers", out, safe_path(manifest["recipient"]["path"]))
    receipt = {"schemaVersion": 1, "wave": manifest["wave"],
               "status": "BOUNDED_DRAFT_CHECKPOINT" if status == "BOUNDED_RUN_FINISHED" and run["returncode"] == 0
                         else "PARTIAL_DRAFT_CHECKPOINT",
               "sourceCorpusSha256": manifest["sourceCorpusSha256"], "policySha256": pin(policy_path or ROOT / POLICY),
               "recipientCertificateSha256": manifest["recipient"]["sha256"],
               "encryptedEnvelopeSha256": pin(out / "drafts.cms"), "encryptedEnvelopeBytes": (out / "drafts.cms").stat().st_size,
               "sourceCommit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
               "model": MODEL["repository"], "revision": MODEL["revision"], "runtime": RUNTIME,
               "counts": counts, "generated": sum(row["generated"] for row in counts), "requested": 16,
               "workerExitCode": run["returncode"], "wallTimeout": run["wallTimeout"],
               "paidProviderCalls": 0, "nativeReviewPassed": 0, "releaseAuthorized": False,
               "targetTextLogged": False, "runtimeAdmissions": 0}
    write(out / "sanitized-receipt.json", receipt)
    require({p.name for p in out.iterdir()} == {"drafts.cms", "sanitized-receipt.json"}, "UNEXPECTED_UPLOAD_FILES")
    print(json.dumps({"status": receipt["status"], "counts": counts, "generated": receipt["generated"],
                      "nativeReviewPassed": 0, "releaseAuthorized": False, "encryptedOnly": True}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--policy", type=Path)
    sub = parser.add_subparsers(dest="action", required=True)
    prep = sub.add_parser("prepare")
    for key in ("corpus", "registry", "out"):
        prep.add_argument("--" + key, required=True, type=Path)
    for action in ("run", "seal"):
        child = sub.add_parser(action)
        child.add_argument("--prepared", required=True, type=Path)
        child.add_argument("--work", required=True, type=Path)
        if action == "seal":
            child.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    try:
        if args.action == "prepare":
            prepare(args.corpus, args.registry, args.out, args.policy)
            print(json.dumps({"status": "EXACT_SOURCE_GRANTS_READY", "locales": LOCALES, "maxDrafts": 16,
                              "nativeReviewPassed": 0, "releaseAuthorized": False}))
        elif args.action == "run":
            return run_worker(args.prepared, args.work, args.policy)
        else:
            seal(args.prepared, args.work, args.out, args.policy)
    except Exception as error:
        # Do not stringify arbitrary exceptions: a dependency may embed text.
        code = str(error) if isinstance(error, ValueError) and re.fullmatch(r"[A-Z_]{3,80}", str(error)) else "PILOT_REFUSED"
        print(json.dumps({"status": "REFUSED", "code": code, "targetTextLogged": False}), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
