"""Export a reviewed crawl's established public search terms as an atomic PostgreSQL import."""
import argparse
from datetime import datetime
import json
from pathlib import Path
import re
import sqlite3
import unicodedata

ORIGIN = "https://www.naksharix.com"
FIELDS = ("title", "heading", "description", "page_text")


def term_key(text):
    value = unicodedata.normalize("NFKC", text).lower()
    return " ".join("".join(c if unicodedata.category(c)[0] in "LMN" else " " for c in value).split())


def load_snapshot(db, run_id):
    run = db.execute("SELECT origin, checked_at FROM placement_run WHERE id=?", (run_id,)).fetchone()
    if not re.fullmatch(r"[0-9a-f]{64}", run_id) or not run or run[0] != ORIGIN:
        raise ValueError("Select an existing production placement run")
    observed = datetime.fromisoformat(run[1])
    if observed.tzinfo is None:
        raise ValueError("Expected a timestamp with timezone")
    pages = {}
    for path, receipt in db.execute("SELECT path, receipt FROM placement_page WHERE run_id=? ORDER BY path", (run_id,)):
        item = json.loads(receipt)
        if not re.fullmatch(r"/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]*", path):
            raise ValueError("Invalid public path")
        if item.get("path") != path or item.get("error") or item.get("httpStatus") != 200:
            continue
        if item.get("finalUrl") != ORIGIN + path or item.get("canonicals") not in ([ORIGIN + path], [ORIGIN] if path == "/" else []):
            continue
        digest = item.get("htmlSha256", "")
        if not re.fullmatch(r"[a-f0-9]{64}", digest) or not item.get("canonicals"):
            raise ValueError("Missing verified page provenance")
        pages[path] = {"path": path, "locale": item["htmlLang"], "hash": digest}
    if not pages:
        raise ValueError("No verified canonical pages")
    placements = {}
    for row in db.execute("""
        SELECT path, locale, page_locale, keyword, fields FROM keyword_placement
        WHERE run_id=? AND result='present' AND layer='source' ORDER BY path, locale, keyword
    """, (run_id,)):
        path, locale, page_locale, keyword, matched_fields = row
        page = pages.get(path)
        if not page or locale != page_locale or page["locale"] != ("hi-Latn" if locale == "hinglish" else locale):
            continue
        term = term_key(keyword)
        if not term or len(keyword) > 160 or not re.fullmatch(r"[a-zA-Z0-9-]{2,30}", locale):
            continue
        fields = json.loads(matched_fields)
        field = next((key for key in FIELDS if key in fields), None)
        if field:
            placements[(locale, term, path)] = {"locale": locale, "term": term, "path": path, "field": field}
    return {"run": run_id, "checked": observed.isoformat(), "pages": list(pages.values()), "terms": list(placements.values())}


def pg_json(value):
    # Single-quoted standard strings preserve JSON escapes, including punctuation in authored terms.
    return "'" + json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("'", "''") + "'::jsonb"


def render(snapshot):
    return f"""-- Generated only from successful canonical production page receipts.
BEGIN;
SET LOCAL standard_conforming_strings = on;
CREATE TEMP TABLE current_search_pages (path TEXT PRIMARY KEY) ON COMMIT DROP;
WITH observed AS (
  INSERT INTO "PublicSearchSource" ("path", "pageHash", "runId", "checkedAt")
  SELECT p.path, p.hash, '{snapshot["run"]}', '{snapshot["checked"]}'::timestamptz
  FROM jsonb_to_recordset({pg_json(snapshot["pages"])}) AS p(path TEXT, hash TEXT)
  ORDER BY p.path
  ON CONFLICT ("path") DO UPDATE SET
    "pageHash" = EXCLUDED."pageHash", "runId" = EXCLUDED."runId", "checkedAt" = EXCLUDED."checkedAt"
  WHERE ("PublicSearchSource"."checkedAt","PublicSearchSource"."runId") < (EXCLUDED."checkedAt", EXCLUDED."runId")
  RETURNING "path"
)
INSERT INTO current_search_pages SELECT "path" FROM observed;
DELETE FROM "PublicSearchPlacement" p USING current_search_pages s WHERE p."path"=s.path;
INSERT INTO "PublicSearchPlacement" ("locale", "term", "path", "field")
SELECT t.locale,t.term,t.path,t.field
FROM jsonb_to_recordset({pg_json(snapshot["terms"])}) AS t(locale TEXT, term TEXT, path TEXT, field TEXT)
JOIN current_search_pages s ON s.path=t.path;
COMMIT;
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, type=Path)
    parser.add_argument("--run", required=True)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    with sqlite3.connect(args.db.resolve().as_uri() + "?mode=ro", uri=True) as db:
        snapshot = load_snapshot(db, args.run)
    args.out.write_text(render(snapshot), encoding="utf-8")
    print(json.dumps({"verifiedPages": len(snapshot["pages"]), "verifiedPlacements": len(snapshot["terms"]), "run": snapshot["run"]}))
