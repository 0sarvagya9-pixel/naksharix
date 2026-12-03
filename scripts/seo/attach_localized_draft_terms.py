"""Carry forward source-bound localization drafts as private SEO review candidates."""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3

from keyword_inventory import normal_form

SCHEMA = """
CREATE TABLE IF NOT EXISTS localization_draft_keyword (
  inventory_id TEXT NOT NULL,
  locale TEXT NOT NULL,
  topic TEXT NOT NULL,
  source_unit TEXT NOT NULL,
  source_text TEXT NOT NULL,
  source_sha256 TEXT NOT NULL,
  corpus_sha256 TEXT NOT NULL,
  locale_receipt_sha256 TEXT NOT NULL,
  draft_text TEXT NOT NULL,
  normalized TEXT NOT NULL,
  review_status TEXT NOT NULL CHECK (review_status = 'DRAFT_NATIVE_REVIEW_REQUIRED'),
  PRIMARY KEY (inventory_id, locale, topic, source_unit),
  FOREIGN KEY (inventory_id, topic) REFERENCES topic(inventory_id, id),
  FOREIGN KEY (inventory_id, locale) REFERENCES locale(inventory_id, code)
);
CREATE INDEX IF NOT EXISTS localization_draft_by_term ON localization_draft_keyword(inventory_id, locale, normalized);
"""

TOPIC_KINDS = {"calculator", "report", "product", "zodiac-sign", "puja-topic", "seasonal-page", "festival", "dasha-system", "tarot-card"}
DRAFT = "DRAFT_NATIVE_REVIEW_REQUIRED"

def get_source_matches(index, english):
    kind_for_id = {topic["id"]: topic["kind"] for topic in index["topics"]}
    topic_for_label = defaultdict(set)
    for row in index["candidates"]:
        if row["locale"] == "en" and row["kind"] == "canonical":
            topic_for_label[row["text"]].add(row["topic"])
    source_matches = {}
    for key, entry in english.items():
        label = entry["text"]
        if not key.startswith(("public.", "zodiac.")) or len(topic_for_label[label]) != 1:
            continue
        topic = next(iter(topic_for_label[label]))
        if kind_for_id[topic] not in TOPIC_KINDS or (key.startswith("zodiac.") and topic != key.replace("zodiac.", "rashi:")):
            continue
        if entry["reviewStatus"] != "SOURCE" or sha256(label.encode()).hexdigest() != entry["sourceSha256"]:
            raise ValueError(f"Unverified English source unit {key}")
        source_matches[key] = (topic, label, entry["sourceSha256"])
    return source_matches


def editorial_intent_matches(index, english, source_corpus, expected_digest):
    units = source_corpus["units"]
    packed = json.dumps(units, ensure_ascii=False, separators=(",", ":")).encode()
    if sha256(packed).hexdigest() != expected_digest or source_corpus["corpusSha256"] != expected_digest:
        raise ValueError("Authored source units do not match the language corpus")
    targets = defaultdict(set)
    for row in index["candidates"]:
        if row["locale"] == "en" and row["kind"] in {"question", "intent_phrase"}:
            targets[(row["evidence"], row.get("sourceSpelling", row["text"]))].add(row["topic"])
    live_passages = {(row["topic"], row["text"]) for row in index.get("answerPlacements", []) if row["locale"] == "en"}
    matches = {}
    for unit in units:
        key = unit["id"]
        if not key.startswith("authored."):
            continue
        file = unit["sourceRef"].rsplit(":", 1)[0]
        label = unit["source"]
        topics = targets.get((file, label), set())
        if len(topics) != 1 or file not in index["sourceDigests"]:
            continue
        # Other paragraphs can change without invalidating this exact, source-bound heading.
        # Unrendered research phrases retain their existing whole-file evidence requirement.
        if (index["sourceDigests"][file] != source_corpus["sourceHashes"].get(file)
                and (next(iter(topics)), label) not in live_passages):
            continue
        digest = sha256(label.encode()).hexdigest()
        row = english.get(key)
        if (unit["sourceSha256"] != digest or not row or row.get("sourceSha256") != digest
                or row.get("text") != label or row.get("reviewStatus") != "SOURCE"):
            raise ValueError(f"Unverified English editorial source unit {key}")
        matches[key] = (next(iter(topics)), label, digest)
    return matches

def get_draft_rows(corpus, locales, matches, corpus_sha, accepted_terms):
    pending = []
    rejected = Counter()
    for locale in locales:
        if locale == "en":
            continue
        raw = (corpus / f"{locale}.json").read_bytes()
        packet = json.loads(raw)
        if (packet["locale"] != locale or packet["corpusSha256"] != corpus_sha or packet["releaseAuthorized"] is not False):
            raise ValueError(f"Invalid locale receipt for {locale}")
        receipt_sha = sha256(raw).hexdigest()
        for source_unit, (topic, label, source_sha) in matches.items():
            row = packet["entries"].get(source_unit)
            if not row:
                rejected["missing_draft"] += 1
                continue
            if row["sourceSha256"] != source_sha:
                rejected["source_digest_mismatch"] += 1
                continue
            if source_unit in packet["conflicts"]:
                rejected["unresolved_variant_conflict"] += 1
                continue
            if row["reviewStatus"] != DRAFT:
                rejected["unexpected_review_status"] += 1
                continue
            text = row["text"]
            normalized = normal_form(text)
            if len(text) > 120 or re.search(r"[\x00-\x1f\x7f]", text) or sum(c.isalpha() for c in normalized) < 2:
                rejected["invalid_keyword_shape"] += 1
                continue
            if normalized == normal_form(label):
                rejected["same_as_english_label"] += 1
                continue
            if (locale, normalized) in accepted_terms:
                rejected["already_in_source_candidate_inventory"] += 1
                continue
            pending.append((locale, topic, source_unit, label, source_sha, corpus_sha, receipt_sha, text, normalized, DRAFT))
    topics_for_key = defaultdict(set)
    for locale, topic, _, _, _, _, _, _, normalized, _ in pending:
        topics_for_key[(locale, normalized)].add(topic)
    accepted = []
    for row in pending:
        if len(topics_for_key[(row[0], row[8])]) > 1:
            rejected["different_topics_collapsed_to_same_draft"] += 1
        else:
            accepted.append(row)
    return accepted, rejected

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("source_index", "corpus", "database", "coverage"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--source-corpus", type=Path, help="Exact source-unit manifest for editorial intent phrases")
    args = parser.parse_args()
    source_index = json.loads(args.source_index.read_text(encoding="utf-8"))
    coverage = json.loads(args.coverage.read_text(encoding="utf-8"))
    inventory = coverage["inventory"]
    corpus_en = json.loads((args.corpus / "en.json").read_text(encoding="utf-8"))
    corpus_coverage_raw = (args.corpus / "coverage.json").read_bytes()
    corpus_coverage = json.loads(corpus_coverage_raw)
    if corpus_en["releaseAuthorized"] is not False or corpus_coverage["status"] != "DRAFT_ONLY":
        raise ValueError("Expected a DRAFT_ONLY localization corpus")
    matches = get_source_matches(source_index, corpus_en["entries"])
    if args.source_corpus:
        matches.update(editorial_intent_matches(
            source_index, corpus_en["entries"], json.loads(args.source_corpus.read_text(encoding="utf-8")),
            corpus_en["corpusSha256"],
        ))
    with sqlite3.connect(args.database) as db:
        db.execute("PRAGMA foreign_keys = ON")
        scopes = [row[0] for row in db.execute("SELECT code FROM locale WHERE inventory_id = ?", (inventory,))]
        index_digest = sha256(json.dumps(source_index, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
        if index_digest != inventory or not scopes:
            raise ValueError("Source index, coverage and database must identify the same inventory")
        accepted_terms = set(db.execute("SELECT locale, normalized FROM keyword WHERE inventory_id = ?", (inventory,)))
        rows, rejected = get_draft_rows(args.corpus, scopes, matches, corpus_en["corpusSha256"], accepted_terms)
        db.executescript("BEGIN IMMEDIATE;\n" + SCHEMA)
        previous = {row[1:] for row in db.execute(
            "SELECT * FROM localization_draft_keyword WHERE inventory_id=?", (inventory,)
        )}
        if previous and previous != set(rows):
            raise ValueError("Use a fresh private snapshot for a different localization receipt")
        if not previous:
            db.executemany(
                "INSERT INTO localization_draft_keyword VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                ((inventory, *row) for row in rows),
            )
        if db.execute("PRAGMA integrity_check").fetchone() != ("ok",) or db.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("Combined SEO inventory failed integrity verification")
    locale_counts = Counter(row[0] for row in rows)
    coverage["sourceBoundLocalizationDrafts"] = {
        "reviewStatus": DRAFT,
        "sourceCorpusSha256": corpus_en["corpusSha256"],
        "corpusCoverageSha256": sha256(corpus_coverage_raw).hexdigest(),
        "reviewRows": len(rows),
        "uniqueLocaleDraftTerms": len({(row[0], row[8]) for row in rows}),
        "localesWithReviewRows": len(locale_counts),
        "eligibleEnglishSourceUnits": len(matches),
        "editorialIntentDraftRows": sum(row[2].startswith("authored.") for row in rows),
        "editorialIntentDraftLocales": len({row[0] for row in rows if row[2].startswith("authored.")}),
        "distinctTopicsWithReviewRows": len({row[1] for row in rows}),
        "independentNativeReviewPasses": 0,
        "indexableTargetsFromDrafts": 0,
        "triageOutcomes": dict(sorted(rejected.items())),
        "reviewRowsByLocale": dict(sorted(locale_counts.items())),
        "scope": "Exact English label and source hash reuse from the recovered DRAFT_ONLY corpus. Rows are reserved for independent language and intent review.",
    }
    args.coverage.write_text(json.dumps(coverage, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in coverage["sourceBoundLocalizationDrafts"].items() if k != "reviewRowsByLocale"}))

if __name__ == "__main__":
    main()
