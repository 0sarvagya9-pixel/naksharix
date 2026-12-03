"""Export source-authored application terms verified on their exact rendered loopback destinations."""
import argparse
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3
from urllib.parse import urlsplit

from import_public_search_placements import FIELDS, pg_json, term_key
from verify_placements import fetch_candidates


def application_snapshot(db, report, revision):
    origin = report["origin"]
    parsed = urlsplit(origin)
    if (parsed.scheme not in {"http", "https"} or parsed.hostname not in {"localhost", "127.0.0.1", "::1"}
            or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment):
        raise ValueError("Expected an exact loopback application origin")
    inventory = report["inventory"]
    if not re.fullmatch(r"[a-f0-9]{64}", inventory) or not re.fullmatch(r"[a-f0-9]{40}", revision):
        raise ValueError("Invalid application revision or inventory digest")
    if datetime.fromisoformat(report["checkedAt"]).tzinfo is None:
        raise ValueError("Expected a timezone-aware inspection time")
    # Require the complete first-party mapped inventory. Neither measured queries nor
    # protected draft translations are eligible even if they appear in a report.
    source_terms = {(p, lang, page_lang, norm, term) for p,lang,page_lang,norm,term,layer in
                    fetch_candidates(db, inventory) if layer == "source"}
    observed = [r for r in report["placements"] if r["layer"] == "source"]
    def key(r):
        return (r["path"],r["locale"],r["pageLocale"],r["normalized"],r["keyword"])
    if not source_terms or {key(r) for r in observed} != source_terms or len(observed) != len(source_terms):
        raise ValueError("Readback must match every mapped first-party source term exactly once")
    pages = {p["path"]: p for p in report["pages"]}
    if len(pages) != len(report["pages"]) or set(pages) != {r[0] for r in source_terms}:
        raise ValueError("Readback is missing a mapped destination")
    if any(p.get("error") or p.get("httpStatus") != 200 for p in pages.values()):
        raise ValueError("A partial crawl cannot supersede an existing application snapshot")
    if any(row["result"] not in {"present", "absent"} for row in observed):
        raise ValueError("Resolve incomplete source-language observations before importing")
    terms, hashes = {}, {}
    for row in observed:
        if row["result"] != "present":
            continue
        path, locale, page_locale, _, term = key(row)
        page = pages[path]
        tag = "hi-Latn" if locale == "hinglish" else locale
        if (not re.fullmatch(r"/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]*", path)
                or locale not in {"en","hi","hinglish"} or page_locale != locale or page.get("htmlLang") != tag
                or page.get("error") or page.get("httpStatus") != 200 or page.get("finalUrl") != origin + path
                or not (page.get("canonicals") == [origin + path] or path == "/" and page.get("canonicals") == [origin])):
            raise ValueError("Retained destination failed its canonical or language proof")
        readback = page.get("textReadback")
        if readback == "chromium_replayed_server_stream":
            page_hash = page.get("domSha256", "")
        elif readback == "server_html":
            page_hash = page.get("htmlSha256", "")
        else:
            raise ValueError("Retained destination lacks readable page content")
        field = next((f for f in FIELDS if f in row["fields"]), None)
        normalized = term_key(term)
        if not re.fullmatch(r"[a-f0-9]{64}", page_hash) or not field or not normalized or len(term)>160:
            raise ValueError("Incomplete rendered term proof")
        hashes[path] = page_hash
        terms[(locale, normalized, path)] = {"locale":locale, "term":normalized, "path":path, "field":field}
    if not terms:
        raise ValueError("An empty application snapshot cannot replace qualified rows")
    receipt = sha256(json.dumps(report,ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()).hexdigest()
    return {"receipt":receipt,"revision":revision,"inventory":inventory,"checked":report["checkedAt"],
            "pages":[{"path":p,"hash":h} for p,h in sorted(hashes.items())],
            "terms":[terms[k] for k in sorted(terms)]}


def render(snap):
    # Each update replaces only the development observations. Concurrent snapshots
    # serialize on the singleton upsert; older retries cannot erase newer observations.
    header = {k:snap[k] for k in ("receipt","revision","inventory","checked")}
    return f"""-- Source-authored phrases confirmed on a local application build.
BEGIN;
SET LOCAL standard_conforming_strings = on;
CREATE TEMP TABLE accepted_application_run (receipt TEXT PRIMARY KEY) ON COMMIT DROP;
WITH newer AS (
  INSERT INTO "PublicSearchApplicationRun" ("id","receipt","revision","inventory","checkedAt")
  SELECT 'authored-source',r.receipt,r.revision,r.inventory,r.checked
  FROM jsonb_to_recordset({pg_json([header])}) r(receipt TEXT,revision TEXT,inventory TEXT,checked TIMESTAMPTZ)
  ON CONFLICT ("id") DO UPDATE SET "receipt"=EXCLUDED."receipt", "revision"=EXCLUDED."revision",
      "inventory"=EXCLUDED."inventory","checkedAt"=EXCLUDED."checkedAt"
  WHERE ("PublicSearchApplicationRun"."checkedAt","PublicSearchApplicationRun"."receipt")
        < (EXCLUDED."checkedAt",EXCLUDED."receipt")
  RETURNING "receipt"
)
INSERT INTO accepted_application_run SELECT "receipt" FROM newer;

DELETE FROM "PublicSearchPlacement"
WHERE "applicationReceipt" IS NOT NULL AND EXISTS (SELECT 1 FROM accepted_application_run);

INSERT INTO "PublicSearchPlacement" ("locale","term","path","field","applicationReceipt","applicationPageHash")
SELECT t.locale,t.term,t.path,t.field,r.receipt,p.hash
FROM jsonb_to_recordset({pg_json(snap["terms"])}) t(locale TEXT,term TEXT,path TEXT,field TEXT)
JOIN jsonb_to_recordset({pg_json(snap["pages"])}) p(path TEXT,hash TEXT) ON p.path=t.path
JOIN "PublicSearchSource" s ON s.path=t.path
JOIN "PublicSearchDocument" d ON d.path=t.path AND d."runId"=s."runId"
    AND d.locale=CASE t.locale WHEN 'hinglish' THEN 'hi-Latn' ELSE t.locale END
CROSS JOIN accepted_application_run r
JOIN "PublicSearchApplicationRun" active ON active."receipt"=r.receipt AND s."checkedAt" <= active."checkedAt"
ORDER BY t.locale,t.term,t.path
ON CONFLICT ("locale","term","path") DO NOTHING;
COMMIT;
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database",type=Path)
    parser.add_argument("readback",type=Path)
    parser.add_argument("revision",help="Git commit of the build that served this loopback readback")
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    with sqlite3.connect(args.database.resolve().as_uri()+"?mode=ro",uri=True) as db:
        snap=application_snapshot(db,json.loads(args.readback.read_text()),args.revision)
    args.output.write_text(render(snap))
    print(json.dumps({"receipt":snap["receipt"],"terms":len(snap["terms"]),"pages":len(snap["pages"])}))
