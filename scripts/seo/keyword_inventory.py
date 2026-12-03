"""Versioned SQLite inventory for source-backed NAKSHARIX SEO candidates."""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import sys
import unicodedata
from urllib.parse import urlsplit


SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY, baseline_commit TEXT NOT NULL, source_digests TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS locale (
    inventory_id TEXT NOT NULL REFERENCES inventory(id), code TEXT NOT NULL,
    name TEXT NOT NULL, direction TEXT NOT NULL,
    PRIMARY KEY (inventory_id, code)
);
CREATE TABLE IF NOT EXISTS topic (
    inventory_id TEXT NOT NULL REFERENCES inventory(id), id TEXT NOT NULL,
    kind TEXT NOT NULL, label TEXT NOT NULL, evidence TEXT NOT NULL,
    availability TEXT NOT NULL, attributes TEXT NOT NULL, parent TEXT,
    PRIMARY KEY (inventory_id, id),
    FOREIGN KEY (inventory_id, parent) REFERENCES topic(inventory_id, id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE IF NOT EXISTS target (
    inventory_id TEXT NOT NULL, topic TEXT NOT NULL, locale TEXT NOT NULL, path TEXT NOT NULL,
    PRIMARY KEY (inventory_id, topic, locale),
    FOREIGN KEY (inventory_id, topic) REFERENCES topic(inventory_id, id),
    FOREIGN KEY (inventory_id, locale) REFERENCES locale(inventory_id, code)
);
CREATE TABLE IF NOT EXISTS batch (
    inventory_id TEXT NOT NULL REFERENCES inventory(id), id TEXT NOT NULL,
    label TEXT NOT NULL, last_line INTEGER NOT NULL DEFAULT 0, complete INTEGER NOT NULL DEFAULT 0,
    last_offset INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (inventory_id, id)
);
CREATE TABLE IF NOT EXISTS keyword (
    id INTEGER PRIMARY KEY, inventory_id TEXT NOT NULL, locale TEXT NOT NULL,
    normalized TEXT NOT NULL, display_text TEXT NOT NULL,
    UNIQUE (inventory_id, locale, normalized),
    FOREIGN KEY (inventory_id, locale) REFERENCES locale(inventory_id, code)
);
CREATE TABLE IF NOT EXISTS candidate (
    inventory_id TEXT NOT NULL, batch_id TEXT NOT NULL, row_number INTEGER NOT NULL,
    keyword_id INTEGER NOT NULL REFERENCES keyword(id), topic TEXT NOT NULL,
    kind TEXT NOT NULL, intent TEXT NOT NULL, display_text TEXT NOT NULL, evidence TEXT NOT NULL,
    PRIMARY KEY (inventory_id, batch_id, row_number),
    FOREIGN KEY (inventory_id, batch_id) REFERENCES batch(inventory_id, id),
    FOREIGN KEY (inventory_id, topic) REFERENCES topic(inventory_id, id)
);
CREATE INDEX IF NOT EXISTS candidate_topic ON candidate(inventory_id, topic, keyword_id);
CREATE INDEX IF NOT EXISTS candidate_keyword ON candidate(keyword_id, intent, topic);
CREATE TABLE IF NOT EXISTS search_guide_alias (
    inventory_id TEXT NOT NULL, keyword_id INTEGER NOT NULL REFERENCES keyword(id),
    topic TEXT NOT NULL, page_locale TEXT NOT NULL, path TEXT NOT NULL,
    PRIMARY KEY (inventory_id, keyword_id, path),
    FOREIGN KEY (inventory_id, topic, page_locale) REFERENCES target(inventory_id, topic, locale)
);
CREATE TABLE IF NOT EXISTS search_guide_alias_fragment (
    inventory_id TEXT NOT NULL, keyword_id INTEGER NOT NULL, path TEXT NOT NULL, anchor TEXT NOT NULL, heading TEXT NOT NULL,
    PRIMARY KEY (inventory_id, keyword_id, path),
    FOREIGN KEY (inventory_id, keyword_id, path) REFERENCES search_guide_alias(inventory_id, keyword_id, path)
);
CREATE TABLE IF NOT EXISTS answer_placement (
    inventory_id TEXT NOT NULL, locale TEXT NOT NULL, topic TEXT NOT NULL, keyword_id INTEGER NOT NULL REFERENCES keyword(id),
    path TEXT NOT NULL, anchor TEXT NOT NULL, answer_sha256 TEXT NOT NULL,
    PRIMARY KEY (inventory_id, path, anchor),
    FOREIGN KEY (inventory_id, topic, locale) REFERENCES target(inventory_id, topic, locale)
);
CREATE TABLE IF NOT EXISTS rejection (
    inventory_id TEXT NOT NULL, batch_id TEXT NOT NULL, row_number INTEGER NOT NULL,
    raw_record TEXT NOT NULL, reason TEXT NOT NULL,
    PRIMARY KEY (inventory_id, batch_id, row_number),
    FOREIGN KEY (inventory_id, batch_id) REFERENCES batch(inventory_id, id)
);
"""

KINDS = {
    "canonical", "synonym", "alternate_spelling", "transliteration", "script_variant",
    "question", "intent_phrase", "related", "onsite_alias",
}
INTENTS = {
    "informational", "commercial", "transactional", "navigational", "regional",
    "seasonal", "conversational", "voice",
}
BATCH_SIZE = 1000
COMPUTED_KINDS = {
    "mahadasha", "antardasha", "pratyantardasha", "nakshatra-pada", "horoscope-selector",
    "horoscope-category", "varga-placement", "planetary-placement", "tithi-paksha", "festival-observance",
}


def normal_form(text):
    folded = unicodedata.normalize("NFKC", text).casefold()
    return " ".join("".join(
        char if unicodedata.category(char)[0] in "LMN" or char in "\u200c\u200d" else " "
        for char in folded
    ).split())


def sha256_bytes(value):
    return hashlib.sha256(value).hexdigest()


def sha256_file(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def route_path(value):
    return isinstance(value, str) and bool(re.fullmatch(r"/(?:[a-zA-Z0-9-]+/)*[a-zA-Z0-9-]*", value))


def evidence_is_url(value):
    try:
        url = urlsplit(value)
        return url.scheme == "https" and bool(url.hostname) and url.username is None and url.password is None
    except ValueError:
        return False


def validate(record, locales, topics, source_digests, external):
    if not isinstance(record, dict):
        return "record_not_object", None
    if not all(isinstance(record.get(key), str) for key in ("locale", "topic", "text", "kind", "intent", "evidence")):
        return "missing_or_invalid_fields", None
    locale, topic, value = record["locale"], record["topic"], record["text"]
    if locale not in locales:
        return "locale_out_of_scope", None
    if topic not in topics:
        return "unknown_topic", None
    if external and record["kind"] == "onsite_alias":
        return "requires_application_search_binding", None
    if record["kind"] not in KINDS or record["intent"] not in INTENTS:
        return "invalid_kind_or_intent", None
    if record["evidence"] not in source_digests and not (external and evidence_is_url(record["evidence"])):
        return "unresolved_provenance", None
    if not 2 <= len(value.strip()) <= 250 or re.search(r"[\x00-\x1f\x7f]", value):
        return "invalid_text_length_or_controls", None
    normalized = normal_form(value)
    if sum(char.isalpha() for char in normalized) < 2:
        return "insufficient_letter_content", None
    if locale == "hi" and not any(char.isalpha() and "DEVANAGARI" in unicodedata.name(char, "") for char in value):
        return "missing_hindi_script", None
    if locale == "hinglish" and any(char.isalpha() and "LATIN" not in unicodedata.name(char, "") for char in value):
        return "non_latin_hinglish", None
    if locale != "en" and normalized in topics[topic]["english_sources"]:
        return "same_as_english_source_needs_review", None
    if record["intent"] in {"transactional", "commercial"} and topics[topic]["availability"] in {"held", "private"}:
        return "restricted_topic_commercial_claim", None
    return None, normalized


def prepare_inventory(connection, source):
    if source["version"] != 1:
        raise ValueError("Unsupported source inventory version")
    identity = json.dumps(source, sort_keys=True, separators=(",", ":")).encode()
    inventory_id = sha256_bytes(identity)
    locales = {row["code"]: row for row in source["locales"]}
    topics = {row["id"]: {**row, "english_sources": set()} for row in source["topics"]}
    if len(locales) != len(source["locales"]) or len(topics) != len(source["topics"]):
        raise ValueError("Duplicate source locale or topic identifier")
    if any(row["evidence"] not in source["sourceDigests"] for row in topics.values()):
        raise ValueError("Topic evidence missing from source manifest")
    for entry in source["candidates"]:
        if entry["locale"] == "en" and entry["topic"] in topics:
            topics[entry["topic"]]["english_sources"].add(normal_form(entry["text"]))
    with connection:
        connection.execute("BEGIN IMMEDIATE")
        exists = connection.execute("SELECT 1 FROM inventory WHERE id = ?", (inventory_id,)).fetchone()
        if exists is None:
            connection.execute("INSERT INTO inventory VALUES (?, ?, ?)", (
                inventory_id, source["baselineCommit"], json.dumps(source["sourceDigests"], sort_keys=True),
            ))
            connection.executemany("INSERT INTO locale VALUES (?, ?, ?, ?)", (
                (inventory_id, code, row["name"], row["direction"]) for code, row in locales.items()
            ))
            connection.executemany("INSERT INTO topic VALUES (?, ?, ?, ?, ?, ?, ?, ?)", (
                (inventory_id, key, row["kind"], row["label"], row["evidence"], row["availability"],
                 json.dumps(row.get("attributes", {}), ensure_ascii=False), row.get("parent"))
                for key, row in topics.items()
            ))
            for key, row in topics.items():
                for code, destination in row["targets"].items():
                    if code not in locales or not route_path(destination) or row["availability"] in {"held", "private", "runtime_gated"}:
                        raise ValueError(f"Unsafe SEO target for {key} in {code}")
                    connection.execute("INSERT INTO target VALUES (?, ?, ?, ?)", (inventory_id, key, code, destination))
    return inventory_id, locales, topics


def read_records(file, line_number, offset):
    with file.open("rb") as input_stream:
        input_stream.seek(offset)
        while raw := input_stream.readline():
            line_number += 1
            try:
                record = json.loads(raw)
            except (UnicodeDecodeError, json.JSONDecodeError):
                record = raw.decode("utf-8", errors="replace").rstrip("\r\n")
            yield line_number, input_stream.tell(), record


def ingest(connection, inventory_id, batch_id, label, rows, locales, topics, source_digests, *, external=False):
    # Waiting for the write lock and rereading the cursor inside each transaction
    # makes concurrent reruns of the same batch equivalent to one writer.
    with connection:
        connection.execute("INSERT OR IGNORE INTO batch (inventory_id, id, label) VALUES (?, ?, ?)",
                           (inventory_id, batch_id, label))
    cursor, offset, complete = connection.execute(
        "SELECT last_line, last_offset, complete FROM batch WHERE inventory_id = ? AND id = ?",
        (inventory_id, batch_id),
    ).fetchone()
    if complete:
        return
    pending = []
    for row in rows(cursor, offset):
        pending.append(row)
        if len(pending) == BATCH_SIZE:
            write_chunk(connection, inventory_id, batch_id, pending, locales, topics, source_digests, external)
            pending.clear()
    if pending:
        write_chunk(connection, inventory_id, batch_id, pending, locales, topics, source_digests, external)
    with connection:
        connection.execute("UPDATE batch SET complete = 1 WHERE inventory_id = ? AND id = ?", (inventory_id, batch_id))


def write_chunk(connection, inventory_id, batch_id, rows, locales, topics, source_digests, external):
    with connection:
        connection.execute("BEGIN IMMEDIATE")
        cursor = connection.execute("SELECT last_line FROM batch WHERE inventory_id = ? AND id = ?",
                                    (inventory_id, batch_id)).fetchone()[0]
        for line, _, record in rows:
            if line <= cursor:
                continue
            problem, normalized = validate(record, locales, topics, source_digests, external)
            if problem:
                connection.execute("INSERT INTO rejection VALUES (?, ?, ?, ?, ?)",
                                   (inventory_id, batch_id, line, json.dumps(record, ensure_ascii=False), problem))
                continue
            locale, display = record["locale"], record["text"].strip()
            connection.execute(
                "INSERT INTO keyword (inventory_id, locale, normalized, display_text) VALUES (?, ?, ?, ?) "
                "ON CONFLICT (inventory_id, locale, normalized) DO NOTHING",
                (inventory_id, locale, normalized, display),
            )
            keyword_id = connection.execute(
                "SELECT id FROM keyword WHERE inventory_id = ? AND locale = ? AND normalized = ?",
                (inventory_id, locale, normalized),
            ).fetchone()[0]
            connection.execute("INSERT INTO candidate VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", (
                inventory_id, batch_id, line, keyword_id, record["topic"], record["kind"], record["intent"],
                display, record["evidence"],
            ))
        last_line, last_offset, _ = rows[-1]
        connection.execute(
            "UPDATE batch SET last_line = ?, last_offset = ? WHERE inventory_id = ? AND id = ? AND last_line < ?",
            (last_line, last_offset, inventory_id, batch_id, last_line),
        )


def index_guide_aliases(connection, inventory_id, aliases):
    with connection:
        for row in aliases:
            mapped = connection.execute(
                "SELECT k.id FROM keyword k JOIN candidate c ON c.keyword_id=k.id AND c.inventory_id=k.inventory_id "
                "JOIN target t ON t.inventory_id=c.inventory_id AND t.topic=c.topic "
                "WHERE k.inventory_id=? AND k.locale=? AND k.normalized=? AND c.topic=? AND c.kind='onsite_alias' "
                "AND t.locale=? AND t.path=? LIMIT 1",
                (inventory_id, row["locale"], normal_form(row["text"]), row["topic"], row["pageLocale"], row["path"]),
            ).fetchone()
            if not mapped:
                raise ValueError("Unresolved search guide alias for " + row["text"])
            connection.execute("INSERT OR IGNORE INTO search_guide_alias VALUES (?, ?, ?, ?, ?)",
                               (inventory_id, mapped[0], row["topic"], row["pageLocale"], row["path"]))
            if row.get("anchor"):
                connection.execute("INSERT OR IGNORE INTO search_guide_alias_fragment VALUES (?, ?, ?, ?, ?)",
                                   (inventory_id, mapped[0], row["path"], row["anchor"], row["heading"]))


def index_answers(connection, inventory_id, placements):
    with connection:
        for row in placements:
            keyword = connection.execute(
                "SELECT k.id FROM keyword k JOIN candidate c ON k.id = c.keyword_id "
                "JOIN target t ON t.inventory_id = c.inventory_id AND t.topic = c.topic AND t.locale = k.locale "
                "WHERE k.inventory_id = ? AND k.locale = ? AND k.normalized = ? AND c.topic = ? AND t.path = ? LIMIT 1",
                (inventory_id, row["locale"], normal_form(row["text"]), row["topic"], row["path"]),
            ).fetchone()
            if not keyword or not row["anchor"].startswith("answer-") or not re.fullmatch("[0-9a-f]{64}", row["answerSha256"]):
                raise ValueError("Answer does not resolve to its candidate and page: " + row["path"])
            connection.execute(
                "INSERT OR IGNORE INTO answer_placement VALUES (?, ?, ?, ?, ?, ?, ?)",
                (inventory_id, row["locale"], row["topic"], keyword[0], row["path"], row["anchor"], row["answerSha256"]),
            )


def report(connection, inventory_id, locales, topics, verify):
    def count(sql):
        return connection.execute(sql, (inventory_id,)).fetchone()[0]

    def groups(sql):
        return dict(connection.execute(sql, (inventory_id,)))

    accepted = count("SELECT count(*) FROM candidate WHERE inventory_id = ?")
    rejected = count("SELECT count(*) FROM rejection WHERE inventory_id = ?")
    unique = count("SELECT count(*) FROM keyword WHERE inventory_id = ?")
    per_locale = groups("SELECT locale, count(*) FROM keyword WHERE inventory_id = ? GROUP BY locale")
    covered_topics = groups(
        "SELECT k.locale, count(DISTINCT c.topic) FROM keyword k JOIN candidate c ON c.keyword_id = k.id "
        "WHERE k.inventory_id = ? GROUP BY k.locale"
    )
    mapping = (
        "SELECT k.id, k.locale, k.normalized, c.intent, t.path FROM keyword k "
        "JOIN candidate c ON c.keyword_id = k.id JOIN target t ON t.inventory_id = c.inventory_id "
        "AND t.topic = c.topic AND t.locale = k.locale WHERE k.inventory_id = ? AND c.kind NOT IN ('related','onsite_alias')"
    )
    conflicts = [
        {"locale": locale, "keyword": keyword, "intent": intent, "paths": sorted(paths.split(","))}
        for locale, keyword, intent, paths in connection.execute(
            "SELECT locale, normalized, intent, group_concat(DISTINCT path) FROM (" + mapping + ") "
            "GROUP BY id, intent HAVING count(DISTINCT path) > 1 ORDER BY locale, normalized, intent", (inventory_id,)
        )
    ]
    coverage = [
        {"locale": code, "language": locale["name"], "uniqueCandidates": per_locale.get(code, 0),
         "topicsWithCandidates": covered_topics.get(code, 0)}
        for code, locale in locales.items()
    ]
    integrity = None
    if verify:
        integrity = [row[0] for row in connection.execute("PRAGMA integrity_check")]
        if integrity != ["ok"] or connection.execute("PRAGMA foreign_key_check").fetchone():
            raise RuntimeError("Keyword database failed integrity or foreign-key checks")
    return {
        "inventory": inventory_id,
        "topics": len(topics),
        "topicsByKind": dict(sorted(Counter(row["kind"] for row in topics.values()).items())),
        "topicsByInventoryClass": dict(sorted(Counter(
            row.get("attributes", {}).get("inventoryClass")
            or ("computed_scenario" if row["kind"] in COMPUTED_KINDS else "canonical_source_topic")
            for row in topics.values()
        ).items())),
        "localesInScope": len(locales),
        "localesWithCandidates": sum(row["uniqueCandidates"] > 0 for row in coverage),
        "topicLocalePairsWithCandidates": sum(row["topicsWithCandidates"] for row in coverage),
        "rawCandidates": accepted + rejected,
        "explicitSiteSearchGuideAliases": count("SELECT count(*) FROM search_guide_alias WHERE inventory_id = ?"),
        "sourceAnswerPlacements": count("SELECT count(*) FROM answer_placement WHERE inventory_id = ?"),
        "uniqueKeywordsWithSourceAnswers": count("SELECT count(DISTINCT keyword_id) FROM answer_placement WHERE inventory_id = ?"),
        "structurallyAcceptedRecords": accepted,
        "structurallyAcceptedUniqueLocaleKeywords": unique,
        "duplicateKeywordRecords": accepted - unique,
        "rejectedRecords": rejected,
        "rejectionsByReason": groups("SELECT reason, count(*) FROM rejection WHERE inventory_id = ? GROUP BY reason"),
        "candidateRecordsByKind": groups("SELECT kind, count(*) FROM candidate WHERE inventory_id = ? GROUP BY kind"),
        "candidateRecordsByIntent": groups("SELECT intent, count(*) FROM candidate WHERE inventory_id = ? GROUP BY intent"),
        "independentlyReviewedKeywords": 0,
        "searchDemandMeasurementsInInventory": 0,
        "uniqueCandidateKeywordsWithSourceTargets": count("SELECT count(DISTINCT id) FROM (" + mapping + ")"),
        "uniqueSourcePathsWithMappedCandidates": count("SELECT count(DISTINCT path) FROM (" + mapping + ")"),
        "canonicalSourceTargetPaths": count("SELECT count(DISTINCT path) FROM target WHERE inventory_id = ?"),
        "candidateTargetConflicts": conflicts,
        "coverage": coverage,
        "integrity": integrity,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inventory", type=Path, help="Output of scripts/seo/inventory.mjs")
    parser.add_argument("database", type=Path, help="Persistent SQLite destination")
    parser.add_argument("--candidates", type=Path, action="append", default=[], help="Optional immutable UTF-8 NDJSON input")
    parser.add_argument("--report", type=Path, help="Write the full report to this path")
    parser.add_argument("--verify", action="store_true", help="Check SQLite integrity and foreign keys")
    args = parser.parse_args()
    source = json.loads(args.inventory.read_text(encoding="utf-8"))
    with sqlite3.connect(args.database, timeout=30) as connection:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.executescript(SCHEMA)
        inventory_id, locales, topics = prepare_inventory(connection, source)
        source_rows = lambda cursor, _offset: (
            (number, 0, record) for number, record in enumerate(source["candidates"], start=1) if number > cursor
        )
        ingest(connection, inventory_id, "source", args.inventory.name, source_rows, locales, topics, source["sourceDigests"])
        for file in args.candidates:
            rows = lambda cursor, offset: read_records(file, cursor, offset)
            ingest(connection, inventory_id, "import:" + sha256_file(file), file.name, rows,
                   locales, topics, source["sourceDigests"], external=True)
        index_guide_aliases(connection, inventory_id, source.get("guideAliases", []))
        index_answers(connection, inventory_id, source.get("answerPlacements", []))
        summary = report(connection, inventory_id, locales, topics, args.verify)

    encoded = json.dumps(summary, ensure_ascii=False, indent=2) + "\n"
    if args.report:
        args.report.write_text(encoded, encoding="utf-8")
        print(json.dumps({key: value for key, value in summary.items() if key not in {"coverage", "topicsByKind", "candidateTargetConflicts"}}))
    else:
        sys.stdout.write(encoded)


if __name__ == "__main__":
    main()
