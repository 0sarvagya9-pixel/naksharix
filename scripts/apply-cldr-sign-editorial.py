"""Resolve attested sign-name disputes and retain their complete prior state in the private ZIP."""
import argparse
import json
from pathlib import Path
import runpy

from localization_private_archive import digest, encode, rewrite

EVIDENCE = "evidence/cldr-sign-editorial.json"
COVERAGE = "evidence/coverage.json"
signs = runpy.run_path(str(Path(__file__).with_name("localization-cldr-sign-adjudication.py")))


def adjudicate(source, cldr, target):
    def edit(verified, names):
        corpus = json.loads(verified("source/corpus.json"))
        summary = json.loads(verified(COVERAGE))
        raw = json.dumps(corpus["units"], ensure_ascii=False, separators=(",", ":")).encode()
        if (summary["releaseAuthorized"] is not False or digest(raw) != corpus["corpusSha256"]
                or len(corpus["units"]) != summary["sourceUnits"]):
            raise ValueError("Invalid development corpus")
        units = {unit["id"]: unit for unit in corpus["units"]}
        labels = signs["load_labels"](cldr, corpus["targetLocales"])
        previous = json.loads(verified(EVIDENCE)) if EVIDENCE in names else {}
        if previous and (previous["corpusSha256"] != corpus["corpusSha256"] or previous["releaseAuthorized"] is not False):
            raise ValueError("Prior sign decisions belong to another source")
        evidence = {}
        edits = {}
        metrics = ("draftEntries", "recovered", "missing", "conflicts", "conflictsRequiringReview",
                   "unconflictedDraftEntries", "selectedWithUnresolvedConflicts", "missingWithConflicts",
                   "missingWithoutConflicts", "historicalSelectedDraftsRetained", "cldrSignDisputesResolved",
                   "cldrSignMissingFilled")
        for row in summary["coverage"]:
            code = row["locale"]
            if code not in labels:
                continue
            filename = f"locales/{code}.json"
            pack = json.loads(verified(filename))
            if pack["locale"] != code or pack["corpusSha256"] != corpus["corpusSha256"] or pack["releaseAuthorized"] is not False:
                raise ValueError("Sign labels belong to another locale or corpus: " + code)
            for uid, decision in previous.get("examined", {}).get(code, {}).items():
                selected = pack["entries"].get(uid)
                if uid in pack["conflicts"] or not selected or selected["text"] != decision["acceptedText"]:
                    raise ValueError("Previously adjudicated label changed: " + uid)
            prior_count = len(pack["entries"])
            decisions = signs["apply"](pack, units, labels[code])
            if not decisions:
                continue
            if previous:
                raise ValueError("Archive changed after the prior sign adjudication")
            for uid, decision in decisions.items():
                decision["acceptedText"] = pack["entries"][uid]["text"]
            filled = len(pack["entries"]) - prior_count
            evidence[code] = decisions
            row["cldrSignDisputesResolved"] = len(decisions)
            row["cldrSignMissingFilled"] = filled
            row["recovered"] += filled
            row["draftEntries"] = len(pack["entries"])
            row["missing"] = len(pack["missingIds"])
            row["conflicts"] = len(pack["conflicts"])
            row["conflictsRequiringReview"] = row["conflicts"] - row["confirmedCanonicalPlaceholderConflicts"]
            row["selectedWithUnresolvedConflicts"] = len(pack["conflicts"].keys() & pack["entries"].keys())
            row["unconflictedDraftEntries"] = row["draftEntries"] - row["selectedWithUnresolvedConflicts"]
            row["missingWithConflicts"] = row["conflicts"] - row["selectedWithUnresolvedConflicts"]
            row["missingWithoutConflicts"] = row["missing"] - row["missingWithConflicts"]
            row["historicalSelectedDraftsRetained"] = sum(
                item.get("historicalSelection") == "EXACT_CORPUS_PRIOR_DRAFT_RETAINED_WITH_DISPUTE"
                for item in pack["entries"].values())
            edits[filename] = encode(pack)
        if not previous:
            for key in metrics:
                # The global ledger historically stores recovered as a per-locale field only.
                if key == "recovered" and key not in summary:
                    continue
                summary[key] = sum(row.get(key, 0) for row in summary["coverage"])
            edits[COVERAGE] = encode(summary)
            edits[EVIDENCE] = encode({"corpusSha256": corpus["corpusSha256"], "nativeReviewPassed": 0,
                                      "releaseAuthorized": False, "examined": evidence})
        receipt = {k: summary[k] for k in ("cldrSignDisputesResolved", "cldrSignMissingFilled", "conflicts", "draftEntries", "missing")}
        return edits, receipt

    return rewrite(source, target, edit)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("private_zip", type=Path)
    cli.add_argument("cldr_zip", type=Path)
    cli.add_argument("output_zip", type=Path)
    args = cli.parse_args()
    print(json.dumps(adjudicate(args.private_zip, args.cldr_zip, args.output_zip)))
