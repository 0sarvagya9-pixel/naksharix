"""Apply reviewed-by-project decisions only to exact source and observed alternatives."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "lib/localization"


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def decisions():
    content = read(CONTENT / "priority-editorial.json")
    packages = read(CONTENT / "package-display-labels.json")
    observed = read(ROOT / "scripts/package-display-examined-variants.json")
    for data in (content, packages):
        if data["status"] != "EDITORIAL_DRAFT" or data["releaseAuthorized"] is not False:
            raise ValueError("Invalid project editorial source")
    rows = dict(content["segments"])
    for key, source in packages["sourceKeys"].items():
        rows["package.customer." + key] = {
            "source": source["source"], "sourceSha256": source["sha256"],
            "locales": {code: {"text": pack[key], "examined": observed.get(code, {}).get(key, [])}
                        for code, pack in packages["packs"].items()},
        }
    for key, source in packages["catalogueSources"].items():
        rows["package." + key] = {
            "source": source["source"], "sourceSha256": source["sha256"],
            "locales": {code: {"text": pack[key], "examined": []} for code, pack in packages["cataloguePacks"].items()},
        }
    return rows


ROWS = decisions()


def apply(code, units, entries, conflicts, mt):
    filled = corrected = resolved = 0
    for uid, record in ROWS.items():
        desired = record["locales"].get(code)
        unit = units.get(uid)
        if (not desired or not unit or unit["source"] != record["source"]
                or unit["sourceSha256"] != record["sourceSha256"] or mt.sha_text(unit["source"]) != record["sourceSha256"]):
            continue
        value = desired["text"]
        literal = (code, uid, value) in (("mr", "pdf.kundliServer.dash", "-"), ("de", "package.customer.name", "Name"))
        if not literal and mt.valid(unit, value, code):
            raise ValueError("Invalid editorial text for " + code + "/" + uid)
        old = entries.get(uid)
        dispute = conflicts.get(uid)
        if old and old.get("reviewStatus") not in {"DRAFT_REVIEW_REQUIRED", "DRAFT_NATIVE_REVIEW_REQUIRED", "RETAINED_DISPLAY_TERM", "IMMUTABLE_SOURCE_LITERAL"}:
            continue
        if any(row and row.get("sourceSha256") != unit["sourceSha256"] for row in (old, dispute)):
            continue
        variants = set(dispute.get("candidates", [])) if dispute else set()
        if old:
            variants.add(old["text"])
        if variants - {value} - set(desired["examined"]):
            continue
        if old and old["text"] == value and not dispute:
            if "evidence" in desired:
                old["editorialEvidence"] = "SOURCE_BOUND_PROJECT_EDITORIAL"
                old["lexicalEvidence"] = desired["evidence"]
            continue
        filled += old is None
        corrected += bool(old and old["text"] != value)
        resolved += dispute is not None
        row = {"sourceSha256": unit["sourceSha256"], "text": value,
               "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED",
               "editorialEvidence": "SOURCE_BOUND_PROJECT_EDITORIAL"}
        if "evidence" in desired:
            row["lexicalEvidence"] = desired["evidence"]
        if literal:
            row["reviewStatus"] = "IMMUTABLE_SOURCE_LITERAL" if value == "-" else "RETAINED_DISPLAY_TERM"
        if variants - {value}:
            row["examinedPriorVariants"] = sorted(variants - {value})
        entries[uid] = row
        conflicts.pop(uid, None)
    return filled, corrected, resolved
