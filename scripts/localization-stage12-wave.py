"""Execute bounded missing-only public-source jobs; seal every target checkpoint.

The existing MADLAD and Indic workers remain unchanged. This wave consumes only
reviewed index grants, never a private selected pack. Encrypted checkpoints and
source-only pending/rejected indexes allow a later private reconciliation to
produce a smaller resume grant without replaying selected or disputed entries.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import sys
import time

ROOT = Path.cwd().resolve()
SELF = Path(__file__).resolve()
POLICY_PATH = ".github/localization/stage12-wave-02.json"
SELF_PATH = "scripts/localization-stage12-wave.py"
WORKFLOW_PATH = ".github/workflows/stage12-localization-wave-02.yml"
BLOCKED = {"en", "hinglish", "anp", "bfy", "bgc", "bns", "bra", "kfy", "mwr", "tcy", "kfa", "grt", "trp"}
PHASES = {"priority": {"maxUnits": 128, "seconds": 900, "wallSeconds": 1200, "timeoutMinutes": 25},
          "remaining": {"maxUnits": 4000, "seconds": 3600, "wallSeconds": 3960, "timeoutMinutes": 75}}
RUNTIMES = {
    "madlad": {"ctranslate2": "4.6.0", "tokenizers": "0.21.2", "huggingface-hub": "0.34.4"},
    "indic": {"ctranslate2": "4.6.0", "sentencepiece": "0.2.1", "sacremoses": "0.1.1", "regex": "2025.11.3",
              "huggingface-hub": "0.34.4", "bhashantar": "0.1.1"}}
# This reviewed wave admits only 107 source IDs and hashes absent from both
# retained corpora. A changed/resumed selection requires a separately reviewed
# wave; recomputing a policy digest must not silently restore historical grants.
WAVE = "stage12-remaining-20261205-r1"
PURPOSE = "PROVABLY_NEW_SOURCE_ONLY_PRIVATE_MACHINE_DRAFTS"
GRANTS_SHA256 = "79bfb1962c5b64a7c7a781ee9ed7ac736e3492754e1eea04555b1d002e78d6b0"
ELIGIBILITY_SHA256 = "920243266deacc8c258871bee8b1c4ad554597f39e3ae8cf906c713b5aca287a"
GRANT_COUNTS = {"priority": 14001, "remaining": 0}


def require(value, code):
    if not value:
        raise ValueError(code)


def read(path):
    return json.loads(Path(path).read_bytes())


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def digest(value):
    return hashlib.sha256(value).hexdigest()


def pin(path):
    return digest(Path(path).read_bytes())


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with path.open("xb") as stream:
        stream.write(compact(value) + b"\n")


def source_path(name):
    p = Path(name)
    require(not p.is_absolute() and ".." not in p.parts, "UNSAFE_PIN_PATH")
    result = (ROOT / p).resolve()
    require(result.is_relative_to(ROOT), "SOURCE_OUTSIDE_REPOSITORY")
    return result


def validate_wave_scope(policy):
    require(policy["wave"] == WAVE and policy["purpose"] == PURPOSE, "UNREVIEWED_WAVE_SCOPE")
    require(digest(compact(policy["sourceEligibility"])) == ELIGIBILITY_SHA256,
            "SOURCE_ELIGIBILITY_CHANGED")
    require(policy["grantsSha256"] == GRANTS_SHA256
            and digest(compact(policy["grants"])) == GRANTS_SHA256, "UNREVIEWED_GRANT_SET")
    require(policy["counts"] == GRANT_COUNTS and len(policy["grants"]) == 131,
            "REVIEWED_GRANT_COUNT_CHANGED")
    require(all(row["remaining"] == [] for row in policy["grants"].values()),
            "HISTORICAL_SOURCE_PHASE_NOT_AUTHORIZED")


def load_policy(path):
    policy = read(path)
    require(policy["schemaVersion"] == 1, "INVALID_WAVE")
    validate_wave_scope(policy)
    require(policy["nativeReviewPassed"] == 0 and policy["releaseAuthorized"] is False, "ADMISSION_NOT_AUTHORIZED")
    require(policy["maxParallel"] == 8 and policy["phases"] == PHASES and policy["runtimes"] == RUNTIMES, "BOUNDS_CHANGED")
    require(policy["sourceUnitCount"] == 4825 and policy["registryCount"] == 140, "SOURCE_SCOPE_CHANGED")
    for name, sha in policy["implementationPins"].items():
        candidate = SELF if name == SELF_PATH else path.resolve().parents[2] / name if name == WORKFLOW_PATH else source_path(name)
        require(pin(candidate) == sha, "IMPLEMENTATION_PIN_CHANGED")
    require({SELF_PATH, WORKFLOW_PATH, "scripts/localization-offline-mt.py", "scripts/localization-indic-recovery.py",
             "scripts/localization-private-shards.py", "scripts/localization_text_quality.py", "scripts/build-localization-corpus.mjs",
             "lib/global-languages.mjs"} == set(policy["implementationPins"]), "IMPLEMENTATION_PIN_SET_CHANGED")
    require(policy["recipient"]["path"] == ".github/localization/stage12-20261205.crt.pem"
            and pin(source_path(policy["recipient"]["path"])) == policy["recipient"]["sha256"], "RECIPIENT_PIN_CHANGED")
    require(digest(compact(policy["grants"])) == policy["grantsSha256"], "GRANT_DIGEST_CHANGED")
    require(re.fullmatch(r"[0-9a-f]{64}", policy["selectionFingerprintSha256"]) is not None, "MISSING_SELECTION_IDENTITY")
    mt = runpy.run_path(str(ROOT / "scripts/localization-offline-mt.py"))
    indic = runpy.run_path(str(ROOT / "scripts/localization-indic-recovery.py"))
    require(policy["models"] == {
        "madlad": {"repository": mt["REPO"], "revision": mt["REVISION"], "checksums": mt["CHECKSUMS"], "license": "Apache-2.0"},
        "indic": {"repository": indic["MODEL"], "revision": indic["REV"], "checksums": indic["HASHES"], "license": "MIT"}}, "MODEL_CONTRACT_CHANGED")
    return policy, mt, indic


def validate_source(policy, corpus, registry):
    validate_wave_scope(policy)
    require(corpus["schemaVersion"] == 1 and corpus["corpusSha256"] == policy["sourceCorpusSha256"]
            and digest(compact(corpus["units"])) == policy["sourceCorpusSha256"]
            and len(corpus["units"]) == policy["sourceUnitCount"], "CORPUS_CHANGED")
    for name, expected in policy["sourceHashes"].items():
        require(pin(source_path(name)) == expected, "SOURCE_PIN_CHANGED")
    require(digest(compact(registry)) == policy["registrySha256"] and len(registry) == 140
            and [row["code"] for row in registry] == corpus["targetLocales"], "REGISTRY_CHANGED")
    units = corpus["units"]
    require(len({u["id"] for u in units}) == len(units)
            and all(set(u) == {"id", "source", "sourceSha256", "sourceRef"} and digest(u["source"].encode()) == u["sourceSha256"] for u in units),
            "INVALID_SOURCE_UNIT")
    codes = {row["code"]: row for row in registry}
    totals = {phase: 0 for phase in PHASES}
    for code, row in policy["grants"].items():
        require(code in codes and code not in BLOCKED, "HELD_OR_UNKNOWN_LOCALE")
        engine = "indic" if codes[code]["group"] == "scheduled-indian" else "madlad"
        require(set(row) == {"engine", "priority", "remaining"} and row["engine"] == engine, "ROUTE_CHANGED")
        require(not set(row["priority"]) & set(row["remaining"]), "OVERLAPPING_PHASES")
        for phase in PHASES:
            indexes = row[phase]
            require(indexes == sorted(set(indexes)) and all(type(i) is int and 0 <= i < len(units) for i in indexes), "INVALID_GRANT_INDEX")
            for index in indexes:
                is_new = units[index]["id"].startswith(("seo.growth.", "seo.numerology.monthly."))
                require(is_new == (phase == "priority"), "SOURCE_PRIORITY_CHANGED")
            totals[phase] += len(indexes)
    require(totals == GRANT_COUNTS, "GRANT_TOTAL_CHANGED")
    return codes


def prepare(policy_path, corpus_path, registry_path, out):
    policy, _, _ = load_policy(policy_path)
    corpus, registry = read(corpus_path), read(registry_path)
    require(corpus["sourceHashes"] == policy["sourceHashes"], "SOURCE_PIN_SET_CHANGED")
    validate_source(policy, corpus, registry)
    require(not out.exists(), "SOURCE_OUTPUT_EXISTS")
    write(out / "corpus.json", {key: corpus[key] for key in ("schemaVersion", "corpusSha256", "targetLocales", "units")})
    write(out / "registry.json", registry)
    matrix = {phase: {"include": [{"locale": code, "engine": row["engine"], "phase": phase,
                                   "timeoutMinutes": PHASES[phase]["timeoutMinutes"]}
                                  for code, row in policy["grants"].items() if row[phase]]} for phase in PHASES}
    require(all(0 <= len(value["include"]) <= 131 for value in matrix.values()), "MATRIX_BOUNDS_CHANGED")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf8") as stream:
            for phase, value in matrix.items():
                stream.write(phase + "=" + json.dumps(value, separators=(",", ":")) + "\n")
                stream.write(phase + "_count=" + str(len(value["include"])) + "\n")
    print(json.dumps({"status": "EXACT_PUBLIC_GRANTS_READY", "wave": policy["wave"], "counts": policy["counts"],
                      "jobs": {phase: len(value["include"]) for phase, value in matrix.items()},
                      "nativeReviewPassed": 0, "releaseAuthorized": False}))


def job_context(policy_path, public, locale, phase):
    policy, mt, indic = load_policy(policy_path)
    require({p.name for p in public.iterdir()} == {"corpus.json", "registry.json"}, "UNEXPECTED_PUBLIC_INPUTS")
    corpus, registry = read(public / "corpus.json"), read(public / "registry.json")
    require(set(corpus) == {"schemaVersion", "corpusSha256", "targetLocales", "units"}, "PRIVATE_FIELDS_IN_PUBLIC_INPUT")
    validate_source(policy, corpus, registry)
    require(locale in policy["grants"] and phase in PHASES and policy["grants"][locale][phase], "UNREQUESTED_JOB")
    indexes = policy["grants"][locale][phase]
    units = {unit["id"]: unit for unit in corpus["units"]}
    allowed = {corpus["units"][index]["id"]: corpus["units"][index]["sourceSha256"] for index in indexes}
    return policy, mt, indic, corpus, units, allowed, indexes


def run(policy_path, public, locale, phase, work):
    policy, mt, indic, corpus, units, allowed, _ = job_context(policy_path, public, locale, phase)
    require(not work.exists() and not work.resolve().is_relative_to(ROOT), "UNSAFE_PRIVATE_WORK_PATH")
    engine = policy["grants"][locale]["engine"]
    for name, version in RUNTIMES[engine].items():
        require(importlib.metadata.version(name) == version, "RUNTIME_VERSION_CHANGED")
    work.mkdir(parents=True, mode=0o700)
    prepared = work / "prepared"
    prepared.mkdir(mode=0o700)
    shutil.copyfile(public / "corpus.json", prepared / "corpus.json")
    shutil.copyfile(public / "registry.json", prepared / "registry.json")
    write(prepared / "recovered" / (locale + ".json"), {"schemaVersion": 1, "locale": locale,
          "corpusSha256": policy["sourceCorpusSha256"], "releaseAuthorized": False, "eligibleMissingIds": sorted(allowed)})
    limits = PHASES[phase]
    common = ["--corpus", str(prepared / "corpus.json"), "--seed-dir", str(prepared / "recovered"),
              "--out", str(work / "workers"), "--max-units", str(limits["maxUnits"]), "--seconds", str(limits["seconds"])]
    if engine == "madlad":
        command = [sys.executable, str(ROOT / "scripts/localization-offline-mt.py"), *common,
                   "--registry", str(prepared / "registry.json"), "--locales", locale,
                   "--max-locales", "1", "--per-locale-seconds", str(limits["seconds"]), "--threads", "2"]
    else:
        command = [sys.executable, str(ROOT / "scripts/localization-indic-recovery.py"), *common, "--locale", locale]
    environment = os.environ.copy()
    for name in list(environment):
        if any(part in name.upper() for part in ("TOKEN", "SECRET", "PASSWORD", "API_KEY")):
            environment.pop(name)
    environment.update({"HF_HUB_DISABLE_XET": "1", "HF_HUB_DISABLE_TELEMETRY": "1", "HF_HUB_DOWNLOAD_TIMEOUT": "120",
                        "HF_HUB_ETAG_TIMEOUT": "30", "OMP_NUM_THREADS": "2", "TOKENIZERS_PARALLELISM": "false"})
    started = time.monotonic()
    loaded = None
    timeout = False
    with (work / "private-worker.log").open("xb") as log:
        process = subprocess.Popen(command, cwd=ROOT, env=environment, stdout=log, stderr=subprocess.STDOUT)
        while process.poll() is None:
            elapsed = time.monotonic() - started
            receipt_path = work / "workers/receipt.json"
            if loaded is None and receipt_path.is_file():
                try:
                    if read(receipt_path).get("status") == "MODEL_LOADED":
                        loaded = round(elapsed, 3)
                except (OSError, ValueError):
                    pass
            if elapsed > limits["wallSeconds"]:
                timeout = True
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
                break
            time.sleep(0.5)
    code = 124 if timeout else process.returncode
    status = {"schemaVersion": 1, "wave": policy["wave"], "phase": phase, "locale": locale, "engine": engine,
              "returncode": code, "wallTimeout": timeout, "workerWallSeconds": round(time.monotonic() - started, 3),
              "modelLoadedObservedAfterSeconds": loaded, "timingObservationResolutionSeconds": 0.5,
              "timingScope": "Wall time includes model acquisition/load and inference; null load observation means the worker did not expose that checkpoint.",
              "nativeReviewPassed": 0, "releaseAuthorized": False}
    write(work / "run-status.json", status)
    job_context(policy_path, public, locale, phase)
    print(json.dumps({"locale": locale, "phase": phase, "workerExitCode": code, "wallTimeout": timeout,
                      "workerWallSeconds": status["workerWallSeconds"], "modelLoadedObservedAfterSeconds": loaded,
                      "targetTextLogged": False}))
    return code


def validate_worker(policy, mt, indic, corpus, units, allowed, locale, workers):
    engine = policy["grants"][locale]["engine"]
    names = {p.name for p in workers.iterdir()}
    require(names <= {"receipt.json", locale + ".json", "receipt.json.tmp", locale + ".json.tmp"}
            and {"receipt.json", locale + ".json"} <= names, "NO_COMMITTED_WORKER_CHECKPOINT")
    receipt, pack = read(workers / "receipt.json"), read(workers / (locale + ".json"))
    model = policy["models"][engine]
    source_digest = digest(compact(sorted(corpus["units"], key=mt["priority"])))
    for value in (receipt, pack):
        require(value["schemaVersion"] == 1 and value["model"] == model["repository"] and value["revision"] == model["revision"]
                and value["sourceSha256"] == source_digest and value["releaseAuthorized"] is False, "WORKER_IDENTITY_CHANGED")
    require(receipt["nativeReviewPassed"] == 0 and receipt["providerCalls"] == 0 and receipt["license"] == model["license"]
            and pack["locale"] == locale and pack["complete"] is False, "WORKER_REVIEW_STATE_CHANGED")
    if engine == "madlad":
        require(receipt["requested"] == [locale], "WORKER_LOCALE_CHANGED")
        validate = mt["valid"]
    else:
        require(receipt["adapter"] == pack["adapter"] == "BHASHANTAR"
                and pack["targetTag"] == indic["TARGETS"][locale][0]
                and pack["corpusSha256"] == policy["sourceCorpusSha256"], "INDIC_TARGET_CHANGED")
        validate = indic["validated"]
    require(set(pack["entries"]) <= set(allowed), "UNGRANTED_OUTPUT")
    for uid, row in pack["entries"].items():
        require(set(row) <= {"sourceSha256", "text", "reviewStatus", "origin"}
                and row["sourceSha256"] == allowed[uid]
                and row["reviewStatus"] in {"MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED", "DRAFT_NATIVE_REVIEW_REQUIRED"}
                and isinstance(row["text"], str) and validate(units[uid], row["text"], locale) is None, "INVALID_DRAFT_ROW")
        if "origin" in row:
            require(row["origin"] == mt["PLACEHOLDER_ORIGIN"] and row["text"] == units[uid]["source"]
                    and units[uid]["source"] in mt["CANONICAL"], "INVALID_CANONICAL_PLACEHOLDER")
    rejected = set()
    for row in pack["rejected"]:
        require(row["id"] in allowed and row.get("sourceSha256", allowed[row["id"]]) == allowed[row["id"]]
                and re.fullmatch(r"[A-Z][A-Za-z0-9_]{1,100}", row["reason"]), "INVALID_WORKER_REJECTION")
        rejected.add(row["id"])
    require(not rejected & set(pack["entries"]), "CONFLICTING_WORKER_OUTCOMES")
    require(receipt["status"] in {"STARTED", "MODEL_LOADED", "BOUNDED_RUN_FINISHED"}, "UNKNOWN_WORKER_STATUS")
    if receipt["status"] == "BOUNDED_RUN_FINISHED":
        require(receipt["generated"] == len(pack["entries"]) and len(receipt["results"]) == 1
                and receipt["results"][0]["locale"] == locale and receipt["results"][0]["reused"] == 0,
                "WORKER_COUNTS_CHANGED")
    return receipt, pack, rejected


def seal(policy_path, public, locale, phase, work, out):
    policy, mt, indic, corpus, units, allowed, indexes = job_context(policy_path, public, locale, phase)
    require(not out.exists(), "CHECKPOINT_OUTPUT_EXISTS")
    index_by_id = {unit["id"]: index for index, unit in enumerate(corpus["units"])}
    status_file = work / "run-status.json"
    status = read(status_file) if status_file.is_file() else {"returncode": None, "wallTimeout": None,
             "workerWallSeconds": None, "modelLoadedObservedAfterSeconds": None}
    if status_file.is_file():
        require(set(status) == {"schemaVersion", "wave", "phase", "locale", "engine", "returncode", "wallTimeout",
                               "workerWallSeconds", "modelLoadedObservedAfterSeconds", "timingObservationResolutionSeconds",
                               "timingScope", "nativeReviewPassed", "releaseAuthorized"}
                and status["schemaVersion"] == 1 and status["wave"] == policy["wave"] and status["phase"] == phase
                and status["locale"] == locale and status["engine"] == policy["grants"][locale]["engine"]
                and type(status["returncode"]) is int and type(status["wallTimeout"]) is bool
                and type(status["workerWallSeconds"]) in {int, float} and status["workerWallSeconds"] >= 0
                and (status["modelLoadedObservedAfterSeconds"] is None or type(status["modelLoadedObservedAfterSeconds"]) in {int, float})
                and status["nativeReviewPassed"] == 0 and status["releaseAuthorized"] is False, "EXECUTION_RECEIPT_CHANGED")
    summary = {"schemaVersion": 1, "wave": policy["wave"], "phase": phase, "locale": locale,
               "engine": policy["grants"][locale]["engine"], "policySha256": pin(policy_path),
               "sourceCorpusSha256": policy["sourceCorpusSha256"], "sourceCommit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
               "recipientCertificateSha256": policy["recipient"]["sha256"], "requested": len(indexes),
               "workerExitCode": status["returncode"], "wallTimeout": status["wallTimeout"],
               "workerWallSeconds": status["workerWallSeconds"], "modelLoadedObservedAfterSeconds": status["modelLoadedObservedAfterSeconds"],
               "nativeReviewPassed": 0, "releaseAuthorized": False, "paidProviderCalls": 0,
               "runtimeAdmissions": 0, "targetTextLogged": False}
    workers = work / "workers"
    if not (workers / (locale + ".json")).is_file():
        summary.update({"status": "NO_COMMITTED_TARGET_CHECKPOINT", "generated": 0, "rejected": 0,
                        "generatedIndexes": [], "rejectedIndexes": [], "pendingIndexes": indexes,
                        "encryptedEnvelopeSha256": None, "encryptedEnvelopeBytes": 0})
        write(out / "sanitized-receipt.json", summary)
        print(json.dumps({"status": summary["status"], "locale": locale, "phase": phase, "pending": len(indexes)}))
        return
    receipt, pack, rejected = validate_worker(policy, mt, indic, corpus, units, allowed, locale, workers)
    clean_workers = work / "validated-checkpoint"
    clean_workers.mkdir(mode=0o700)
    # .tmp files are never treated as committed output or copied to the envelope.
    shutil.copyfile(workers / (locale + ".json"), clean_workers / (locale + ".json"))
    write(clean_workers / "receipt.json", {**receipt, "boundedExecution": status})
    prepared = work / "prepared"
    require(read(prepared / "recovered" / (locale + ".json"))["eligibleMissingIds"] == sorted(allowed), "PREPARED_GRANT_CHANGED")
    crypto = runpy.run_path(str(ROOT / "scripts/localization-private-shards.py"))
    crypto["seal"](prepared, clean_workers, out, source_path(policy["recipient"]["path"]))
    generated = set(pack["entries"])
    summary.update({"status": "BOUNDED_DRAFT_CHECKPOINT" if receipt["status"] == "BOUNDED_RUN_FINISHED" and status["returncode"] == 0 else "PARTIAL_DRAFT_CHECKPOINT",
                    "generated": len(generated), "rejected": len(rejected),
                    "generatedIndexes": sorted(index_by_id[uid] for uid in generated),
                    "rejectedIndexes": sorted(index_by_id[uid] for uid in rejected),
                    "pendingIndexes": sorted(index_by_id[uid] for uid in set(allowed) - generated - rejected),
                    "encryptedEnvelopeSha256": pin(out / "drafts.cms"), "encryptedEnvelopeBytes": (out / "drafts.cms").stat().st_size})
    write(out / "sanitized-receipt.json", summary)
    require({p.name for p in out.iterdir()} == {"drafts.cms", "sanitized-receipt.json"}, "UNEXPECTED_UPLOAD_FILE")
    print(json.dumps({"status": summary["status"], "locale": locale, "phase": phase, "generated": len(generated),
                      "rejected": len(rejected), "pending": len(summary["pendingIndexes"]), "encryptedOnly": True}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--policy", type=Path, default=Path(POLICY_PATH))
    sub = parser.add_subparsers(dest="action", required=True)
    source = sub.add_parser("prepare")
    for field in ("corpus", "registry", "out"):
        source.add_argument("--" + field, required=True, type=Path)
    for action in ("run", "seal"):
        job = sub.add_parser(action)
        job.add_argument("--public", required=True, type=Path)
        job.add_argument("--locale", required=True)
        job.add_argument("--phase", required=True, choices=PHASES)
        job.add_argument("--work", required=True, type=Path)
        if action == "seal":
            job.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    try:
        if args.action == "prepare":
            prepare(args.policy, args.corpus, args.registry, args.out)
        elif args.action == "run":
            return run(args.policy, args.public, args.locale, args.phase, args.work)
        else:
            seal(args.policy, args.public, args.locale, args.phase, args.work, args.out)
    except Exception as error:
        code = str(error) if isinstance(error, ValueError) and re.fullmatch(r"[A-Z_]{3,80}", str(error)) else "WAVE_JOB_REFUSED"
        print(json.dumps({"status": "REFUSED", "code": code, "targetTextLogged": False}), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
