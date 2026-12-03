"""Apply individually examined mobile account wording to a private development corpus."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile
import zipfile


ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / "lib/localization/account-editorial-disputes.json"
EVIDENCE = "evidence/mobile-account-editorial.json"
COVERAGE = "evidence/coverage.json"
MANIFEST = "SHA256SUMS.txt"


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def apply_review(pack, units, decisions):
    changed = {}
    for row in decisions:
        rule = row["locales"].get(pack["locale"])
        if rule is None:
            continue
        uid = row["id"]
        unit = units[uid]
        if (not uid.startswith("mobile.accountExplore.") or unit["source"] != row["source"]
                or unit["sourceSha256"] != row["sourceSha256"] or digest(unit["source"].encode()) != unit["sourceSha256"]):
            raise ValueError("Source changed: " + uid)
        previous = pack["entries"].get(uid)
        dispute = pack["conflicts"].get(uid)
        if (not previous or previous.get("reviewStatus") != "DRAFT_NATIVE_REVIEW_REQUIRED"
                or not dispute or dispute.get("classification") or not dispute.get("existingRetained")):
            raise ValueError("Expected a previously disputed draft: " + uid)
        original = {"selection": previous, "dispute": dispute}
        if (previous["sourceSha256"] != unit["sourceSha256"] or dispute["sourceSha256"] != unit["sourceSha256"]
                or digest(encode(original)) != rule["examinedSha256"]):
            raise ValueError("Unexamined prior version: " + uid)
        changed[uid] = original
        pack["entries"][uid] = {
            "sourceSha256": unit["sourceSha256"], "text": rule["text"],
            "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED",
            "editorialEvidence": "SOURCE_BOUND_MOBILE_ACCOUNT_EDITORIAL",
        }
        del pack["conflicts"][uid]
    return changed


def adjudicate(source, target):
    if source.resolve() == target.resolve():
        raise ValueError("Use a separate destination to keep the inference result intact")
    decisions = json.loads(LEDGER.read_bytes())
    if decisions["releaseAuthorized"] is not False or decisions["schemaVersion"] != 1:
        raise ValueError("Unexpected development ledger")
    edits = {}
    with zipfile.ZipFile(source) as before:
        hashes = dict(line.split("  ", 1)[::-1] for line in before.read(MANIFEST).decode().splitlines())
        if set(before.namelist()) != set(hashes) | {MANIFEST} or len(before.namelist()) != len(hashes) + 1:
            raise ValueError("Archive manifest does not match its entries")

        def verified(name):
            data = before.read(name)
            if digest(data) != hashes[name]:
                raise ValueError("Checksum mismatch: " + name)
            return data

        summary = json.loads(verified(COVERAGE))
        corpus = json.loads(verified("source/corpus.json"))
        units = {u["id"]: u for u in corpus["units"]}
        if summary["releaseAuthorized"] is not False or len(units) != summary["sourceUnits"]:
            raise ValueError("Unexpected corpus scope")
        prior_evidence = json.loads(verified(EVIDENCE)) if EVIDENCE in hashes else None
        rule_digest = digest(LEDGER.read_bytes())
        if prior_evidence and prior_evidence.get("ledgerSha256") != rule_digest:
            raise ValueError("Archive previously edited with a different ledger")
        evidence = {}
        metrics = ("conflicts", "conflictsRequiringReview", "unconflictedDraftEntries", "selectedWithUnresolvedConflicts",
                   "historicalSelectedDraftsRetained", "accountEditorialDisputesResolved")
        for row in summary["coverage"]:
            code = row["locale"]
            if code not in {"fr", "es"}:
                continue
            filename = f"locales/{code}.json"
            pack = json.loads(verified(filename))
            if pack["releaseAuthorized"] is not False or pack["locale"] != code or pack["corpusSha256"] != corpus["corpusSha256"]:
                raise ValueError("Locale belongs to another corpus: " + code)
            if prior_evidence:
                recorded = prior_evidence["examined"][code]
                expected = {r["id"]: r["locales"][code] for r in decisions["decisions"] if code in r["locales"]}
                if set(expected) != set(recorded) or any(uid in pack["conflicts"] or pack["entries"][uid]["text"] != rule["text"]
                        or digest(encode(recorded[uid])) != rule["examinedSha256"] for uid, rule in expected.items()):
                    raise ValueError("Previously applied editorial evidence no longer matches")
                continue
            evidence[code] = apply_review(pack, units, decisions["decisions"])
            count = len(evidence[code])
            row["accountEditorialDisputesResolved"] = count
            row["conflictsRequiringReview"] -= count
            row["conflicts"] = len(pack["conflicts"])
            row["selectedWithUnresolvedConflicts"] = len(pack["entries"].keys() & pack["conflicts"].keys())
            row["unconflictedDraftEntries"] = len(pack["entries"]) - row["selectedWithUnresolvedConflicts"]
            row["historicalSelectedDraftsRetained"] = sum(
                value.get("historicalSelection") == "EXACT_CORPUS_PRIOR_DRAFT_RETAINED_WITH_DISPUTE"
                for value in pack["entries"].values())
            edits[filename] = encode(pack)
        if not prior_evidence:
            if set(evidence) != {"fr", "es"}:
                raise ValueError("Missing mobile target locale")
            for key in metrics:
                summary[key] = sum(row.get(key, 0) for row in summary["coverage"])
            edits[COVERAGE] = encode(summary)
            edits[EVIDENCE] = encode({"ledgerSha256": rule_digest, "corpusSha256": corpus["corpusSha256"],
                                      "nativeReviewPassed": 0, "releaseAuthorized": False, "examined": evidence})
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temp:
            temporary = Path(temp.name)
        try:
            with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as out:
                names = list(hashes) + sorted(edits.keys() - hashes.keys())
                manifest = []
                for name in names:
                    original = verified(name) if name in hashes else None
                    value = edits.get(name, original)
                    out.writestr(zipfile.ZipInfo(name), value, compress_type=zipfile.ZIP_DEFLATED, compresslevel=5)
                    manifest.append(f"{digest(value)}  {name}\n")
                out.writestr(zipfile.ZipInfo(MANIFEST), "".join(manifest), compress_type=zipfile.ZIP_DEFLATED)
            with zipfile.ZipFile(temporary) as check:
                if check.testzip() is not None:
                    raise ValueError("Output readback failed")
            os.replace(temporary, target)
        finally:
            temporary.unlink(missing_ok=True)
    return {"resolved": summary["accountEditorialDisputesResolved"], "remainingConflicts": summary["conflicts"],
            "selected": summary["draftEntries"], "nativeReviewPassed": summary["nativeReviewPassed"]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inference_zip", type=Path)
    parser.add_argument("output_zip", type=Path)
    args = parser.parse_args()
    print(json.dumps(adjudicate(args.inference_zip, args.output_zip)))
