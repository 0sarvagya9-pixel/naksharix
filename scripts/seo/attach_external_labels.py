"""Add externally attested entity labels to the private SEO language-review database."""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3

from keyword_inventory import normal_form

SCHEMA = """
CREATE TABLE external_entity_label (
  inventory_id TEXT NOT NULL,
  locale TEXT NOT NULL,
  topic TEXT NOT NULL,
  external_entity TEXT NOT NULL,
  external_revision INTEGER NOT NULL CHECK (external_revision > 0),
  provenance_url TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('canonical','external_alias','external_sitelink_title','synonym','alternate_spelling','transliteration','script_variant')),
  display_text TEXT NOT NULL,
  normalized TEXT NOT NULL,
  evidence_license TEXT NOT NULL DEFAULT 'CC0-1.0',
  receipt_sha256 TEXT NOT NULL,
  shared_with_source_candidate INTEGER NOT NULL,
  shared_with_localization_draft INTEGER NOT NULL,
  norm_shared_by_topics INTEGER NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'EXTERNAL_LABEL_UNREVIEWED',
  PRIMARY KEY (inventory_id, locale, topic, kind, external_entity, external_revision, display_text),
  FOREIGN KEY (inventory_id, locale) REFERENCES locale(inventory_id, code),
  FOREIGN KEY (inventory_id, topic) REFERENCES topic(inventory_id, id)
);
CREATE INDEX external_entity_label_normalized ON external_entity_label (inventory_id, locale, normalized);
"""
LABEL_KINDS = {"canonical", "external_alias", "external_sitelink_title", "synonym", "alternate_spelling", "transliteration", "script_variant"}

def records(path):
    lines = path.read_bytes()
    try:
        result = json.loads(lines)
    except json.JSONDecodeError:
        result = [json.loads(line) for line in lines.splitlines() if line.strip()]
    if isinstance(result, dict) and "rows" in result:
        result = result["rows"]
    if isinstance(result, dict):
        result = [result]
    if not isinstance(result, list):
        raise ValueError("Expected Wikidata label records")
    return result, sha256(lines).hexdigest()

def validated_rows(input_rows, locales, topics):
    rejected = Counter()
    rows = {}
    for row in input_rows:
        if not isinstance(row, dict):
            rejected["invalid_row"] += 1
            continue
        topic, locale, text = [row.get(key) for key in ("topic", "locale", "text")]
        kind, uri = row.get("kind"), row.get("evidence")
        entity_id, revision = row.get("externalEntityId"), row.get("revision")
        if (not all(isinstance(item, str) for item in (topic, locale, kind, uri))
                or topic not in topics or locale not in locales or kind not in LABEL_KINDS):
            rejected["unresolved_topic_locale_or_kind"] += 1
            continue
        if not isinstance(entity_id, str) or not re.fullmatch(r"Q[1-9][0-9]*", entity_id) or type(revision) is not int or revision <= 0:
            rejected["invalid_entity_revision"] += 1
            continue
        if uri not in {f"https://www.wikidata.org/wiki/{entity_id}", f"https://www.wikidata.org/entity/{entity_id}",
                       f"https://www.wikidata.org/w/index.php?title={entity_id}&oldid={revision}"}:
            rejected["unresolved_wikidata_provenance"] += 1
            continue
        if kind == "external_sitelink_title":
            if (not re.fullmatch(r"[a-z]{2,3}", locale) or row.get("sourceSite") != locale + "wiki"
                    or uri != f"https://www.wikidata.org/w/index.php?title={entity_id}&oldid={revision}"):
                rejected["unverified_language_specific_sitelink"] += 1
                continue
        if not isinstance(text, str) or len(text) > 180 or re.search(r"[\x00-\x1f\x7f]", text):
            rejected["invalid_text_shape"] += 1
            continue
        normalized = normal_form(text)
        if not any(char.isalpha() for char in normalized):
            rejected["insufficient_letter_content"] += 1
            continue
        value = (locale, topic, entity_id, revision, uri, kind, text, normalized)
        identity = (locale, topic, entity_id, revision, kind, text)
        if identity in rows:
            rejected["repeated_observation"] += 1
        else:
            rows[identity] = value
    return list(rows.values()), rejected

def optional_table(db, name):
    return db.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", (name,)).fetchone()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("labels", "database", "coverage"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    coverage = json.loads(args.coverage.read_text(encoding="utf-8"))
    inventory = coverage["inventory"]
    input_rows, receipt = records(args.labels)
    with sqlite3.connect(args.database) as db:
        db.execute("PRAGMA foreign_keys = ON")
        locales = {row[0] for row in db.execute("SELECT code FROM locale WHERE inventory_id = ?", (inventory,))}
        topics = {row[0] for row in db.execute("SELECT id FROM topic WHERE inventory_id = ?", (inventory,))}
        before = set(db.execute("SELECT locale, normalized FROM keyword WHERE inventory_id = ?", (inventory,)))
        drafts = (set(db.execute("SELECT locale, normalized FROM localization_draft_keyword WHERE inventory_id = ?", (inventory,)))
                  if optional_table(db, "localization_draft_keyword") else set())
        values, rejected = validated_rows(input_rows, locales, topics)
        topic_collisions = defaultdict(set)
        for locale, topic, *_, norm in values:
            topic_collisions[(locale, norm)].add(topic)
        db.executescript("BEGIN IMMEDIATE;\n" + SCHEMA)
        db.executemany(
            "INSERT INTO external_entity_label VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CC0-1.0', ?, ?, ?, ?, 'EXTERNAL_LABEL_UNREVIEWED')",
            ((inventory, *row, receipt, int((row[0], row[7]) in before), int((row[0], row[7]) in drafts),
              int(len(topic_collisions[(row[0], row[7])]) > 1)) for row in values),
        )
        if db.execute("PRAGMA integrity_check").fetchone() != ("ok",) or db.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("External-label inventory failed integrity")
    names = set(topic_collisions)
    coverage["externalLabelEvidence"] = {
        "source": "Wikidata labels, aliases and directly attested language-specific article titles",
        "license": "CC0-1.0",
        "receiptSha256": receipt,
        "reviewStatus": "EXTERNAL_LABEL_UNREVIEWED",
        "sourceObservations": len(input_rows),
        "admittedObservations": len(values),
        "uniqueLocaleTerms": len(names),
        "uniqueLocaleTermsMatchingSourceCandidates": len(names & before),
        "uniqueLocaleTermsMatchingLocalizationDrafts": len(names & drafts),
        "localeTermsWithMultipleTopicAssociations": sum(len(mapping) > 1 for mapping in topic_collisions.values()),
        "distinctTopics": len({row[1] for row in values}),
        "nativeReviewPasses": 0,
        "publicTargetMappings": 0,
        "filterOutcomes": dict(rejected),
        "observationsByKind": dict(Counter(row[5] for row in values)),
        "observationsByLocale": dict(sorted(Counter(row[0] for row in values).items())),
        "uniqueTermsByLocale": dict(sorted(Counter(locale for locale, _ in names).items())),
    }
    args.coverage.write_text(json.dumps(coverage, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in coverage["externalLabelEvidence"].items() if not k.endswith("ByLocale")}, ensure_ascii=False))

if __name__ == "__main__":
    main()
