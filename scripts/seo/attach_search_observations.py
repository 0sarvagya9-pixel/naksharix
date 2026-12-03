"""Add vetted Google Search Console measurements to a private keyword inventory."""
import argparse
from collections import Counter
from datetime import date
from hashlib import file_digest
import json
import math
from pathlib import Path
import re
import sqlite3
from urllib.parse import urlsplit

from keyword_inventory import normal_form

ORIGIN = "https://www.naksharix.com"
MEASUREMENT_SCHEMA = """
CREATE TABLE search_observation (
    inventory_id TEXT NOT NULL REFERENCES inventory(id),
    provider TEXT NOT NULL,
    property TEXT NOT NULL,
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    search_type TEXT NOT NULL,
    data_state TEXT NOT NULL,
    report_timezone TEXT NOT NULL,
    query_locale TEXT NOT NULL,
    query TEXT NOT NULL,
    normalized TEXT NOT NULL,
    page_path TEXT NOT NULL,
    page_locale TEXT NOT NULL,
    clicks INTEGER NOT NULL CHECK (clicks >= 0),
    impressions INTEGER NOT NULL CHECK (impressions >= clicks),
    position REAL,
    receipt_sha256 TEXT NOT NULL,
    candidate_keyword_id INTEGER REFERENCES keyword(id),
    PRIMARY KEY (inventory_id, provider, property, period_start, period_end, search_type, query, page_path),
    FOREIGN KEY (inventory_id, query_locale) REFERENCES locale(inventory_id, code),
    FOREIGN KEY (inventory_id, page_locale) REFERENCES locale(inventory_id, code)
);
CREATE INDEX observation_normalized ON search_observation (inventory_id, query_locale, normalized);
"""

def value(mapping, *keys):
    for key in keys:
        if key in mapping:
            return mapping[key]
    return None

def canonical_path(page):
    if not isinstance(page, str):
        return None
    url = urlsplit(page)
    if page.startswith("/") and not page.startswith("//") and not url.query and not url.fragment:
        return url.path
    if url.scheme == "https" and url.netloc == "www.naksharix.com" and not url.query and not url.fragment:
        return url.path or "/"
    return None

def read_observations(file):
    with file.open("rb") as source:
        receipt_sha = file_digest(source, "sha256").hexdigest()
    metadata = json.loads(file.read_text(encoding="utf-8"))
    rows = value(metadata, "observations", "rows")
    provider = value(metadata, "provider", "source") or "Google Search Console"
    property_id = value(metadata, "property", "propertyUrl", "siteUrl", "site_url")
    start = value(metadata, "periodStart", "period_start", "startDate", "start_date")
    end = value(metadata, "periodEnd", "period_end", "endDate", "end_date")
    search_type = value(metadata, "searchType", "search_type", "type") or "web"
    data_state = value(metadata, "dataState", "data_state")
    report_timezone = value(metadata, "timeZone", "timezone", "time_zone")
    if provider not in {"google_search_console", "Google Search Console", "GSC"}:
        raise ValueError("Expected a Google Search Console receipt")
    if property_id not in {"sc-domain:naksharix.com", ORIGIN + "/", ORIGIN, "https://naksharix.com/"}:
        raise ValueError("Invalid Naksharix Search Console property")
    if (not isinstance(rows, list) or date.fromisoformat(end) < date.fromisoformat(start)
        or data_state != "final" or report_timezone != "Pacific Time"):
        raise ValueError("Invalid Search Console date or rows")
    return {"inventorySource": "Google Search Console", "property": property_id, "periodStart": start,
            "periodEnd": end, "searchType": search_type, "dataState": data_state,
            "timeZone": report_timezone, "receiptSha256": receipt_sha}, rows

def insert(db, row, inventory, metadata, targets, locales):
    if not isinstance(row, dict):
        return "invalid_observation"
    query, locale = value(row, "query", "keyword"), value(row, "locale", "queryLocale", "query_locale")
    path = canonical_path(value(row, "page", "url", "observedPage", "observed_page", "page_url"))
    page_locale = value(row, "pageLocale", "page_locale")
    clicks, impressions, position = row.get("clicks"), row.get("impressions"), row.get("position")
    if not isinstance(query, str) or not (2 <= len(query) <= 250) or re.search(r"[\x00-\x1f\x7f]", query):
        return "invalid_query"
    if locale not in locales:
        return "unresolved_language"
    if (path, page_locale) not in targets:
        return "outside_source_target_map"
    if type(clicks) is not int or type(impressions) is not int or not 0 <= clicks <= impressions or impressions == 0:
        return "invalid_organic_measurement"
    if position is not None and (not isinstance(position, (int, float)) or not math.isfinite(position) or position < 1):
        return "invalid_position"
    norm = normal_form(query)
    matching = db.execute(
        "SELECT id FROM keyword WHERE inventory_id = ? AND locale = ? AND normalized = ?", (inventory, locale, norm)
    ).fetchone()
    db.execute(
        "INSERT INTO search_observation VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
        (inventory, "google_search_console", metadata["property"], metadata["periodStart"], metadata["periodEnd"],
         metadata["searchType"], metadata["dataState"], metadata["timeZone"], locale, query, norm,
         path, page_locale, clicks, impressions, position, metadata["receiptSha256"], matching[0] if matching else None),
    )
    return None

def attach(source_db, source_report, receipt, output_db, output_report):
    metadata, rows = read_observations(receipt)
    coverage = json.loads(source_report.read_text(encoding="utf-8"))
    inventory = coverage["inventory"]
    if output_db.exists() or output_report.exists():
        raise FileExistsError("Use a fresh output filename for a new private measurement snapshot")
    with sqlite3.connect(f"{source_db.resolve().as_uri()}?mode=ro", uri=True) as source, sqlite3.connect(output_db) as db:
        source.backup(db)
        db.execute("PRAGMA foreign_keys = ON")
        db.executescript("BEGIN IMMEDIATE;\n" + MEASUREMENT_SCHEMA)
        targets = set(db.execute("SELECT path, locale FROM target WHERE inventory_id = ?", (inventory,)))
        locales = {row[0] for row in db.execute("SELECT code FROM locale WHERE inventory_id = ?", (inventory,))}
        rejected = Counter()
        for row in rows:
            error = insert(db, row, inventory, metadata, targets, locales)
            if error:
                rejected[error] += 1
        observed = db.execute(
            "SELECT count(*), count(DISTINCT page_path), count(DISTINCT candidate_keyword_id), sum(clicks), sum(impressions) "
            "FROM search_observation", ()
        ).fetchone()
        counts = list(db.execute(
            "SELECT query_locale, count(*), count(DISTINCT normalized), count(DISTINCT candidate_keyword_id), "
            "sum(clicks), sum(impressions) FROM search_observation GROUP BY query_locale"
        ))
        mapped_overlap = db.execute(
            "SELECT count(*) FROM search_observation s WHERE EXISTS("
            "SELECT 1 FROM candidate c JOIN target t ON t.inventory_id = c.inventory_id AND t.topic = c.topic "
            "WHERE c.keyword_id = s.candidate_keyword_id AND t.path = s.page_path AND t.locale = s.page_locale)"
        ).fetchone()[0]
        coverage["sourceCommit"] = db.execute("SELECT baseline_commit FROM inventory WHERE id = ?", (inventory,)).fetchone()[0]
        coverage["searchDemandMeasurementsInInventory"] = observed[0]
        coverage["searchDemandScope"] = {
            **metadata, "acceptedQueryPageRows": observed[0],
            "canonicalTargetPages": observed[1], "matchingUniqueSourceCandidateKeywords": observed[2],
            "matchingSourceCandidateAndTargetRows": mapped_overlap,
            "vettedSubsetClicks": observed[3], "vettedSubsetImpressions": observed[4],
            "unimportedRowsByReason": dict(rejected), "languages": [
                {"locale": locale, "observedQueryPageRows": count, "uniqueNormalizedQueries": unique,
                 "matchingUniqueSourceCandidateKeywords": matches, "clicks": clicks, "impressions": impressions}
                for locale, count, unique, matches, clicks, impressions in counts
            ],
            "scope": "Vetted first-party query/page subset with source-backed targets; totals apply to this subset and time window only.",
            "metricLimit": "Google Search Console impressions and clicks for the site; market search volume and independent language qualification were not measured.",
        }
        if db.execute("PRAGMA integrity_check").fetchone() != ("ok",) or db.execute("PRAGMA foreign_key_check").fetchone():
            raise RuntimeError("Search observation snapshot failed integrity")
    output_report.write_text(json.dumps(coverage, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(coverage["searchDemandScope"], ensure_ascii=False))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ("source_db", "source_report", "receipt", "output_db", "output_report"):
        parser.add_argument(argument, type=Path)
    attach(**vars(parser.parse_args()))
