"""Rebind unchanged draft sources that moved within the same authored file."""
import argparse
import hashlib
import json
import re
import subprocess
import tempfile
from collections import Counter
from pathlib import Path


def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def checked_index(corpus):
    units = corpus["units"]
    encoded = json.dumps(units, ensure_ascii=False, separators=(",", ":"))
    if corpus.get("schemaVersion") != 1 or digest(encoded) != corpus.get("corpusSha256"):
        raise ValueError("Invalid corpus digest")
    index = {unit["id"]: unit for unit in units}
    if len(index) != len(units) or any(digest(unit["source"]) != unit["sourceSha256"] for unit in units):
        raise ValueError("Invalid source unit")
    return index


def authored_location(unit):
    if not unit["id"].startswith("authored."):
        return None
    location = re.fullmatch(r"(.+):[1-9][0-9]*", unit.get("sourceRef", ""))
    if location:
        return (location[1], int(location[0].rsplit(":", 1)[1]))
    return None


def authored_identity(unit):
    location = authored_location(unit)
    if location:
        return (location[0], unit["sourceSha256"], unit["source"])
    return None


def checked_contexts(root, corpus, units):
    root = root.resolve()
    lines_by_file = {}
    contexts = {}
    for key, unit in units.items():
        location = authored_location(unit)
        if not location:
            continue
        file, line = location
        if file not in lines_by_file:
            path = (root / file).resolve()
            if not path.is_relative_to(root):
                raise ValueError("Authored source path is outside its checkout")
            source = path.read_bytes()
            if hashlib.sha256(source).hexdigest() != corpus.get("sourceHashes", {}).get(file):
                raise ValueError("Authored source file did not match its corpus: " + file)
            lines_by_file[file] = source.decode("utf-8").splitlines()
        lines = lines_by_file[file]
        if 0 < line <= len(lines):
            boundary = lines[max(0, line - 2):line + 1]
            contexts[key] = (*authored_identity(unit), *boundary)
    return contexts


def uniquely_matched(old_keys, new_keys):
    old_counts = Counter(old_keys.values())
    new_counts = Counter(new_keys.values())
    unique_old = {value: key for key, value in old_keys.items() if value and old_counts[value] == 1}
    return {unique_old[value]: key for key, value in new_keys.items() if value in unique_old and new_counts[value] == 1}


def checked_blog_contexts(source_path, corpus, units):
    """Bind paragraph moves to the exact article and section in both source files."""
    source = source_path.read_bytes()
    expected = corpus.get("sourceHashes", {}).get("lib/blog-content.ts")
    if not expected or hashlib.sha256(source).hexdigest() != expected:
        raise ValueError("Blog source file did not match its corpus")
    parser = Path(__file__).with_name("localization-blog-context.mjs")
    data = json.loads(subprocess.check_output(["node", str(parser), "--source", str(source_path)], text=True))
    if data.get("sourceFileSha256") != expected or data.get("sourceFile") != "lib/blog-content.ts":
        raise ValueError("Blog context source mismatch")
    contexts = {}
    for row in data["rows"]:
        uid = row["id"]
        if uid in contexts:
            raise ValueError("Duplicate blog context identity")
        unit = units.get(uid)
        if not unit:
            continue
        if (unit["source"] != row["source"] or unit["sourceSha256"] != row["sourceSha256"]
                or unit.get("sourceRef") != row["sourceRef"]):
            raise ValueError("Blog paragraph differs from its corpus")
        contexts[uid] = ("lib/blog-content.ts", row["articleSlug"], row["articleTitle"],
                         row["sectionHeading"], row["sourceSha256"], row["source"])
    return contexts


def source_map(before, after, previous_contexts=None, current_contexts=None,
               previous_blog_contexts=None, current_blog_contexts=None):
    old_keys = {key: authored_identity(unit) for key, unit in before.items()}
    new_keys = {key: authored_identity(unit) for key, unit in after.items()}
    eligible = {
        key: key
        for key, unit in before.items()
        if key in after and unit["source"] == after[key]["source"]
    }
    for evidence in (
        uniquely_matched(old_keys, new_keys),
        uniquely_matched(previous_contexts or {}, current_contexts or {}),
        uniquely_matched(previous_blog_contexts or {}, current_blog_contexts or {}),
    ):
        used = set(eligible.values())
        eligible.update({old: new for old, new in evidence.items() if old not in eligible and new not in used})
    return eligible


def reanchor(previous_corpus, current_corpus, source_dir, output_dir, previous_root=None, current_root=None,
             selection_ledger=False, previous_blog_source=None, current_blog_source=None):
    previous = checked_index(previous_corpus)
    current = checked_index(current_corpus)
    old_digest = previous_corpus["corpusSha256"]
    current_digest = current_corpus["corpusSha256"]
    locales = set(current_corpus["targetLocales"])
    if locales != set(previous_corpus["targetLocales"]):
        raise ValueError("Localization scope changed")
    if (previous_root is None) != (current_root is None):
        raise ValueError("Both exact source checkouts are needed for context matching")
    previous_contexts = checked_contexts(previous_root, previous_corpus, previous) if previous_root else None
    current_contexts = checked_contexts(current_root, current_corpus, current) if current_root else None
    if (previous_blog_source is None) != (current_blog_source is None):
        raise ValueError("Both exact blog sources are needed for contextual paragraph moves")
    previous_blog_contexts = checked_blog_contexts(previous_blog_source, previous_corpus, previous) if previous_blog_source else None
    current_blog_contexts = checked_blog_contexts(current_blog_source, current_corpus, current) if current_blog_source else None
    anchors = source_map(previous, current, previous_contexts, current_contexts, previous_blog_contexts, current_blog_contexts)
    renamed = {old for old, new in anchors.items() if old != new}
    output_dir.mkdir(parents=True, exist_ok=True)
    source_rows = {}
    target_rows = []
    if selection_ledger:
        ledger = load(source_dir / "coverage.json")
        source_rows = {row["locale"]: row for row in ledger["coverage"]}
        if (ledger.get("status") != "DRAFT_ONLY" or ledger.get("releaseAuthorized") is not False
                or ledger.get("nativeReviewPassed") != 0 or ledger.get("sourceUnits") != len(previous)
                or ledger.get("inScopeCount") != len(locales) or set(source_rows) != locales
                or len(ledger["coverage"]) != len(locales)
                or sum(row["draftEntries"] for row in source_rows.values()) != ledger.get("draftEntries")):
            raise ValueError("Historical draft selection ledger mismatch")
    total_drafts = total_conflicts = 0
    locale_files = {locale + ".json": locale for locale in locales}
    for path in sorted(source_dir.glob("*.json")):
        # A selection also carries coverage, manifests and array-shaped audit
        # metadata. Read only exact in-scope locale filenames as draft packs.
        locale = locale_files.get(path.name)
        if locale is None:
            continue
        data = load(path)
        if not isinstance(data, dict) or data.get("locale") != locale:
            raise ValueError("Unexpected draft memory identity for " + locale)
        if data.get("schemaVersion") != 1 or data.get("releaseAuthorized") is not False or data.get("corpusSha256") != old_digest:
            raise ValueError("Unexpected draft memory provenance for " + locale)
        if selection_ledger:
            selected, missing = data["entries"], data["missingIds"]
            if (set(selected).intersection(missing) or set(selected).union(missing) != set(previous)
                    or len(missing) != len(set(missing)) or len(selected) != source_rows[locale]["draftEntries"]
                    or len(missing) != source_rows[locale]["missing"]
                    or any(row.get("sourceSha256") != previous[key]["sourceSha256"] for key, row in selected.items())):
                raise ValueError("Historical draft selection differs from its ledger for " + locale)
        entries = {}
        conflicts = {}
        for key, row in data.get("entries", {}).items():
            if key not in anchors or row.get("sourceSha256") != previous[key]["sourceSha256"]:
                continue
            entries[anchors[key]] = row
            if key in renamed:
                total_drafts += 1
        for key, row in data.get("conflicts", {}).items():
            if key not in anchors:
                continue
            original_hash = previous[key]["sourceSha256"]
            if row.get("sourceSha256", original_hash) != original_hash:
                continue
            conflicts[anchors[key]] = {**row, "sourceSha256": original_hash}
            if key in renamed:
                total_conflicts += 1
        output = {
            "schemaVersion": 1, "locale": locale, "releaseAuthorized": False,
            "corpusSha256": current_digest, "reanchoredFromCorpusSha256": old_digest,
            "entries": entries, "conflicts": conflicts,
        }
        if selection_ledger:
            output["missingIds"] = sorted(current.keys() - entries.keys())
            target_rows.append({"locale": locale, "draftEntries": len(entries), "missing": len(output["missingIds"])})
        (output_dir / path.name).write_text(
            json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    if selection_ledger:
        if {row["locale"] for row in target_rows} != locales:
            raise ValueError("Incomplete historical locale set")
        target_ledger = {
            "status": "DRAFT_ONLY", "releaseAuthorized": False, "nativeReviewPassed": 0,
            "sourceUnits": len(current), "inScopeCount": len(locales), "coverage": target_rows,
            "draftEntries": sum(row["draftEntries"] for row in target_rows),
        }
        (output_dir / "coverage.json").write_text(json.dumps(target_ledger, indent=2) + "\n", encoding="utf-8")
    return {
        "previousCorpusSha256": old_digest, "corpusSha256": current_digest,
        "shiftedSourceUnits": len(renamed), "shiftedDraftRows": total_drafts,
        "shiftedConflictRows": total_conflicts, "releaseAuthorized": False,
    }


def self_test():
    def unit(key, source, file):
        return {"id": "authored." + key, "source": source, "sourceSha256": digest(source), "sourceRef": file}

    def corpus(units):
        encoded = json.dumps(units, ensure_ascii=False, separators=(",", ":"))
        return {"schemaVersion": 1, "units": units, "corpusSha256": digest(encoded), "targetLocales": ["fr"]}

    original = corpus([
        unit("id1", "Home", "components/nav.tsx:1"), unit("id2", "Help", "components/nav.tsx:2"),
        unit("id3", "Edit", "components/other.tsx:1"), unit("id4", "Action", "components/nav.tsx:6"),
        unit("id5", "Action", "components/nav.tsx:7"),
    ])
    changed = corpus([
        unit("id6", "Home", "components/nav.tsx:20"), unit("id7", "Help desk", "components/nav.tsx:22"),
        unit("id8", "Edit", "components/nav.tsx:25"), unit("id9", "Action", "components/nav.tsx:26"),
    ])
    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "source"
        target = Path(temp) / "target"
        source.mkdir()
        draft = {
            "schemaVersion": 1, "locale": "fr", "corpusSha256": original["corpusSha256"],
            "releaseAuthorized": False,
            "entries": {u["id"]: {"sourceSha256": u["sourceSha256"], "text": "Accueil"} for u in original["units"]},
            "conflicts": {
                "authored.id1": {"existingRetained": True, "candidates": ["Domicile"]},
                "authored.id2": {"existingRetained": False, "candidates": ["Aide"]},
            },
        }
        draft["missingIds"] = []
        ledger = {"status": "DRAFT_ONLY", "releaseAuthorized": False, "nativeReviewPassed": 0,
                  "sourceUnits": 5, "inScopeCount": 1, "draftEntries": 5,
                  "coverage": [{"locale": "fr", "draftEntries": 5, "missing": 0}]}
        (source / "coverage.json").write_text(json.dumps(ledger), encoding="utf-8")
        (source / "fr.json").write_text(json.dumps(draft), encoding="utf-8")
        (source / "wave-sanitized-metadata.json").write_text("[]", encoding="utf-8")
        (source / "another-metadata.json").write_text('{"locale":"fr"}', encoding="utf-8")
        (source / "unrelated-metadata.json").write_text("not a locale pack", encoding="utf-8")
        r = reanchor(original, changed, source, target, selection_ledger=True)
        rows = load(target / "fr.json")
        assert r["shiftedSourceUnits"] == r["shiftedDraftRows"] == r["shiftedConflictRows"] == 1
        assert list(rows["entries"]) == list(rows["conflicts"]) == ["authored.id6"]
        assert rows["missingIds"] == ["authored.id7", "authored.id8", "authored.id9"]
        assert load(target / "coverage.json")["coverage"] == [{"locale": "fr", "draftEntries": 1, "missing": 3}]
        assert rows["conflicts"]["authored.id6"]["sourceSha256"] == digest("Home")
        assert rows["corpusSha256"] == changed["corpusSha256"] and rows["releaseAuthorized"] is False
        for malformed in ([], None, {**draft, "locale": "es"}):
            (source / "fr.json").write_text(json.dumps(malformed), encoding="utf-8")
            try:
                reanchor(original, changed, source, Path(temp) / "refused", selection_ledger=True)
            except ValueError as error:
                assert str(error) == "Unexpected draft memory identity for fr"
            else:
                raise AssertionError("Malformed or mismatched named locale pack was accepted")
    old_contexts = {"authored.id4": ("Action", "reports route"), "authored.id5": ("Action", "checkout route")}
    new_contexts = {"authored.id9": ("Action", "checkout route")}
    anchors = source_map(checked_index(original), checked_index(changed), old_contexts, new_contexts)
    assert anchors.get("authored.id5") == "authored.id9" and "authored.id4" not in anchors
    print("LOCALIZATION_REANCHOR_PASS (source hashes, moved lines, changed text, changed file, ambiguous duplicate, exact context, metadata isolation, named-locale identity)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--previous-corpus", type=Path)
    parser.add_argument("--current-corpus", type=Path)
    parser.add_argument("--draft-dir", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--previous-root", type=Path)
    parser.add_argument("--current-root", type=Path)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--selection-ledger", action="store_true")
    parser.add_argument("--previous-blog-source", type=Path)
    parser.add_argument("--current-blog-source", type=Path)
    args = parser.parse_args()
    if args.self_test:
        self_test()
    elif args.previous_corpus and args.current_corpus and args.draft_dir and args.out:
        print(json.dumps(reanchor(load(args.previous_corpus), load(args.current_corpus), args.draft_dir, args.out,
                                  args.previous_root, args.current_root, args.selection_ledger,
                                  args.previous_blog_source, args.current_blog_source)))
    else:
        parser.error("Previous corpus, current corpus, draft directory and output are required")
