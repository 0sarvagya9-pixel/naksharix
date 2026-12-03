"""Read public HTML and verify exact normalized phrases on their assigned pages."""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sqlite3
import subprocess
from tempfile import TemporaryDirectory
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from keyword_inventory import normal_form, route_path


LIVE = "https://www.naksharix.com"
USER_AGENT = "Naksharix-SEO-Verification/1.0"
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
BLOCKS = set("p li dd dt th td blockquote figcaption summary label button h1 h2 h3 h4 h5 h6 a".split())
SKIP = {"script", "style", "template", "noscript", "nav", "footer", "svg", "dialog"}


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.blocks = defaultdict(list)
        self.canonicals = []
        self.robots = []
        self.lang = ""

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        blocked = (any(frame[1] for frame in self.stack) or tag in SKIP or "hidden" in attrs
                   or (attrs.get("aria-hidden") or "").lower() == "true")
        if tag == "html":
            self.lang = attrs.get("lang") or ""
        if not blocked:
            if tag == "link" and "canonical" in (attrs.get("rel") or "").lower().split():
                self.canonicals.append(attrs.get("href") or "")
            if tag == "meta":
                key = (attrs.get("name") or "").lower()
                if key == "description":
                    self.blocks["description"].append(attrs.get("content") or "")
                if key in {"robots", "googlebot"}:
                    self.robots.append(attrs.get("content") or "")
        if tag not in VOID:
            self.stack.append((tag, blocked, []))

    def handle_startendtag(self, tag, attributes):
        self.handle_starttag(tag, attributes)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for idx in reversed(range(len(self.stack))):
            if self.stack[idx][0] == tag:
                del self.stack[idx + 1:]
                _, blocked, chunks = self.stack.pop()
                content = "".join(chunks).strip()
                if not content or blocked:
                    return
                if tag == "title":
                    self.blocks["title"].append(content)
                elif tag in BLOCKS and any(frame[0] in {"main", "article"} for frame in self.stack):
                    field = "heading" if re.fullmatch(r"h[1-6]", tag) else "page_text"
                    self.blocks[field].append(content)
                return

    def handle_data(self, data):
        if not self.stack or self.stack[-1][1]:
            return
        for tag, _, chunks in self.stack:
            if tag in BLOCKS or tag == "title":
                chunks.append(data)


def fetch(url):
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,text/plain"})
    with urlopen(request, timeout=18) as response:
        body = response.read(4_000_001)
        if len(body) > 4_000_000:
            raise ValueError("response exceeds audit bound")
        return response.status, response.geturl(), response.headers, body


def wildcard_robots(text):
    rules = []
    agents = []
    in_rules = False
    for line in text.splitlines():
        key, sep, value = line.split("#", 1)[0].partition(":")
        if not sep:
            continue
        key, value = key.strip().lower(), value.strip()
        if key == "user-agent":
            if in_rules:
                agents = []
            agents.append(value.lower())
            in_rules = False
        elif key in {"allow", "disallow"}:
            in_rules = True
            if value and "*" in agents:
                end_anchor = value.endswith("$")
                pattern = value[:-1] if end_anchor else value
                expr = re.escape(pattern).replace(r"\*", ".*") + ("$" if end_anchor else "")
                rules.append((re.compile(expr), len(pattern.replace("*", "")), key == "allow"))
    return rules


def robot_allows(path, rules):
    matches = [(length, allow) for expr, length, allow in rules if expr.match(path)]
    return max(matches, default=(0, True))[1]


def block_text(parser):
    return {k: [normal_form(x) for x in v if x.strip()] for k, v in parser.blocks.items()}


def inspect(origin, path, rules, directory, canonical_origin=LIVE):
    result = {"path": path}
    if rules is None or not robot_allows(path, rules):
        return {**result, "error": "robots_unavailable_or_disallowed"}, {}
    try:
        status, dest, headers, raw = fetch(origin + path)
        result.update(httpStatus=status, htmlSha256=sha256(raw).hexdigest(), finalUrl=dest)
        parser = Page()
        parser.feed(raw.decode(headers.get_content_charset() or "utf-8"))
        parser.close()
        result.update(canonicals=parser.canonicals, htmlLang=parser.lang)
        if status != 200 or dest != origin + path:
            result["error"] = "redirect_or_non_200"
        elif parser.canonicals != [canonical_origin + path] and not (path == "/" and parser.canonicals == [canonical_origin]):
            result["error"] = "canonical_mismatch"
        elif not headers.get_content_type() == "text/html":
            result["error"] = "not_html"
        elif re.search(r"\b(?:none|noindex)\b", ",".join(parser.robots + headers.get_all("X-Robots-Tag", [])).lower()):
            result["error"] = "noindex"
        result["textReadback"] = "server_html"
        if not result.get("error") and b'<template id="B:' in raw:
            (directory / (result["htmlSha256"] + ".html")).write_bytes(raw)
            result["textReadback"] = "stream_pending"
        return result, block_text(parser)
    except (URLError, ValueError, TimeoutError, OSError) as exc:
        return {**result, "error": type(exc).__name__, "detail": str(exc)[:220]}, {}


def fetch_candidates(db, inventory):
    rows = db.execute("""
        SELECT DISTINCT t.path, k.locale, k.locale, k.normalized, k.display_text, 'source'
        FROM keyword k JOIN candidate c ON c.keyword_id=k.id AND c.inventory_id=k.inventory_id
        JOIN target t ON t.topic=c.topic AND t.locale=k.locale AND t.inventory_id=k.inventory_id
        WHERE k.inventory_id=? AND c.kind NOT IN ('related','onsite_alias') ORDER BY t.path,k.locale,k.normalized
    """, (inventory,)).fetchall()
    if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='search_observation'").fetchone():
        rows.extend(db.execute("""
            SELECT DISTINCT page_path, query_locale, page_locale, normalized, query, 'measured'
            FROM search_observation WHERE inventory_id=? ORDER BY page_path,query_locale,normalized
        """, (inventory,)))
    return rows


def fields_for(term, fields):
    norm = normal_form(term)
    if not norm:
        return []
    # Literal tokens after NFKC/casefold and punctuation normalization. This is
    # intentionally conservative for languages without whitespace word boundaries.
    return [field for field, blocks in fields.items()
            if any(" " + norm + " " in " " + block + " " for block in blocks)]


def verify(database, inventory, origin, local_canonical=False):
    origin = origin.rstrip("/")
    if origin != LIVE and (urlsplit(origin).hostname not in {"localhost", "127.0.0.1", "::1"}
                           or urlsplit(origin).scheme not in {"http", "https"}):
        raise ValueError("Use the canonical public origin or an isolated local server")
    if local_canonical and urlsplit(origin).hostname not in {"localhost", "127.0.0.1", "::1"}:
        raise ValueError("A local canonical is restricted to a loopback readback")
    canonical_origin = origin if local_canonical else LIVE
    with sqlite3.connect(f"{database.resolve().as_uri()}?mode=ro", uri=True) as db:
        source = db.execute("SELECT baseline_commit FROM inventory WHERE id=?", (inventory,)).fetchone()
        if not source:
            raise ValueError("Unknown source inventory")
        rows = fetch_candidates(db, inventory)
    paths = sorted({r[0] for r in rows})
    if not paths or not all(route_path(p) for p in paths):
        raise ValueError("No eligible pages or invalid target path")
    try:
        _, dest, _, body = fetch(origin + "/robots.txt")
        rules = wildcard_robots(body.decode("utf-8")) if dest == origin + "/robots.txt" else None
    except (URLError, ValueError, TimeoutError, OSError):
        rules = None
    with TemporaryDirectory(prefix="naksharix-seo-") as temp:
        directory = Path(temp)
        with ThreadPoolExecutor(max_workers=4) as pool:
            pages = dict(zip(paths, pool.map(lambda p: inspect(origin, p, rules, directory, canonical_origin), paths), strict=True))
        if any(directory.glob("*.html")):
            subprocess.run(["node", str(Path(__file__).with_name("render_placement_pages.mjs")), temp], check=True)
        for path, (receipt, _) in list(pages.items()):
            if receipt.get("textReadback") != "stream_pending":
                continue
            dom = directory / (receipt["htmlSha256"] + ".html.dom")
            if not dom.exists():
                receipt["error"] = "stream_render_unverified"
                continue
            data = dom.read_bytes()
            receipt["domSha256"] = sha256(data).hexdigest()
            receipt["textReadback"] = "chromium_replayed_server_stream"
            parser = Page()
            parser.feed(data.decode("utf-8"))
            parser.close()
            pages[path] = (receipt, block_text(parser))
    records = []
    for path, locale, page_locale, norm, term, kind in rows:
        page, fields = pages[path]
        reason = page.get("error", "")
        if not reason and (locale != page_locale or not (page["htmlLang"].lower() == page_locale.lower()
                or page["htmlLang"].lower().startswith(page_locale.lower() + "-"))):
            reason = "language_mismatch"
        found = fields_for(term, fields) if not reason else []
        records.append({"path": path, "locale": locale, "pageLocale": page_locale, "keyword": term,
                        "normalized": norm, "layer": kind, "fields": found, "result": reason or ("present" if found else "absent")})
    counts = {}
    for layer in ["source", "measured"]:
        items = [r for r in records if r["layer"] == layer]
        present = [r for r in items if r["result"] == "present"]
        counts[layer] = {
            "mappedDistinctTerms": len({(r["locale"], r["normalized"]) for r in items}),
            "presentDistinctTerms": len({(r["locale"], r["normalized"]) for r in present}),
            "pagesWithPresentTerms": len({r["path"] for r in present}),
            "pageTermResults": dict(Counter(r["result"] for r in items)),
        }
    return {"checkedAt": datetime.now(timezone.utc).isoformat(), "origin": origin,
            "inventory": inventory, "inventorySourceCommit": source[0], "counts": counts,
            "scope": "Exact normalized complete phrases in title, description, primary-content headings or primary-content text. Generic navigation, JSON-LD, drafts and unrelated mentions excluded. HTML response hashes establish fetched content; source commit identifies inventory only.",
            "pages": [pages[p][0] for p in paths], "placements": records}


def record_snapshot(database, snapshot):
    encoded = json.dumps(snapshot, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
    run_id = sha256(encoded).hexdigest()
    with sqlite3.connect(f"{database.resolve().as_uri()}?mode=rw", uri=True, timeout=30) as db:
        db.execute("PRAGMA foreign_keys=ON")
        db.executescript("""
            BEGIN IMMEDIATE;
            CREATE TABLE IF NOT EXISTS placement_run (
                id TEXT PRIMARY KEY, inventory_id TEXT NOT NULL REFERENCES inventory(id),
                checked_at TEXT NOT NULL, origin TEXT NOT NULL, scope TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS placement_page (
                run_id TEXT NOT NULL REFERENCES placement_run(id), path TEXT NOT NULL, receipt TEXT NOT NULL,
                PRIMARY KEY (run_id,path)
            );
            CREATE TABLE IF NOT EXISTS keyword_placement (
                run_id TEXT NOT NULL, path TEXT NOT NULL, layer TEXT NOT NULL, locale TEXT NOT NULL,
                page_locale TEXT NOT NULL, normalized TEXT NOT NULL, keyword TEXT NOT NULL,
                result TEXT NOT NULL, fields TEXT NOT NULL,
                PRIMARY KEY (run_id,path,layer,locale,normalized,keyword),
                FOREIGN KEY (run_id,path) REFERENCES placement_page(run_id,path)
            );
        """)
        if db.execute("SELECT 1 FROM placement_run WHERE id=?", (run_id,)).fetchone():
            return run_id
        db.execute("INSERT INTO placement_run VALUES(?,?,?,?,?)", (
            run_id, snapshot["inventory"], snapshot["checkedAt"], snapshot["origin"], snapshot["scope"]))
        db.executemany("INSERT INTO placement_page VALUES(?,?,?)", (
            (run_id, r["path"], json.dumps(r, ensure_ascii=False)) for r in snapshot["pages"]))
        db.executemany("INSERT INTO keyword_placement VALUES(?,?,?,?,?,?,?,?,?)", (
            (run_id, r["path"], r["layer"], r["locale"], r["pageLocale"], r["normalized"], r["keyword"],
             r["result"], json.dumps(r["fields"])) for r in snapshot["placements"]))
    return run_id


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path)
    parser.add_argument("coverage", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--origin", default=LIVE)
    parser.add_argument("--local-canonical", action="store_true", help="Verify the exact loopback canonical for a local development build")
    parser.add_argument("--record", action="store_true", help="Store this immutable readback in the private SQLite inventory")
    args = parser.parse_args()
    summary = verify(args.database, json.loads(args.coverage.read_text())["inventory"], args.origin, args.local_canonical)
    if args.record:
        summary["receiptId"] = record_snapshot(args.database, summary)
    args.output.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary["counts"]))
