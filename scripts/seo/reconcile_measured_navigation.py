"""Reconcile the existing research inventory with website aliases backed by final property measurements."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from keyword_inventory import normal_form

ROOT = Path(__file__).resolve().parents[2]
NAVIGATION_SOURCE = "lib/search/measured-navigation.ts"
LAYERS = ("keyword", "localization_draft_keyword", "external_entity_label", "cldr_zodiac_label", "nakshatra_search_name")


def baseline_keys(database, manifest):
    keys = set()
    with sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True) as db:
        for table in LAYERS:
            extra = " AND new_local_observation=1" if table == "nakshatra_search_name" else ""
            keys.update(db.execute(f"SELECT locale,normalized FROM {table} WHERE inventory_id=?{extra}",
                                   (manifest["inventory"],)))
    if len(keys) != manifest["distinctResearchCandidates"]:
        raise ValueError("Baseline inventory disagrees with its published reconciliation")
    return keys


def reconcile(database, measurements, receipt_id):
    with TemporaryDirectory() as directory:
        export = Path(directory) / "application.json"
        subprocess.run(["node", "scripts/seo/inventory.mjs", str(export)], check=True, cwd=ROOT,
                       stdout=subprocess.DEVNULL)
        source = json.loads(export.read_text())
    manifest = json.loads((ROOT / "docs/SEO_SEARCH_INVENTORY_20261203.json").read_text())
    prior = baseline_keys(database, manifest)
    source_hash = sha256((ROOT / NAVIGATION_SOURCE).read_bytes()).hexdigest()
    if source.get("sourceDigests", {}).get(NAVIGATION_SOURCE) != source_hash:
        raise ValueError("Regenerate the application inventory using scripts/seo/inventory.mjs")
    candidates = {(row["topic"], row["locale"], row["text"]) for row in source["candidates"]
                  if row["evidence"] == NAVIGATION_SOURCE}
    routes = {(row["topic"], row["locale"], row["text"], row["path"]) for row in source["guideAliases"]
              if (row["topic"], row["locale"], row["text"]) in candidates}
    if not candidates or {row[:3] for row in routes} != candidates:
        raise ValueError("A measured alias is missing its website destination")
    with sqlite3.connect(measurements.resolve().as_uri() + "?mode=ro", uri=True) as db:
        receipt = db.execute(
            "SELECT start_date,end_date,reported_rows,receipt_sha256 FROM source_receipt WHERE id=? "
            "AND property='sc-domain:naksharix.com' AND search_type='web' AND dimensions='query,page' "
            "AND state='final' AND more=0", (receipt_id,)).fetchone()
        if not receipt or not re.fullmatch(r"[a-f0-9]{64}", receipt[3]):
            raise ValueError("A complete final query/page receipt for the domain is required")
        raw_pairs = set(db.execute("SELECT query,page FROM query_page WHERE receipt=?", (receipt_id,)))
    canonical_pairs = set()
    for query, page in raw_pairs:
        url = urlsplit(page)
        if url.scheme == "https" and url.netloc in {"naksharix.com", "www.naksharix.com"} and not url.query and not url.fragment:
            canonical_pairs.add((query, url.path or "/"))
    if len(raw_pairs) != receipt[2] or not {(term, path) for _, _, term, path in routes} <= canonical_pairs:
        raise ValueError("At least one application query/destination pair lacks exact source evidence")
    mapped = {(locale, normal_form(term)) for _, locale, term, _ in routes}
    combined = prior | mapped
    return {
        "baselineInventory": manifest["inventory"], "baselineDistinctCandidates": len(prior),
        "navigationSource": NAVIGATION_SOURCE, "navigationSourceSha256": source_hash,
        "measurementSource": "Final Web query/page records for sc-domain:naksharix.com",
        "measurementStart": receipt[0], "measurementEnd": receipt[1], "measurementReceiptSha256": receipt[3],
        "observedQueryPagePairs": len(raw_pairs), "distinctObservedQueryStrings": len({term for term, _ in raw_pairs}),
        "exactWebsiteNavigationMappings": len(routes), "navigationKeysAlreadyCounted": len(mapped & prior),
        "additionalDistinctCandidates": len(mapped - prior), "distinctResearchCandidates": len(combined),
        "target": manifest["target"], "researchShortfall": manifest["target"] - len(combined),
        "countingUnit": manifest["countingUnit"],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("database", "measurements", "output"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--receipt-id", required=True)
    args = parser.parse_args()
    result = reconcile(args.database, args.measurements, args.receipt_id)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
