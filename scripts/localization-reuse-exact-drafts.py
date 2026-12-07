"""Recover skipped duplicate source IDs from verified private wave selections.

No model is called. The input receipt, original grant, completed shard identity,
source hash, target locale and validation bind every reuse. Rejected/disputed
rows and old selected entries are preserved. Outputs remain unapproved drafts.
"""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import runpy
import shutil
import tempfile


def require(condition, code):
    if not condition:
        raise ValueError(code)


def read(path):
    return json.loads(Path(path).read_text())


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def encoded(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def recover(selection, corpus_path, policy_path, output):
    selection, output = selection.resolve(), output.resolve()
    require(not output.exists() and not output.is_relative_to(selection) and not selection.is_relative_to(output),
            "UNSAFE_OR_EXISTING_OUTPUT")
    admission_path = selection / "wave-admission.json"
    admission = read(admission_path)
    require(admission.get("status") == "PRIVATE_MACHINE_DRAFTS_ADDED_ONLY"
            and admission.get("releaseAuthorized") is False and admission.get("nativeApprovalsAdded") == 0
            and admission.get("runtimeAdmissions") == 0, "INPUT_ADMISSION_CHANGED")
    require(not (selection / "exact-text-reuse-admission.json").exists(), "ALREADY_RECOVERED_SELECTION")
    for name, expected in admission["outputFiles"].items():
        relative = Path(name)
        require(not relative.is_absolute() and ".." not in relative.parts, "UNSAFE_INPUT_RECEIPT_PATH")
        source = (selection / relative).resolve()
        require(source.is_relative_to(selection) and source.is_file() and digest(source) == expected,
                "INPUT_SELECTION_DIGEST_CHANGED")
    policy = read(policy_path)
    require(digest(policy_path) == admission["policySha256"], "POLICY_CHANGED")
    api = runpy.run_path(str(Path(__file__).with_name("localization-indic-recovery.py")))
    corpus = read(corpus_path)
    units = api["base"].load_units({}, {}, corpus_path)
    require(corpus["corpusSha256"] == admission["sourceCorpusSha256"] == policy["sourceCorpusSha256"],
            "SOURCE_CORPUS_CHANGED")
    by_id = {u["id"]: u for u in units}
    summaries = read(selection / "wave-sanitized-checkpoints.json")
    rejections = read(selection / "wave-rejections.json")
    coverage = read(selection / "coverage.json")
    rows = {r["locale"]: r for r in coverage["coverage"]}
    require(coverage["releaseAuthorized"] is False and coverage["nativeReviewPassed"] == 0
            and coverage["draftEntries"] == admission["selected"] and coverage["missing"] == admission["missing"]
            and coverage["conflicts"] == admission["conflicts"], "INPUT_COVERAGE_CHANGED")
    changed, recovered = {}, {}
    for code, summary in summaries.items():
        if summary["engine"] != "indic":
            continue
        require(summary["locale"] == code and summary["sourceCommit"] == admission["sourceCommit"]
                and summary["policySha256"] == admission["policySha256"]
                and summary["sourceCorpusSha256"] == corpus["corpusSha256"]
                and summary["releaseAuthorized"] is False and summary["nativeReviewPassed"] == 0
                and summary["runtimeAdmissions"] == 0 and policy["grants"][code]["engine"] == "indic",
                "SHARD_IDENTITY_CHANGED")
        indexes = set(policy["grants"][code]["priority"])
        generated, rejected, pending = (set(summary[k]) for k in ("generatedIndexes", "rejectedIndexes", "pendingIndexes"))
        require(generated | rejected | pending == indexes and not generated & rejected
                and not generated & pending and not rejected & pending, "SHARD_PARTITION_CHANGED")
        original = read(selection / (code + ".json"))
        require(original["locale"] == code and original["corpusSha256"] == corpus["corpusSha256"]
                and original["releaseAuthorized"] is False and original["nativeReviewPassed"] == 0,
                "PACK_IDENTITY_CHANGED")
        missing, disputed = set(original["missingIds"]), set(original["conflicts"])
        donors = {units[i]["id"] for i in generated}
        pending_ids = {units[i]["id"] for i in pending}
        rejected_ids = {r["id"] for r in rejections[code]}
        require(rejected_ids == {units[i]["id"] for i in rejected} and pending_ids <= missing
                and not donors & disputed and donors <= set(original["entries"]), "PACK_PARTITION_CHANGED")
        grant_units = [units[i] for i in sorted(indexes)]
        candidates = {uid: copy.deepcopy(original["entries"][uid]) for uid in donors}
        proof = api["reuse_exact_text"](grant_units, candidates, code, disputed | rejected_ids)
        require(set(proof) <= pending_ids and not set(proof) & disputed, "UNGRANTED_EXACT_REUSE")
        if not proof:
            continue
        pack = copy.deepcopy(original)
        for uid, detail in proof.items():
            require(set(detail["donorIds"]) <= donors and detail["sourceSha256"] == by_id[uid]["sourceSha256"],
                    "REUSE_DONOR_CHANGED")
            pack["entries"][uid] = candidates[uid]
        pack["missingIds"] = [uid for uid in pack["missingIds"] if uid not in proof]
        require(all(pack["entries"][uid] == value for uid, value in original["entries"].items())
                and pack["conflicts"] == original["conflicts"], "PRIOR_SELECTION_CHANGED")
        changed[code + ".json"] = encoded(pack)
        recovered[code] = proof
        rows[code]["draftEntries"] += len(proof)
        rows[code]["exactTextDraftsRecovered"] = len(proof)
        for field in ("missing", "missingWithoutConflicts"):
            rows[code][field] -= len(proof)
    count = sum(len(x) for x in recovered.values())
    require(count > 0, "NO_ELIGIBLE_EXACT_REUSE")
    for field in ("draftEntries", "missing", "missingWithoutConflicts"):
        coverage[field] = sum(row[field] for row in rows.values())
    coverage["exactTextDraftsRecovered"] = count
    changed["coverage.json"] = encoded(coverage)
    report = {"schemaVersion": 1, "status": "PRIVATE_EXACT_SOURCE_DRAFT_REUSE_ONLY",
              "sourceCommit": admission["sourceCommit"], "runId": admission["runId"],
              "sourceCorpusSha256": corpus["corpusSha256"], "policySha256": admission["policySha256"],
              "inputAdmissionSha256": digest(admission_path), "inputSelection": str(selection),
              "inputSelected": admission["selected"], "inputMissing": admission["missing"],
              "addedExactTextDrafts": count, "selected": coverage["draftEntries"], "missing": coverage["missing"],
              "conflicts": coverage["conflicts"], "locales": len(recovered), "additions": recovered,
              "modelInferenceCalls": 0, "paidProviderCalls": 0, "nativeApprovalsAdded": 0,
              "semanticApprovalsAdded": 0, "runtimeAdmissions": 0, "releaseAuthorized": False,
              "sourceScriptSha256": digest(Path(__file__)),
              "workerScriptSha256": digest(Path(__file__).with_name("localization-indic-recovery.py")),
              "readingRule": "Read this receipt for current counts. Original wave receipts and shards remain historical evidence; reuse is not additional inference or semantic/native qualification."}
    output.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with tempfile.TemporaryDirectory(prefix="exact-text-reuse-", dir=output.parent) as directory:
        stage = Path(directory) / "selection"
        shutil.copytree(selection, stage)
        for name, value in changed.items():
            archived = stage / "history/selection-before-exact-text-reuse" / name
            archived.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(stage / name, archived)
            (stage / name).write_bytes(value)
        archived_receipt = stage / "history/selection-before-exact-text-reuse/wave-admission.json"
        shutil.copyfile(stage / "wave-admission.json", archived_receipt)
        report["outputFiles"] = {str(p.relative_to(stage)): digest(p) for p in sorted(stage.rglob("*")) if p.is_file()}
        (stage / "exact-text-reuse-admission.json").write_bytes(encoded(report))
        stage.rename(output)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(__doc__)
    for field in ("selection", "corpus", "policy", "output"):
        parser.add_argument("--" + field, type=Path, required=True)
    args = parser.parse_args()
    os.umask(0o077)
    result = recover(args.selection, args.corpus, args.policy, args.output)
    print(json.dumps({key: result[key] for key in ("status", "addedExactTextDrafts", "selected", "missing", "conflicts",
                                                  "locales", "modelInferenceCalls", "runtimeAdmissions")}))
