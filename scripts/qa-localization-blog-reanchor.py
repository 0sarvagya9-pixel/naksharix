"""Focused source-identity regression; synthetic drafts are not native approvals."""
import hashlib
import importlib.util
import json
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("reanchor", ROOT / "scripts/reanchor-localization-memory.py")
reanchor = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(reanchor)


def sha(value):
    return hashlib.sha256(value.encode() if isinstance(value, str) else value).hexdigest()


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def fixture(root, name, slug="one-guide", title="One guide", heading="Check the source", paragraph="Keep the exact amount 50 INR.", moved=False, duplicate=False):
    sections = [{"heading": heading, "paragraphs": [paragraph] * (2 if duplicate else 1)}]
    if moved:
        sections.insert(0, {"heading": "A new introduction", "paragraphs": ["An additional introduction."]})
    source = "export const blogPosts = " + compact([{"slug": slug, "title": title, "sections": sections}]) + ";\n"
    path = root / (name + ".ts")
    path.write_text(source)
    context = json.loads(subprocess.check_output(["node", str(ROOT / "scripts/localization-blog-context.mjs"), "--source", str(path)], text=True))
    units = [{k: row[k] for k in ["id", "source", "sourceSha256", "sourceRef"]} for row in context["rows"]]
    corpus = {"schemaVersion": 1, "units": units, "corpusSha256": sha(compact(units)), "targetLocales": ["fr"], "sourceHashes": {"lib/blog-content.ts": sha(source)}}
    return path, corpus


checks = []
reanchor.self_test()
checks.append("existing authored-source reanchor regressions")
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    old_path, old = fixture(root, "old")
    new_path, new = fixture(root, "new", moved=True)
    before, after = reanchor.checked_index(old), reanchor.checked_index(new)
    old_id = old["units"][0]["id"]
    new_id = new["units"][1]["id"]
    assert old_id not in reanchor.source_map(before, after), "Reproduce the ordinal-move omission without the contextual adapter"
    checks.append("original omission reproduced")
    old_context = reanchor.checked_blog_contexts(old_path, old, before)
    new_context = reanchor.checked_blog_contexts(new_path, new, after)
    assert reanchor.source_map(before, after, previous_blog_contexts=old_context, current_blog_contexts=new_context) == {old_id: new_id}
    checks.append("same article title section and text rebound")
    for label, override in [
        ("cross article", {"slug": "another-guide"}),
        ("changed title", {"title": "A different purpose"}),
        ("changed section", {"heading": "A different decision"}),
        ("changed text", {"paragraph": "Keep the exact amount 500 INR."}),
        ("ambiguous repeated paragraph", {"duplicate": True}),
    ]:
        path, corpus = fixture(root, label.replace(" ", "-"), moved=True, **override)
        index = reanchor.checked_index(corpus)
        context = reanchor.checked_blog_contexts(path, corpus, index)
        assert old_id not in reanchor.source_map(before, index, previous_blog_contexts=old_context, current_blog_contexts=context), label
        checks.append(label + " refused")
    old_path.write_text(old_path.read_text() + "// changed\n")
    try:
        reanchor.checked_blog_contexts(old_path, old, before)
        raise AssertionError("Stale source accepted")
    except ValueError as error:
        assert "match its corpus" in str(error)
    checks.append("stale source pin refused")
    old_path, old = fixture(root, "old")
    source_dir = root / "drafts"
    source_dir.mkdir()
    row = {"sourceSha256": before[old_id]["sourceSha256"], "text": "Conserver le montant exact de 50 INR.", "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED"}
    conflict = {"sourceSha256": row["sourceSha256"], "existingRetained": True, "candidates": [row["text"], "Garder exactement 50 INR."], "customProvenance": "synthetic preserved conflict"}
    pack = {"schemaVersion": 1, "locale": "fr", "corpusSha256": old["corpusSha256"], "releaseAuthorized": False, "entries": {old_id: row}, "conflicts": {old_id: conflict}, "missingIds": []}
    (source_dir / "fr.json").write_text(compact(pack))
    output = root / "out"
    reanchor.reanchor(old, new, source_dir, output, previous_blog_source=old_path, current_blog_source=new_path)
    result = json.loads((output / "fr.json").read_text())
    assert result["entries"] == {new_id: row}
    assert result["conflicts"] == {new_id: conflict}
    assert result["releaseAuthorized"] is False
    checks.append("exact draft conflict and release state preserved")
    first_bytes = (output / "fr.json").read_bytes()
    reanchor.reanchor(old, new, source_dir, output, previous_blog_source=old_path, current_blog_source=new_path)
    assert first_bytes == (output / "fr.json").read_bytes()
    checks.append("replay byte stable")
    try:
        reanchor.reanchor(old, new, source_dir, root / "bad", previous_blog_source=old_path)
        raise AssertionError("Partial source pair accepted")
    except ValueError as error:
        assert "Both exact blog sources" in str(error)
    checks.append("incomplete source pair refused")

print(json.dumps({"status": "PASS", "checks": checks, "count": len(checks), "nativeApprovalsAdded": 0, "runtimeAdmissions": 0}))
