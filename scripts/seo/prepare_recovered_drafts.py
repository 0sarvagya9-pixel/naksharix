"""Adapt recovered public draft packs for the private SEO review importer.
No translation generation, native approval, publication or live database writes.
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import tempfile
import unicodedata


def digest(raw):
    return sha256(raw).hexdigest()


def load(path):
    return json.loads(path.read_bytes())


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def prepare(corpus_path, packs, holds_path, expected_holds_sha, output):
    if output.exists():
        raise ValueError("Output must be a new private directory")
    corpus = load(corpus_path)
    units = corpus["units"]
    source_sha = digest(json.dumps(units, ensure_ascii=False, separators=(",", ":")).encode())
    by_id = {u["id"]: u for u in units}
    if (corpus["schemaVersion"] != 1 or source_sha != corpus["corpusSha256"] or len(by_id) != len(units)
            or any(digest(u["source"].encode()) != u["sourceSha256"] for u in units)):
        raise ValueError("Invalid source corpus")
    locales = corpus["targetLocales"]
    if len(set(locales)) != len(locales) or "en" not in locales or any(not re.fullmatch(r"[A-Za-z0-9-]+", x) for x in locales):
        raise ValueError("Invalid locale scope")
    held_raw = holds_path.read_bytes()
    if digest(held_raw) != expected_holds_sha:
        raise ValueError("Conflict ledger checksum mismatch")
    held = json.loads(held_raw)
    if held["releaseAuthorized"] is not False:
        raise ValueError("Conflict ledger must remain held")
    def read_pairs(field, required=False):
        pairs = held[field] if required else held.get(field, [])
        if not isinstance(pairs, list):
            raise ValueError("Invalid conflict pair list")
        result = set()
        for pair in pairs:
            if (not isinstance(pair, list) or len(pair) != 2 or
                    not all(isinstance(value, str) for value in pair) or
                    pair[0] not in locales or pair[0] == "en" or pair[1] not in by_id):
                raise ValueError("Unknown conflict pair")
            if tuple(pair) in result:
                raise ValueError("Duplicate conflict pair")
            result.add(tuple(pair))
        return result

    holds = read_pairs("holdPairs", required=True)
    missing_holds = read_pairs("missingConflictPairs")
    if holds & missing_holds:
        raise ValueError("Overlapping present and missing conflict pairs")
    missing_by_locale = {}
    for locale, key in sorted(missing_holds):
        missing_by_locale.setdefault(locale, []).append(key)
    cov = load(packs / "coverage.json")
    if cov["releaseAuthorized"] is not False or cov["corpusSha256"] != source_sha or cov["localeCount"] != len(locales):
        raise ValueError("Invalid coverage receipt")
    counts = {row["locale"]: row for row in cov["summaries"]}
    if len(counts) != len(cov["summaries"]) or set(counts) != set(locales):
        raise ValueError("Coverage locale mismatch")
    totals = Counter()
    manifest = []
    encountered_holds = set()
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="private-seo-draft-", dir=output.parent) as scratch:
        temp = Path(scratch) / "prepared"
        temp.mkdir()
        for locale in locales:
            raw = (packs / (locale + ".json")).read_bytes()
            packet = json.loads(raw)
            entries = packet["entries"]
            if (packet["schemaVersion"] != 1 or packet["locale"] != locale or packet["corpusSha256"] != source_sha
                    or packet["releaseAuthorized"] is not False or counts[locale]["draftUnits"] != len(entries)
                    or counts[locale]["missing"] != len(units) - len(entries)
                    or packet["complete"] is not (len(entries) == len(units))):
                raise ValueError("Invalid locale receipt: " + locale)
            if locale == "en" and set(entries) != set(by_id):
                raise ValueError("Incomplete English source")
            prepared = {}
            conflicts = {}
            for key in missing_by_locale.get(locale, []):
                if key in entries:
                    raise ValueError("Missing conflict ledger references a present entry")
                conflicts[key] = {"reason": "RECOVERY_MISSING_CONFLICT_HOLD"}
                totals["missingConflictHolds"] += 1
            for key, row in entries.items():
                unit = by_id.get(key)
                text = row["text"]
                if (not unit or row["sourceSha256"] != unit["sourceSha256"] or not isinstance(text, str)
                        or not text.strip() or row["reviewStatus"] != ("SOURCE" if locale == "en" else "DRAFT_REVIEW_REQUIRED")):
                    raise ValueError("Invalid source-bound entry: " + locale + "/" + key)
                totals["inputEntries"] += 1
                if locale == "en":
                    if text != unit["source"]:
                        raise ValueError("English source changed")
                    totals["sourceEntries"] += 1
                else:
                    pair = (locale, key)
                    if pair in holds:
                        encountered_holds.add(pair)
                        conflicts[key] = {"reason": "RECOVERY_CONFLICT_HOLD"}
                        totals["knownConflictHolds"] += 1
                    elif unicodedata.normalize("NFKC", text).strip().casefold() == unicodedata.normalize("NFKC", unit["source"]).strip().casefold():
                        conflicts[key] = {"reason": "UNCHANGED_SOURCE_NOT_A_TRANSLATION"}
                        totals["unchangedSourceHolds"] += 1
                    else:
                        totals["sourceBoundDraftsNotHeld"] += 1
                prepared[key] = {"text": text, "sourceSha256": row["sourceSha256"], "reviewStatus": "SOURCE" if locale == "en" else "DRAFT_NATIVE_REVIEW_REQUIRED"}
            write(temp / (locale + ".json"), {"schemaVersion": 1, "locale": locale, "corpusSha256": source_sha,
                "entries": prepared, "conflicts": conflicts, "releaseAuthorized": False, "inputReceiptSha256": digest(raw)})
            manifest.append({"locale": locale, "entries": len(entries), "holds": len(conflicts),
                             "inputSha256": digest(raw), "outputSha256": digest((temp / (locale + ".json")).read_bytes())})
        if encountered_holds != holds:
            raise ValueError("Conflict ledger references missing entries")
        result = {"status": "DRAFT_ONLY", "releaseAuthorized": False, "nativeReviewPassed": 0,
                  "corpusSha256": source_sha, "conflictLedgerSha256": expected_holds_sha,
                  "inputCoverageSha256": digest((packs / "coverage.json").read_bytes()),
                  "sourceUnits": len(units), "localeCount": len(locales), "totals": dict(totals), "receipts": manifest}
        write(temp / "coverage.json", result)
        temp.rename(output)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("corpus", type=Path)
    parser.add_argument("packs", type=Path)
    parser.add_argument("holds", type=Path)
    parser.add_argument("holds_sha256")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = prepare(args.corpus, args.packs, args.holds, args.holds_sha256, args.output)
    print(json.dumps({k: v for k, v in result.items() if k != "receipts"}))
