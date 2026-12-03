"""Replay pinned private draft alternatives and exact editorial decisions before source positions move."""
import argparse
from contextlib import ExitStack
import hashlib
import importlib.util
import json
from pathlib import Path
import zipfile


def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(filename))
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def restore(pack, prior, units):
    for key in ("locale", "corpusSha256", "releaseAuthorized", "schemaVersion"):
        if prior.get(key) != pack[key]:
            raise ValueError("Different source or locale in alternative input")
    selected, disputes = pack["entries"], pack["conflicts"]
    added = 0
    for uid, row in prior["entries"].items():
        if uid not in units or row["sourceSha256"] != units[uid]["sourceSha256"]:
            raise ValueError("Unbound prior selection")
        text = row["text"]
        if text == selected.get(uid, {}).get("text") or text in disputes.get(uid, {}).get("candidates", []):
            continue
        conflict = disputes.setdefault(uid, {"sourceSha256": row["sourceSha256"], "existingRetained": uid in selected, "candidates": []})
        conflict["candidates"].append(text)
        added += 1
    for uid, row in prior["conflicts"].items():
        if uid not in units or row["sourceSha256"] != units[uid]["sourceSha256"]:
            raise ValueError("Unbound prior dispute")
        conflict = disputes.setdefault(uid, {"sourceSha256": row["sourceSha256"], "existingRetained": uid in selected, "candidates": []})
        for text in row["candidates"]:
            if text != selected.get(uid, {}).get("text") and text not in conflict["candidates"]:
                conflict["candidates"].append(text)
                added += 1
    return added


def main():
    cli = argparse.ArgumentParser()
    for key in ("pointer", "corpus", "selected", "archive-dir", "out"):
        cli.add_argument("--" + key, required=True, type=Path)
    args = cli.parse_args()
    anchors = module("source_anchors", "reanchor-localization-memory.py")
    reconciliation = module("scoped_reconciliation", "reconcile-scoped-localization.py")
    mt = reconciliation.mt
    corpus = mt.read(args.corpus)
    units = anchors.checked_index(corpus)
    codes = corpus["targetLocales"]
    pointer = mt.read(args.pointer)
    recovery = pointer.get("alternativeRecovery")
    priors = recovery["artifacts"] if recovery else []
    if recovery and (pointer.get("priorArtifactId") != recovery["selectionArtifactId"] or corpus["corpusSha256"] != recovery["corpusSha256"]):
        raise ValueError("Pinned alternatives are for a different base selection or corpus")
    if len(set(p["id"] for p in priors)) != len(priors) or pointer.get("releaseAuthorized") is not False:
        raise ValueError("Invalid alternative history pointer")
    coverage = mt.read(args.selected / "coverage.json")
    if coverage.get("status") != "DRAFT_ONLY" or coverage.get("nativeReviewPassed") != 0 or coverage.get("releaseAuthorized") is not False:
        raise ValueError("Invalid draft selection status")
    rows = []
    added = filled = corrected = resolved = 0
    with ExitStack() as stack:
        archives = []
        for artifact in priors:
            path = args.archive_dir / ("artifact-" + str(artifact["id"]) + ".zip")
            if digest(path) != artifact["sha256"]:
                raise ValueError("Private draft alternative digest mismatch: " + str(artifact["id"]))
            archives.append(stack.enter_context(zipfile.ZipFile(path)))
        for code in codes:
            pack = mt.read(args.selected / (code + ".json"))
            if (pack.get("locale") != code or pack.get("releaseAuthorized") is not False
                    or pack.get("schemaVersion") != 1 or pack.get("corpusSha256") != corpus["corpusSha256"]):
                raise ValueError("Invalid pinned selection: " + code)
            for archive in archives:
                prior = json.loads(archive.read("scoped-review-memory/" + code + ".json"))
                added += restore(pack, prior, units)
            delta = reconciliation.priority_editorial.apply(code, units, pack["entries"], pack["conflicts"], mt)
            filled += delta[0]
            corrected += delta[1]
            resolved += delta[2]
            pack["missingIds"] = sorted(units.keys() - pack["entries"].keys())
            rows.append({"locale": code, "draftEntries": len(pack["entries"]), "missing": len(pack["missingIds"])})
            mt.write(args.out / (code + ".json"), pack)
    mt.write(args.out / "coverage.json", {"status": "DRAFT_ONLY", "releaseAuthorized": False, "nativeReviewPassed": 0,
             "sourceUnits": len(units), "inScopeCount": len(codes), "draftEntries": sum(row["draftEntries"] for row in rows), "coverage": rows})
    print(json.dumps({"restoredAlternativeOccurrences": added, "editorialFilled": filled,
                      "editorialCorrected": corrected, "editorialDisputesResolved": resolved, "releaseAuthorized": False}))


if __name__ == "__main__":
    main()
