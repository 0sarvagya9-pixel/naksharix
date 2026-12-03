"""Attach independently verified, already published page titles and descriptions to search results."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sqlite3

from import_public_search_placements import load_snapshot, ORIGIN, pg_json
from verify_placements import Page


def documents(snapshot, directory):
    observations = json.loads((directory / "http-evidence.json").read_text())
    rendered = {r["path"]: r for r in json.loads((directory / "dom-replay.json").read_text())}
    headers = {r["path"]: r for r in json.loads((directory / "indexability-headers.json").read_text())}
    result = []
    for source in snapshot["pages"]:
        path = source["path"]
        observation, dom, head = observations.get(path, {}), rendered.get(path, {}), headers.get(path, {})
        if observation.get("status") != 200 or observation.get("lastUrl") != ORIGIN + path or not dom.get("success"):
            continue
        if not re.search(r"\b200\b", head.get("status", "")) or re.search(r"\b(noindex|none)\b", head.get("robots") or "", re.I):
            continue
        name = hashlib.sha256(path.encode()).hexdigest() + ".html"
        raw = (directory / "pages" / name).read_bytes()
        html = (directory / "dom" / name).read_bytes()
        if hashlib.sha256(raw).hexdigest() != observation["sha256"] or hashlib.sha256(html).hexdigest() != dom["sha256"]:
            raise ValueError("Response hash does not match the crawl receipt for " + path)
        doc = Page()
        doc.feed(html.decode("utf-8"))
        doc.close()
        canonical = ORIGIN + path
        if doc.canonicals != [canonical] and not (path == "/" and doc.canonicals == [ORIGIN]):
            continue
        if doc.lang != source["locale"] or re.search(r"\b(noindex|none)\b", ",".join(doc.robots), re.I):
            continue
        labels = []
        for field in ("title", "description"):
            values = {" ".join(text.split()) for text in doc.blocks[field] if text.strip()}
            if len(values) != 1:
                break
            labels.append(values.pop())
        if len(labels) == 2 and len(labels[0]) <= 250 and len(labels[1]) <= 1000:
            result.append({"path": path, "locale": doc.lang, "title": labels[0], "summary": labels[1], "hash": dom["sha256"]})
    return result


def render(run_id, rows):
    return f"""BEGIN;
SET LOCAL standard_conforming_strings = on;
INSERT INTO "PublicSearchDocument" ("path","runId","locale","title","summary","domHash")
SELECT p.path,s."runId",p.locale,p.title,p.summary,p.hash
FROM jsonb_to_recordset({pg_json(rows)}) AS p(path TEXT,locale TEXT,title TEXT,summary TEXT,hash TEXT)
JOIN "PublicSearchSource" s ON s.path=p.path AND s."runId"='{run_id}'
ORDER BY p.path
ON CONFLICT ("path") DO UPDATE SET "runId"=EXCLUDED."runId", "locale"=EXCLUDED."locale",
"title"=EXCLUDED."title", "summary"=EXCLUDED."summary", "domHash"=EXCLUDED."domHash";
COMMIT;
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, required=True)
    parser.add_argument("--run", required=True)
    parser.add_argument("--capture", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    with sqlite3.connect(args.db.resolve().as_uri() + "?mode=ro", uri=True) as db:
        snapshot = load_snapshot(db, args.run)
    rows = documents(snapshot, args.capture)
    args.out.write_text(render(args.run, rows))
    print(json.dumps({"captured": len(rows), "verified": len(snapshot["pages"])}))
