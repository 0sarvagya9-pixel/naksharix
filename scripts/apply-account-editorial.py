"""Apply individually examined mobile account wording to a private development corpus."""
import argparse
import json
from pathlib import Path
from localization_private_archive import digest, encode, rewrite


ROOT = Path(__file__).resolve().parents[1]
LEDGER = ROOT / "lib/localization/account-editorial-disputes.json"
EVIDENCE = "evidence/mobile-account-editorial.json"
COVERAGE = "evidence/coverage.json"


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
    decisions = json.loads(LEDGER.read_bytes())
    if decisions["releaseAuthorized"] is not False or decisions["schemaVersion"] != 1:
        raise ValueError("Unexpected development ledger")
    languages = {lang for row in decisions["decisions"] for lang in row["locales"]}

    def edit(verified, names):
        edits = {}
        summary = json.loads(verified(COVERAGE))
        corpus = json.loads(verified("source/corpus.json"))
        units = {u["id"]: u for u in corpus["units"]}
        serialized_units = json.dumps(corpus["units"], ensure_ascii=False, separators=(",", ":")).encode()
        if (summary["releaseAuthorized"] is not False or len(units) != summary["sourceUnits"]
                or digest(serialized_units) != corpus["corpusSha256"]):
            raise ValueError("Unexpected corpus scope")
        prior_evidence = json.loads(verified(EVIDENCE)) if EVIDENCE in names else None
        rule_digest = digest(LEDGER.read_bytes())
        if prior_evidence and prior_evidence.get("ledgerSha256") != rule_digest:
            raise ValueError("Archive previously edited with a different ledger")
        evidence = {}
        metrics = ("conflicts", "conflictsRequiringReview", "unconflictedDraftEntries", "selectedWithUnresolvedConflicts",
                   "historicalSelectedDraftsRetained", "accountEditorialDisputesResolved")
        for row in summary["coverage"]:
            code = row["locale"]
            if code not in languages:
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
            if set(evidence) != languages:
                raise ValueError("Missing mobile target locale")
            for key in metrics:
                summary[key] = sum(row.get(key, 0) for row in summary["coverage"])
            edits[COVERAGE] = encode(summary)
            edits[EVIDENCE] = encode({"ledgerSha256": rule_digest, "corpusSha256": corpus["corpusSha256"],
                                      "nativeReviewPassed": 0, "releaseAuthorized": False, "examined": evidence})
        return edits, {"resolved": summary["accountEditorialDisputesResolved"], "remainingConflicts": summary["conflicts"],
                    "selected": summary["draftEntries"], "nativeReviewPassed": summary["nativeReviewPassed"]}

    return rewrite(source, target, edit)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inference_zip", type=Path)
    parser.add_argument("output_zip", type=Path)
    args = parser.parse_args()
    print(json.dumps(adjudicate(args.inference_zip, args.output_zip)))
