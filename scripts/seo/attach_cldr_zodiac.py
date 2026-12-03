"""Attach directly attested CLDR zodiac and related lunar-phase short names to a private research inventory."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sqlite3
from xml.etree import ElementTree
from zipfile import ZipFile

from keyword_inventory import normal_form


ARCHIVE = "https://www.unicode.org/Public/cldr/48/core.zip"
ARCHIVE_SHA256 = "06c7c698d6fd8d67cefac15a0206b0109b00e0ef1636f86f84449fa959561f74"
SIGNS = dict(zip("♈♉♊♋♌♍♎♏♐♑♒♓", (
    "aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra", "scorpio",
    "sagittarius", "capricorn", "aquarius", "pisces",
), strict=True))

ZODIAC_TOPICS = {glyph: f"rashi:{slug}" for glyph, slug in SIGNS.items()}
# The festival guide connects these tithis to lunar-phase observances. The
# physical phase is related vocabulary, not an interchangeable ritual name.
LUNAR_PHASE_TOPICS = {"🌑": "tithi:amavasya", "🌕": "tithi:purnima"}

SCHEMA = """
CREATE TABLE IF NOT EXISTS cldr_zodiac_source (
  archive_sha256 TEXT PRIMARY KEY,
  archive_url TEXT NOT NULL,
  license_text TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cldr_zodiac_label (
  inventory_id TEXT NOT NULL,
  locale TEXT NOT NULL,
  topic TEXT NOT NULL,
  glyph TEXT NOT NULL,
  display_text TEXT NOT NULL,
  normalized TEXT NOT NULL,
  archive_sha256 TEXT NOT NULL REFERENCES cldr_zodiac_source,
  xml_member TEXT NOT NULL,
  xml_sha256 TEXT NOT NULL,
  review_status TEXT NOT NULL CHECK (review_status = 'EXTERNAL_LABEL_UNREVIEWED'),
  PRIMARY KEY (inventory_id, archive_sha256, locale, topic),
  FOREIGN KEY (inventory_id, locale) REFERENCES locale(inventory_id, code),
  FOREIGN KEY (inventory_id, topic) REFERENCES topic(inventory_id, id)
);
CREATE INDEX IF NOT EXISTS cldr_zodiac_term ON cldr_zodiac_label(inventory_id, locale, normalized);
CREATE TABLE IF NOT EXISTS cldr_related_phase_label (
  inventory_id TEXT NOT NULL,
  locale TEXT NOT NULL,
  related_tithi TEXT NOT NULL,
  glyph TEXT NOT NULL CHECK (glyph IN ('🌑','🌕')),
  display_text TEXT NOT NULL,
  normalized TEXT NOT NULL,
  archive_sha256 TEXT NOT NULL REFERENCES cldr_zodiac_source,
  xml_member TEXT NOT NULL,
  xml_sha256 TEXT NOT NULL,
  PRIMARY KEY (inventory_id, archive_sha256, locale, related_tithi),
  FOREIGN KEY (inventory_id, locale) REFERENCES locale(inventory_id, code),
  FOREIGN KEY (inventory_id, related_tithi) REFERENCES topic(inventory_id, id)
);
"""


def direct_names(xml, topics=ZODIAC_TOPICS):
    names = {}
    for annotation in ElementTree.fromstring(xml).findall('./annotations/annotation[@type="tts"]'):
        sign = annotation.get("cp")
        if sign not in topics or annotation.get("alt") or annotation.get("draft", "approved") != "approved":
            continue
        value = (annotation.text or "").strip()
        if value in {"↑↑↑", "∅∅∅"} or not any(c.isalpha() for c in value):
            continue
        if sign in names:
            raise ValueError(f"Multiple default CLDR short names for {sign}")
        names[sign] = value
    return names


def collect(archive, locales, topics=ZODIAC_TOPICS):
    members = set(archive.namelist())
    likely = ElementTree.fromstring(archive.read("common/supplemental/likelySubtags.xml"))
    simplified = likely.find('.//likelySubtag[@from="zh"]').get("to")
    if not simplified.startswith("zh_Hans_"):
        raise ValueError("Could not verify the script of the CLDR zh locale")
    rows = []
    for locale in locales:
        cldr_locale = "zh" if locale == "zh-Hans" else locale.replace("-", "_")
        member = f"common/annotations/{cldr_locale}.xml"
        if member not in members:
            continue
        xml = archive.read(member)
        xml_hash = sha256(xml).hexdigest()
        for glyph, name in direct_names(xml, topics).items():
            rows.append((locale, topics[glyph], glyph, name, normal_form(name), member, xml_hash))
    return rows


def attach(database, coverage, source, license_file):
    if sha256(source.read_bytes()).hexdigest() != ARCHIVE_SHA256:
        raise ValueError("CLDR source differs from the pinned release")
    report = json.loads(coverage.read_text(encoding="utf-8"))
    inventory = report["inventory"]
    with sqlite3.connect(f"{database.resolve().as_uri()}?mode=rw", uri=True, timeout=30) as db:
        db.execute("PRAGMA foreign_keys = ON")
        locales = [row[0] for row in db.execute("SELECT code FROM locale WHERE inventory_id=? ORDER BY code", (inventory,))]
        if not locales:
            raise ValueError("Coverage and SQLite inventory do not match")
        with ZipFile(source) as z:
            rows = collect(z, locales)
            phases = collect(z, locales, LUNAR_PHASE_TOPICS)
            license_text = z.read("LICENSE").decode("utf-8")
        if not rows:
            raise ValueError("No in-scope zodiac labels in CLDR release")
        db.executescript("BEGIN IMMEDIATE;\n" + SCHEMA)
        db.execute("INSERT OR IGNORE INTO cldr_zodiac_source VALUES (?, ?, ?)", (ARCHIVE_SHA256, ARCHIVE, license_text))
        db.execute("DELETE FROM cldr_zodiac_label WHERE inventory_id=? AND archive_sha256=?", (inventory, ARCHIVE_SHA256))
        db.executemany(
            "INSERT INTO cldr_zodiac_label VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'EXTERNAL_LABEL_UNREVIEWED')",
            ((inventory, *r[:5], ARCHIVE_SHA256, *r[5:]) for r in rows),
        )
        db.execute("DELETE FROM cldr_related_phase_label WHERE inventory_id=? AND archive_sha256=?", (inventory, ARCHIVE_SHA256))
        db.executemany(
            "INSERT INTO cldr_related_phase_label VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            ((inventory, *r[:5], ARCHIVE_SHA256, *r[5:]) for r in phases),
        )
        if db.execute("PRAGMA foreign_key_check").fetchone() or db.execute("PRAGMA integrity_check").fetchone() != ("ok",):
            raise ValueError("CLDR keyword evidence failed integrity checks")
        other_terms = set(db.execute("SELECT locale, normalized FROM keyword WHERE inventory_id=?", (inventory,)))
        for table in ("external_entity_label", "localization_draft_keyword"):
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone():
                other_terms.update(db.execute(f"SELECT locale, normalized FROM {table} WHERE inventory_id=?", (inventory,)))
    distinct = {(r[0], r[4]) for r in rows}
    counts = Counter(r[0] for r in rows)
    report["cldrZodiacEvidence"] = {
        "source": ARCHIVE, "archiveSha256": ARCHIVE_SHA256, "license": "Unicode-3.0",
        "scope": "Direct approved CLDR short names for 12 zodiac symbols, private research pending native review.",
        "observations": len(rows), "uniqueLocaleTerms": len(distinct),
        "uniqueLocaleTermsAdditionalToAttachedSources": len(distinct - other_terms),
        "localesWithDirectTerms": len(counts), "observationsByLocale": {code: counts[code] for code in locales},
        "independentReviews": 0, "publicImplementations": 0, "searchDemandObservations": 0,
    }
    phase_terms = {(row[0], row[4]) for row in phases}
    report["cldrLunarPhaseEvidence"] = {
        "source": ARCHIVE, "archiveSha256": ARCHIVE_SHA256, "license": "Unicode-3.0",
        "meaning": "New and full Moon phase names related to the festival guide's Amavasya and Purnima observances.",
        "appSource": "lib/seo-seasonal-copy.ts", "status": "UNREVIEWED_RELATED_VOCABULARY",
        "observations": len(phases), "uniqueLocaleTerms": len(phase_terms),
        "uniqueLocaleTermsAdditionalToAttachedSources": len(phase_terms - other_terms - distinct),
        "localesWithDirectTerms": len({row[0] for row in phases}),
        "independentReviews": 0, "publicImplementations": 0, "searchDemandObservations": 0,
    }
    license_file.write_text(license_text, encoding="utf-8")
    coverage.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report["cldrZodiacEvidence"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ("database", "coverage", "source", "license_file"):
        parser.add_argument(argument, type=Path)
    print(json.dumps(attach(**vars(parser.parse_args())), ensure_ascii=False))
