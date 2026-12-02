"""Rebind unchanged draft sources that moved within the same authored file."""
import argparse
import hashlib
import json
import re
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


def authored_identity(unit):
    if not unit["id"].startswith("authored."):
        return None
    location = re.fullmatch(r"(.+):[1-9][0-9]*", unit.get("sourceRef", ""))
    if location:
        return (location[1], unit["sourceSha256"], unit["source"])
    return None


def source_map(before, after):
    old_keys = {key: authored_identity(unit) for key, unit in before.items()}
    new_keys = {key: authored_identity(unit) for key, unit in after.items()}
    old_counts = Counter(old_keys.values())
    new_counts = Counter(new_keys.values())
    unique_old = {value: key for key, value in old_keys.items() if value and old_counts[value] == 1}
    eligible = {
        key: key
        for key, unit in before.items()
        if key in after and unit["source"] == after[key]["source"]
    }
    for new_key, value in new_keys.items():
        if new_key not in eligible and value in unique_old and new_counts[value] == 1:
            eligible[unique_old[value]] = new_key
    return eligible


def reanchor(previous_corpus, current_corpus, source_dir, output_dir):
    previous = checked_index(previous_corpus)
    current = checked_index(current_corpus)
    old_digest = previous_corpus["corpusSha256"]
    current_digest = current_corpus["corpusSha256"]
    locales = set(current_corpus["targetLocales"])
    if locales != set(previous_corpus["targetLocales"]):
        raise ValueError("Localization scope changed")
    anchors = source_map(previous, current)
    renamed = {old for old, new in anchors.items() if old != new}
    output_dir.mkdir(parents=True, exist_ok=True)
    total_drafts = total_conflicts = 0
    for path in sorted(source_dir.glob("*.json")):
        data = load(path)
        locale = data.get("locale")
        if locale not in locales or path.name != locale + ".json":
            continue
        if data.get("schemaVersion") != 1 or data.get("releaseAuthorized") is not False or data.get("corpusSha256") != old_digest:
            raise ValueError("Unexpected draft memory provenance for " + locale)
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
        (output_dir / path.name).write_text(
            json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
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
        (source / "fr.json").write_text(json.dumps(draft), encoding="utf-8")
        r = reanchor(original, changed, source, target)
        rows = load(target / "fr.json")
        assert r["shiftedSourceUnits"] == r["shiftedDraftRows"] == r["shiftedConflictRows"] == 1
        assert list(rows["entries"]) == list(rows["conflicts"]) == ["authored.id6"]
        assert rows["conflicts"]["authored.id6"]["sourceSha256"] == digest("Home")
        assert rows["corpusSha256"] == changed["corpusSha256"] and rows["releaseAuthorized"] is False
    print("LOCALIZATION_REANCHOR_PASS (source hashes, moved lines, changed text, changed file, ambiguous duplicate)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--previous-corpus", type=Path)
    parser.add_argument("--current-corpus", type=Path)
    parser.add_argument("--draft-dir", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
    elif args.previous_corpus and args.current_corpus and args.draft_dir and args.out:
        print(json.dumps(reanchor(load(args.previous_corpus), load(args.current_corpus), args.draft_dir, args.out)))
    else:
        parser.error("Previous corpus, current corpus, draft directory and output are required")
