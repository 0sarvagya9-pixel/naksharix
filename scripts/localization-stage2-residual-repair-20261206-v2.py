"""Execute bounded missing-only public-source jobs; seal every target checkpoint.

The existing MADLAD and Indic workers remain unchanged. This wave consumes only
reviewed index grants, never a private selected pack. Encrypted checkpoints and
source-only pending/rejected indexes allow a later private reconciliation to
produce a smaller resume grant without replaying selected or disputed entries.
"""
import argparse
import base64
import hashlib
import importlib.metadata
import json
import math
import os
from pathlib import Path
import re
import runpy
import shutil
import subprocess
import sys
import time
import urllib.request
import zlib

sys.dont_write_bytecode = True
ROOT = Path.cwd().resolve()
SELF = Path(__file__).resolve()
POLICY_PATH = ".github/localization/stage2-residual-repair-20261206-v2.json"
SELF_PATH = "scripts/localization-stage2-residual-repair-20261206-v2.py"
WORKFLOW_PATH = ".github/workflows/stage2-residual-repair-20261206-v2.yml"
ADAPTER_PATH = "scripts/localization-stage2-residual-repair-20261206-v2-adapter.py"
BLOCKED = {"en", "hinglish", "anp", "bfy", "bgc", "bns", "bra", "kfy", "mwr", "ku", "tcy", "kfa", "grt", "trp", "ti", "to", "yo"}
LIMITS = {"maxUnits": 1600, "seconds": 3600, "wallSeconds": 3960, "timeoutMinutes": 75}
MAX_PARALLEL = 16
RUNTIMES = {
    "madlad": {"ctranslate2": "4.6.0", "tokenizers": "0.21.2", "huggingface-hub": "0.34.4"},
    "indic": {"ctranslate2": "4.6.0", "sentencepiece": "0.2.1", "sacremoses": "0.1.1", "regex": "2025.11.3",
              "huggingface-hub": "0.34.4", "bhashantar": "0.1.1"}}
WAVE = "stage2-residual-repair-20261206-v2"
PURPOSE = "BOUNDED_RESIDUAL_REPAIR_MISSING_PRIVATE_DRAFTS"
PACKET_PREFIX = "NAKSHARIX_CHECKPOINT_PACKET_V1_"
MAX_CIPHERTEXT_BYTES = 1048576
CHUNK_CHARACTERS = 4096
TRANSPORT = {"kind": "AUTHENTICATED_CIPHERTEXT_IN_BOUND_JOB_LOG_PACKET",
             "maxCiphertextBytes": MAX_CIPHERTEXT_BYTES, "chunkCharacters": CHUNK_CHARACTERS,
             "artifactUploads": 0, "modelCacheWrites": False, "runnerModelStorage": "TEMPORARY_ONLY",
             "paidStorageAuthorized": False, "paidProviderCallsAuthorized": 0}
SUMMARY_FIELDS = {"schemaVersion", "wave", "phase", "locale", "engine", "policySha256", "sourceCorpusSha256",
    "sourceCommit", "applicationSourceCommit", "scopeSha256", "recipientCertificateSha256", "requested",
    "workerExitCode", "wallTimeout", "workerWallSeconds", "modelLoadedObservedAfterSeconds", "nativeReviewPassed",
    "releaseAuthorized", "paidProviderCalls", "runtimeAdmissions", "targetTextLogged", "status", "generated",
    "rejected", "generatedIndexes", "rejectedIndexes", "pendingIndexes", "pendingAttemptStatus",
    "encryptedEnvelopeSha256", "encryptedEnvelopeBytes"}
# Replaced once by the private grant builder after the exact source and selection
# are frozen and independently reviewed. An unfrozen worker always refuses.
APPROVED_SCOPE_SHA256 = "bcc3accf50b63003b677e96c3431440efad7a2485a5b7ad268856bcca91fdf69"
REQUIRED_PINS = {SELF_PATH, WORKFLOW_PATH, ADAPTER_PATH, "scripts/localization-offline-mt.py",
                 "scripts/localization-indic-recovery.py", "scripts/localization-private-shards.py",
                 "scripts/localization_text_quality.py", "scripts/localization-rejected-variants.json",
                 "scripts/localization-pdf-moon-sign.json", "lib/localization/draft-corpus/quality/hinglish-shared-spellings.json",
                 "scripts/build-localization-corpus.mjs", "lib/global-languages.mjs"}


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


def scope_digest(policy):
    scope = {k: v for k, v in policy.items() if k not in {"scopeSha256", "implementationPins", "grants"}}
    return digest(json.dumps(scope, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode())


def validate_wave_scope(policy):
    require(re.fullmatch(r"[0-9a-f]{64}", APPROVED_SCOPE_SHA256) is not None, "WAVE_NOT_FROZEN")
    require(policy["schemaVersion"] == 2 and policy["wave"] == WAVE and policy["purpose"] == PURPOSE,
            "UNREVIEWED_WAVE_SCOPE")
    require(policy["scopeSha256"] == APPROVED_SCOPE_SHA256 == scope_digest(policy), "UNREVIEWED_SCOPE_OR_GRANTS")
    require(policy["nativeReviewPassed"] == 0 and policy["releaseAuthorized"] is False, "ADMISSION_NOT_AUTHORIZED")
    require(policy["maxParallel"] == MAX_PARALLEL and policy["limits"] == LIMITS and policy["runtimes"] == RUNTIMES,
            "BOUNDS_OR_RUNTIME_CHANGED")
    require(policy["transport"] == TRANSPORT, "UNAUTHORIZED_STORAGE_OR_TRANSPORT")
    require(policy["registryCount"] == 140 and policy["sourceUnitCount"] >= 6698, "SOURCE_SCOPE_CHANGED")
    require(1 <= len(policy["grants"]) <= 255, "MATRIX_JOB_LIMIT_EXCEEDED")
    for field in ("applicationSourceCommit", "applicationSourceTree"):
        require(re.fullmatch(r"[0-9a-f]{40}", policy[field]) is not None, "APPLICATION_BINDING_MISSING")
    require(re.fullmatch(r"[0-9a-f]{64}", policy["selectionFingerprintSha256"]) is not None,
            "MISSING_SELECTION_IDENTITY")


def load_policy(path):
    policy = read(path)
    # Compact masks expose only grants over the frozen public source indexes.
    # Never accept an independently supplied expanded grant or unbounded input.
    require("grants" not in policy and policy["sourceUnitCount"] == 7507, "UNEXPECTED_GRANT_ENCODING")
    require(1 <= len(policy["grantMasks"]) <= 255, "MATRIX_JOB_LIMIT_EXCEEDED")
    require(scope_digest(policy) == APPROVED_SCOPE_SHA256 == policy["scopeSha256"], "UNREVIEWED_SCOPE_OR_GRANTS")
    grants = {}
    size = (policy["sourceUnitCount"] + 7) // 8
    for shard, row in policy["grantMasks"].items():
        require(set(row) == {"locale", "engine", "count", "maskZlibB64", "maskSha256"}, "INVALID_MASK_FIELDS")
        require(type(row["count"]) is int and 1 <= row["count"] <= LIMITS["maxUnits"], "INVALID_MASK_COUNT")
        decoder = zlib.decompressobj()
        compressed = base64.b64decode(row["maskZlibB64"], validate=True)
        require(len(compressed) <= size + 100, "OVERSIZED_COMPRESSED_GRANT")
        mask = decoder.decompress(compressed, size + 1)
        require(decoder.eof and not decoder.unused_data and not decoder.unconsumed_tail
                and len(mask) == size and digest(mask) == row["maskSha256"], "MASK_HASH_OR_SIZE_CHANGED")
        indexes = [i for i in range(len(mask) * 8) if mask[i // 8] & (1 << (i % 8))]
        require(len(indexes) == row["count"] and max(indexes) < policy["sourceUnitCount"], "MASK_INDEX_CHANGED")
        grants[shard] = {"locale": row["locale"], "engine": row["engine"], "indexes": indexes,
                         "aliases": {str(i): [] for i in indexes}}
    policy["grants"] = grants
    validate_wave_scope(policy)
    require(set(policy["implementationPins"]) == REQUIRED_PINS, "IMPLEMENTATION_PIN_SET_CHANGED")
    for name, expected in policy["implementationPins"].items():
        require(pin(source_path(name)) == expected, "IMPLEMENTATION_PIN_CHANGED")
    require(policy["recipient"]["path"] == ".github/localization/stage12-20261205.crt.pem"
            and pin(source_path(policy["recipient"]["path"])) == policy["recipient"]["sha256"], "RECIPIENT_PIN_CHANGED")
    mt = runpy.run_path(str(ROOT / "scripts/localization-offline-mt.py"))
    indic = runpy.run_path(str(ROOT / "scripts/localization-indic-recovery.py"))
    require(policy["models"] == {
        "madlad": {"repository": mt["REPO"], "revision": mt["REVISION"], "checksums": mt["CHECKSUMS"], "license": "Apache-2.0"},
        "indic": {"repository": indic["MODEL"], "revision": indic["REV"], "checksums": indic["HASHES"], "license": "MIT"}},
        "MODEL_CONTRACT_CHANGED")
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
            and all(set(u) == {"id", "source", "sourceSha256", "sourceRef"}
                    and digest(u["source"].encode()) == u["sourceSha256"] for u in units), "INVALID_SOURCE_UNIT")
    codes = {row["code"]: row for row in registry}
    eligibility = policy["sourceEligibility"]
    require(eligibility["mode"] == "PRIVATE_VERIFIED_RESIDUAL_REPAIR_MISSING_DISTINCT_SOURCE_GRANT"
            and eligibility["activeWaveRunExcluded"] == 47666090736
            and eligibility["knownActiveSourceGrantsExcluded"] is True
            and eligibility["activeLocalesExcluded"] == ["ti", "to", "yo"]
            and eligibility["aliasResolution"] == "PRIVATE_ONLY_AFTER_CONTEXT_AND_SOURCE_BOUND_MODEL_VALIDATION"
            and re.fullmatch(r"[0-9a-f]{64}", eligibility["privatePlanSha256"]) is not None,
            "PRIVATE_GRANT_ATTESTATION_CHANGED")
    require(all(type(k) is str and k.isdecimal() and 0<=int(k)<len(units) and v in policy['contextLabels'] for k,v in policy['contextByIndex'].items()), 'INVALID_CONTEXT_BINDINGS')
    require(all(isinstance(v,str) and v.isascii() and 0<len(v)<100 and '[' not in v and ']' not in v for v in policy['contextLabels'].values()), 'INVALID_CONTEXT_LABEL')
    seen_cells, seen_texts, alias_cells = set(), set(), set()
    requests = aliases = 0
    for shard_id, grant in policy["grants"].items():
        require(re.fullmatch(r"[a-zA-Z-]+-[0-9]{3}", shard_id) is not None, "INVALID_SHARD_ID")
        require(set(grant) == {"locale", "engine", "indexes", "aliases"}, "UNEXPECTED_GRANT_FIELDS")
        code = grant["locale"]
        require(code in codes and code not in BLOCKED, "HELD_OR_UNKNOWN_LOCALE")
        engine = "indic" if codes[code]["group"] == "scheduled-indian" else "madlad"
        require(grant["engine"] == engine, "ROUTE_CHANGED")
        indexes = grant["indexes"]
        require(indexes == sorted(set(indexes)) and 1 <= len(indexes) <= LIMITS["maxUnits"]
                and all(type(i) is int and 0 <= i < len(units) for i in indexes), "INVALID_GRANT_INDEX")
        require(set(grant["aliases"]) == {str(i) for i in indexes}, "ALIAS_REPRESENTATIVE_CHANGED")
        for index in indexes:
            text_key = (code, units[index]["sourceSha256"])
            require((code, index) not in seen_cells and text_key not in seen_texts, "DUPLICATE_REQUEST_OR_TEXT")
            require(not units[index]["id"].startswith(("zodiac.", "glossary."))
                    and units[index]["source"] not in {"Puja", "Panchang"}
                    and any(ch.isalpha() for ch in units[index]["source"]), "AMBIGUOUS_SOURCE_GRANT")
            if str(index) in policy['contextByIndex']:
                require('[' not in units[index]['source'] and ']' not in units[index]['source'], 'CONTEXT_GRANT_INVALID')
            seen_cells.add((code, index)); seen_texts.add(text_key)
            members = grant["aliases"][str(index)]
            require(members == sorted(set(members)) and index not in members, "INVALID_ALIAS_SET")
            for alias in members:
                require(type(alias) is int and 0 <= alias < len(units)
                        and units[alias]["source"] == units[index]["source"]
                        and units[alias]["sourceSha256"] == units[index]["sourceSha256"], "ALIAS_SOURCE_CHANGED")
                require((code, alias) not in alias_cells and (code, alias) not in seen_cells, "DUPLICATE_ALIAS")
                alias_cells.add((code, alias))
            requests += 1; aliases += len(members)
    require(not seen_cells & alias_cells, "ALIAS_REQUEST_COLLISION")
    require(policy["counts"] == {"requests": requests, "aliasCells": aliases, "shards": len(policy["grants"])},
            "GRANT_TOTAL_CHANGED")
    return codes


def prepare(policy_path, corpus_path, registry_path, out):
    policy, _, _ = load_policy(policy_path)
    corpus, registry = read(corpus_path), read(registry_path)
    require(corpus["sourceHashes"] == policy["sourceHashes"], "SOURCE_PIN_SET_CHANGED")
    validate_source(policy, corpus, registry)
    # Source application identity is independent of the later transport commit.
    application = subprocess.check_output(["git", "rev-parse", policy["applicationSourceCommit"] + "^{tree}"],
                                          cwd=ROOT, text=True).strip()
    require(application == policy["applicationSourceTree"], "APPLICATION_SOURCE_TREE_CHANGED")
    require(subprocess.run(["git", "merge-base", "--is-ancestor", policy["applicationSourceCommit"], "HEAD"],
                           cwd=ROOT, capture_output=True).returncode == 0, "APPLICATION_SOURCE_NOT_ANCESTOR")
    changed = subprocess.check_output(["git", "diff", "--name-status", policy["applicationSourceCommit"], "HEAD"], cwd=ROOT, text=True).splitlines()
    require(set(changed) == {"A\t" + name for name in (POLICY_PATH, SELF_PATH, WORKFLOW_PATH, ADAPTER_PATH)}, "UNEXPECTED_APPLICATION_CHANGES")
    require(not out.exists(), "SOURCE_OUTPUT_EXISTS")
    write(out / "corpus.json", {key: corpus[key] for key in ("schemaVersion", "corpusSha256", "targetLocales", "units")})
    write(out / "registry.json", registry)
    matrix = {"include": [{"shard": sid, "locale": row["locale"], "engine": row["engine"]}
                          for sid, row in policy["grants"].items()]}
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf8") as stream:
            stream.write("matrix=" + json.dumps(matrix, separators=(",", ":")) + "\n")
    print(json.dumps({"status": "EXACT_MISSING_ONLY_PUBLIC_GRANTS_READY", "wave": policy["wave"],
                      "scopeSha256": policy["scopeSha256"], "counts": policy["counts"],
                      "nativeReviewPassed": 0, "releaseAuthorized": False}))


def job_context(policy_path, public, locale, phase):
    policy, mt, indic = load_policy(policy_path)
    require({p.name for p in public.iterdir()} == {"corpus.json", "registry.json"}, "UNEXPECTED_PUBLIC_INPUTS")
    corpus, registry = read(public / "corpus.json"), read(public / "registry.json")
    require(set(corpus) == {"schemaVersion", "corpusSha256", "targetLocales", "units"}, "PRIVATE_FIELDS_IN_PUBLIC_INPUT")
    validate_source(policy, corpus, registry)
    require(phase in policy["grants"] and policy["grants"][phase]["locale"] == locale, "UNREQUESTED_JOB")
    grant = policy["grants"][phase]
    indexes = grant["indexes"]
    units = {unit["id"]: unit for unit in corpus["units"]}
    allowed = {corpus["units"][index]["id"]: corpus["units"][index]["sourceSha256"] for index in indexes}
    return policy, mt, indic, corpus, units, allowed, indexes


def run(policy_path, public, locale, phase, work):
    policy, mt, indic, corpus, units, allowed, _ = job_context(policy_path, public, locale, phase)
    require(not work.exists() and not work.resolve().is_relative_to(ROOT), "UNSAFE_PRIVATE_WORK_PATH")
    engine = policy["grants"][phase]["engine"]
    for name, version in RUNTIMES[engine].items():
        require(importlib.metadata.version(name) == version, "RUNTIME_VERSION_CHANGED")
    work.mkdir(parents=True, mode=0o700)
    prepared = work / "prepared"
    prepared.mkdir(mode=0o700)
    shutil.copyfile(public / "corpus.json", prepared / "corpus.json")
    shutil.copyfile(public / "registry.json", prepared / "registry.json")
    write(prepared / "recovered" / (locale + ".json"), {"schemaVersion": 1, "locale": locale,
          "corpusSha256": policy["sourceCorpusSha256"], "releaseAuthorized": False, "eligibleMissingIds": sorted(allowed)})
    limits = LIMITS
    common = ["--corpus", str(prepared / "corpus.json"), "--seed-dir", str(prepared / "recovered"),
              "--out", str(work / "workers"), "--max-units", str(limits["maxUnits"]), "--seconds", str(limits["seconds"])]
    if engine == "madlad":
        command = [sys.executable, str(ROOT / "scripts/localization-offline-mt.py"), *common,
                   "--registry", str(prepared / "registry.json"), "--locales", locale,
                   "--max-locales", "1", "--per-locale-seconds", str(limits["seconds"]), "--threads", "4"]
    else:
        command = [sys.executable, str(ROOT / "scripts/localization-indic-recovery.py"), *common, "--locale", locale]
    command = [sys.executable, str(ROOT / ADAPTER_PATH), '--policy', str(policy_path.resolve()), '--phase', phase, '--locale', locale, '--engine', engine, '--', *command[2:]]
    environment = os.environ.copy()
    for name in list(environment):
        if any(part in name.upper() for part in ("TOKEN", "SECRET", "PASSWORD", "API_KEY")):
            environment.pop(name)
    environment.update({"HF_HUB_DISABLE_XET": "1", "HF_HUB_DISABLE_TELEMETRY": "1", "HF_HUB_DOWNLOAD_TIMEOUT": "120",
                        "HF_HUB_ETAG_TIMEOUT": "30", "OMP_NUM_THREADS": "4" if engine == "madlad" else "2", "TOKENIZERS_PARALLELISM": "false"})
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


def validate_worker(policy, mt, indic, corpus, units, allowed, locale, phase, workers):
    engine = policy["grants"][phase]["engine"]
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
    require(len(rejected) == len(pack["rejected"]), "DUPLICATE_WORKER_REJECTION")
    require(receipt["status"] in {"STARTED", "MODEL_LOADED", "BOUNDED_RUN_FINISHED"}, "UNKNOWN_WORKER_STATUS")
    if receipt["status"] == "BOUNDED_RUN_FINISHED":
        require(receipt["generated"] == len(pack["entries"]) and len(receipt["results"]) == 1
                and receipt["results"][0]["locale"] == locale and receipt["results"][0]["reused"] == 0
                and receipt["results"][0]["generated"] == len(pack["entries"])
                and receipt["results"][0]["rejected"] == len(rejected),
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
                and status["locale"] == locale and status["engine"] == policy["grants"][phase]["engine"]
                and type(status["returncode"]) is int and type(status["wallTimeout"]) is bool
                and type(status["workerWallSeconds"]) in {int, float} and status["workerWallSeconds"] >= 0
                and (status["modelLoadedObservedAfterSeconds"] is None or type(status["modelLoadedObservedAfterSeconds"]) in {int, float})
                and status["nativeReviewPassed"] == 0 and status["releaseAuthorized"] is False, "EXECUTION_RECEIPT_CHANGED")
    summary = {"schemaVersion": 1, "wave": policy["wave"], "phase": phase, "locale": locale,
               "engine": policy["grants"][phase]["engine"], "policySha256": pin(policy_path),
               "sourceCorpusSha256": policy["sourceCorpusSha256"], "sourceCommit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
               "applicationSourceCommit": policy["applicationSourceCommit"], "scopeSha256": policy["scopeSha256"],
               "recipientCertificateSha256": policy["recipient"]["sha256"], "requested": len(indexes),
               "workerExitCode": status["returncode"], "wallTimeout": status["wallTimeout"],
               "workerWallSeconds": status["workerWallSeconds"], "modelLoadedObservedAfterSeconds": status["modelLoadedObservedAfterSeconds"],
               "nativeReviewPassed": 0, "releaseAuthorized": False, "paidProviderCalls": 0,
               "runtimeAdmissions": 0, "targetTextLogged": False}
    workers = work / "workers"
    if not (workers / (locale + ".json")).is_file():
        summary.update({"status": "NO_COMMITTED_TARGET_CHECKPOINT", "generated": 0, "rejected": 0,
                        "generatedIndexes": [], "rejectedIndexes": [], "pendingIndexes": indexes,
                        "pendingAttemptStatus": "UNCONFIRMED_AFTER_INTERRUPTION",
                        "encryptedEnvelopeSha256": None, "encryptedEnvelopeBytes": 0})
        write(out / "sanitized-receipt.json", summary)
        print(json.dumps({"status": summary["status"], "locale": locale, "phase": phase, "pending": len(indexes)}))
        return
    receipt, pack, rejected = validate_worker(policy, mt, indic, corpus, units, allowed, locale, phase, workers)
    clean_workers = work / "validated-checkpoint"
    clean_workers.mkdir(mode=0o700)
    # .tmp files are never treated as committed output or copied to the envelope.
    shutil.copyfile(workers / (locale + ".json"), clean_workers / (locale + ".json"))
    write(clean_workers / "receipt.json", {**receipt, "boundedExecution": status})
    prepared = work / "prepared"
    require(read(prepared / "recovered" / (locale + ".json"))["eligibleMissingIds"] == sorted(allowed), "PREPARED_GRANT_CHANGED")
    require((prepared / "corpus.json").read_bytes() == (public / "corpus.json").read_bytes()
            and (prepared / "registry.json").read_bytes() == (public / "registry.json").read_bytes(), "PREPARED_SOURCE_CHANGED")
    crypto = runpy.run_path(str(ROOT / "scripts/localization-private-shards.py"))
    crypto["seal"](prepared, clean_workers, out, source_path(policy["recipient"]["path"]))
    generated = set(pack["entries"])
    summary.update({"status": "BOUNDED_DRAFT_CHECKPOINT" if receipt["status"] == "BOUNDED_RUN_FINISHED" and status["returncode"] == 0 else "PARTIAL_DRAFT_CHECKPOINT",
                    "generated": len(generated), "rejected": len(rejected),
                    "generatedIndexes": sorted(index_by_id[uid] for uid in generated),
                    "rejectedIndexes": sorted(index_by_id[uid] for uid in rejected),
                    "pendingIndexes": sorted(index_by_id[uid] for uid in set(allowed) - generated - rejected),
                    "pendingAttemptStatus": "PROVED_UNATTEMPTED_AFTER_NORMAL_BOUNDED_COMPLETION"
                        if receipt["status"] == "BOUNDED_RUN_FINISHED" and status["returncode"] == 0
                        and status["wallTimeout"] is False else "UNCONFIRMED_AFTER_INTERRUPTION",
                    "encryptedEnvelopeSha256": pin(out / "drafts.cms"), "encryptedEnvelopeBytes": (out / "drafts.cms").stat().st_size})
    write(out / "sanitized-receipt.json", summary)
    require({p.name for p in out.iterdir()} == {"drafts.cms", "sanitized-receipt.json"}, "UNEXPECTED_UPLOAD_FILE")
    print(json.dumps({"status": summary["status"], "locale": locale, "phase": phase, "generated": len(generated),
                      "rejected": len(rejected), "pending": len(summary["pendingIndexes"]), "encryptedOnly": True}))


def packet_lines(manifest, ciphertext):
    """Encode one complete bounded packet before emitting any part of it."""
    require(len(ciphertext) <= MAX_CIPHERTEXT_BYTES, "CIPHERTEXT_PACKET_TOO_LARGE")
    encoded = base64.b64encode(ciphertext).decode("ascii")
    chunks = [encoded[i:i + CHUNK_CHARACTERS] for i in range(0, len(encoded), CHUNK_CHARACTERS)]
    require(manifest["ciphertextBytes"] == len(ciphertext) and manifest["ciphertextSha256"] == digest(ciphertext)
            and manifest["chunkCount"] == len(chunks), "PACKET_CIPHERTEXT_CHANGED")
    raw_manifest = compact(manifest)
    require(len(raw_manifest) <= 131072, "PACKET_MANIFEST_TOO_LARGE")
    packet_id = digest(raw_manifest)
    lines = [PACKET_PREFIX + "BEGIN " + packet_id + " " + base64.b64encode(raw_manifest).decode("ascii")]
    for i, chunk in enumerate(chunks):
        lines.append(PACKET_PREFIX + "CHUNK " + packet_id + " " + str(i) + "/" + str(len(chunks)) + " " + chunk)
    lines.append(PACKET_PREFIX + "END " + packet_id + " " + digest(ciphertext))
    return lines


def _native_job_identity_once(repository, run_id, head, shard):
    token = os.environ.get("GH_TOKEN")
    require(isinstance(token, str) and token and os.environ.get("GITHUB_JOB") == "translate", "NATIVE_JOB_LOOKUP_UNAVAILABLE")
    matches, jobs = [], []
    expected_name = "completion-" + shard
    total = None
    for page in range(1, 4):
        url = "https://api.github.com/repos/" + repository + "/actions/runs/" + str(run_id) + "/jobs?filter=latest&per_page=100&page=" + str(page)
        request = urllib.request.Request(url, headers={"Authorization": "Bearer " + token,
            "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"})
        with urllib.request.urlopen(request, timeout=30) as response:
            data = json.load(response)
        require(type(data["total_count"]) is int and 1 <= data["total_count"] <= 256, "NATIVE_JOB_COUNT_CHANGED")
        require(total is None or total == data["total_count"], "NATIVE_JOB_MATRIX_CHANGED")
        total = data["total_count"]
        jobs.extend(data["jobs"])
        if len(jobs) >= total:
            break
    require(len(jobs) == total and len({j["id"] for j in jobs}) == total, "INCOMPLETE_NATIVE_JOB_READBACK")
    matches = [j for j in jobs if j["name"] == expected_name]
    require(len(matches) == 1, "NATIVE_SHARD_JOB_NOT_UNIQUE")
    job = matches[0]
    require(type(job["id"]) is int and job["id"] > 0 and job["run_id"] == run_id and job["run_attempt"] == 1
            and job["head_sha"] == head and job["status"] == "in_progress", "NATIVE_JOB_BINDING_CHANGED")
    return {"jobId": job["id"], "jobName": expected_name, "jobKey": "translate"}


def native_job_identity(repository, run_id, head, shard):
    for attempt in range(3):
        try:
            return _native_job_identity_once(repository, run_id, head, shard)
        except (OSError, ValueError):
            if attempt==2: raise
            time.sleep(2 ** attempt)


def emit(policy_path, public, locale, phase, work, out):
    policy, _, _, _, _, _, indexes = job_context(policy_path, public, locale, phase)
    require(os.environ.get("GITHUB_REPOSITORY") == "0sarvagya9-pixel/naksharix"
            and os.environ.get("GITHUB_REF_NAME") == "work/stage2-residual-repair-20261206-v2"
            and os.environ.get("GITHUB_RUN_ATTEMPT") == "1"
            and re.fullmatch(r"[1-9][0-9]*", os.environ.get("GITHUB_RUN_ID", "")) is not None,
            "NATIVE_RUN_BINDING_MISSING")
    summary = read(out / "sanitized-receipt.json")
    require(set(summary) == SUMMARY_FIELDS and summary["schemaVersion"] == 1, "UNEXPECTED_SEALED_RECEIPT_FIELDS")
    require(all(type(summary[k]) is int and summary[k] >= 0 for k in ("requested", "generated", "rejected", "encryptedEnvelopeBytes"))
            and (summary["workerExitCode"] is None or type(summary["workerExitCode"]) is int)
            and (summary["wallTimeout"] is None or type(summary["wallTimeout"]) is bool)
            and all(summary[k] is None or type(summary[k]) in {int, float} and math.isfinite(summary[k]) and summary[k] >= 0
                    for k in ("workerWallSeconds", "modelLoadedObservedAfterSeconds"))
            and summary["engine"] == policy["grants"][phase]["engine"]
            and summary["status"] in {"BOUNDED_DRAFT_CHECKPOINT", "PARTIAL_DRAFT_CHECKPOINT", "NO_COMMITTED_TARGET_CHECKPOINT"}
            and summary["pendingAttemptStatus"] in {"PROVED_UNATTEMPTED_AFTER_NORMAL_BOUNDED_COMPLETION", "UNCONFIRMED_AFTER_INTERRUPTION"},
            "INVALID_SANITIZED_RECEIPT_TYPES")
    if summary["pendingAttemptStatus"] == "PROVED_UNATTEMPTED_AFTER_NORMAL_BOUNDED_COMPLETION":
        require(summary["status"] == "BOUNDED_DRAFT_CHECKPOINT" and summary["workerExitCode"] == 0
                and summary["wallTimeout"] is False, "FALSE_UNATTEMPTED_CLAIM")
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    require(os.environ.get("GITHUB_SHA") == head and summary["sourceCommit"] == head
            and summary["sourceCorpusSha256"] == policy["sourceCorpusSha256"]
            and summary["applicationSourceCommit"] == policy["applicationSourceCommit"]
            and summary["scopeSha256"] == policy["scopeSha256"] and summary["policySha256"] == pin(policy_path)
            and summary["wave"] == policy["wave"] and summary["phase"] == phase and summary["locale"] == locale
            and summary["recipientCertificateSha256"] == policy["recipient"]["sha256"]
            and summary["requested"] == len(indexes) and summary["nativeReviewPassed"] == 0
            and summary["releaseAuthorized"] is False and summary["runtimeAdmissions"] == 0
            and summary["paidProviderCalls"] == 0 and summary["targetTextLogged"] is False, "SEALED_RECEIPT_CHANGED")
    parts = [summary[name] for name in ("generatedIndexes", "rejectedIndexes", "pendingIndexes")]
    require(all(v == sorted(set(v)) and all(type(i) is int for i in v) for v in parts) and not set(parts[0]) & set(parts[1])
            and not set(parts[0]) & set(parts[2]) and not set(parts[1]) & set(parts[2])
            and sorted(i for v in parts for i in v) == indexes
            and summary["generated"] == len(parts[0]) and summary["rejected"] == len(parts[1]), "SEALED_PARTITION_CHANGED")
    names = {p.name for p in out.iterdir()}
    if summary["encryptedEnvelopeBytes"]:
        require(names == {"drafts.cms", "sanitized-receipt.json"}, "UNEXPECTED_PACKET_FILE")
        ciphertext = (out / "drafts.cms").read_bytes()
        require(len(ciphertext) == summary["encryptedEnvelopeBytes"]
                and digest(ciphertext) == summary["encryptedEnvelopeSha256"], "SEALED_ENVELOPE_CHANGED")
    else:
        require(names == {"sanitized-receipt.json"} and summary["encryptedEnvelopeSha256"] is None
                and not summary["generated"] and not summary["rejected"]
                and summary["status"] == "NO_COMMITTED_TARGET_CHECKPOINT", "INVALID_EMPTY_CHECKPOINT")
        ciphertext = b""
    manifest = {"schemaVersion": 1, "kind": "AUTHENTICATED_ENCRYPTED_DRAFT_LOG_PACKET",
        "repository": os.environ["GITHUB_REPOSITORY"], "workflowPath": WORKFLOW_PATH,
        "runId": int(os.environ["GITHUB_RUN_ID"]), "runAttempt": 1, "headCommit": head,
        "applicationSourceCommit": policy["applicationSourceCommit"], "applicationSourceTree": policy["applicationSourceTree"],
        "sourceCorpusSha256": policy["sourceCorpusSha256"], "policySha256": pin(policy_path),
        "scopeSha256": policy["scopeSha256"], "wave": policy["wave"], "shard": phase, "locale": locale,
        "recipientCertificateSha256": policy["recipient"]["sha256"], "ciphertextBytes": len(ciphertext),
        "ciphertextSha256": digest(ciphertext), "chunkCharacters": CHUNK_CHARACTERS,
        "chunkCount": (4 * ((len(ciphertext) + 2) // 3) + CHUNK_CHARACTERS - 1) // CHUNK_CHARACTERS,
        "sanitizedReceipt": summary}
    manifest.update(native_job_identity(manifest["repository"], manifest["runId"], head, phase))
    # Private worker logs and decrypted targets are never printed. Only this
    # authenticated envelope and the source-index receipt enter the free job log.
    for line in packet_lines(manifest, ciphertext):
        print(line, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--policy", type=Path, default=Path(POLICY_PATH))
    sub = parser.add_subparsers(dest="action", required=True)
    source = sub.add_parser("prepare")
    for field in ("corpus", "registry", "out"):
        source.add_argument("--" + field, required=True, type=Path)
    for action in ("run", "seal", "emit"):
        job = sub.add_parser(action)
        job.add_argument("--public", required=True, type=Path)
        job.add_argument("--locale", required=True)
        job.add_argument("--phase", required=True)
        job.add_argument("--work", required=True, type=Path)
        if action in {"seal", "emit"}:
            job.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    try:
        if args.action == "prepare":
            prepare(args.policy, args.corpus, args.registry, args.out)
        elif args.action == "run":
            return run(args.policy, args.public, args.locale, args.phase, args.work)
        elif args.action == "seal":
            seal(args.policy, args.public, args.locale, args.phase, args.work, args.out)
        else:
            emit(args.policy, args.public, args.locale, args.phase, args.work, args.out)
    except Exception as error:
        code = str(error) if isinstance(error, ValueError) and re.fullmatch(r"[A-Z_]{3,80}", str(error)) else "WAVE_JOB_REFUSED"
        print(json.dumps({"status": "REFUSED", "code": code, "targetTextLogged": False}), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
