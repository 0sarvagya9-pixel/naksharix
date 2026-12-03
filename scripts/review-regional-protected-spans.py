"""Build the non-production reviewer handoff from a complete paired inference run.

Usage: python scripts/review-regional-protected-spans.py PROBE_JSON HANDOFF_JSON
"""
import hashlib
import importlib.util
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("span_probe", HERE / "qualify-regional-protected-spans.py")
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def lexical_key(text):
    return probe.language_key(probe.draft.PROTECTED.sub(" ", text or ""))


def additional_controls(candidate, hindi, parallel):
    key = lexical_key(candidate)
    if not key:
        return ["NO_LEXICAL_CONTENT"]
    if not lexical_key(hindi):
        return ["HINDI_LEXICAL_CONTROL_UNAVAILABLE"]
    flags = []
    if key == lexical_key(hindi):
        flags.append("HINDI_LEXICAL_CONTROL_EQUIVALENT")
    if len(parallel) >= 3:
        flags.append("SHARED_LEXICAL_OUTPUT_ACROSS_THREE_OR_MORE_TARGETS")
    return flags


def handoff(report, probe_digest):
    fixture_path = probe.FIXTURES / "regional-protected-spans.json"
    units = {u["id"]: u for u in probe.draft.read(fixture_path)}
    if report["fixtureSHA256"] != probe.draft.sha_file(fixture_path):
        raise ValueError("Fixture fingerprint mismatch")
    if report["originalRulesSHA256"] != probe.draft.sha_file(HERE / "localization-offline-mt.py"):
        raise ValueError("Quality rules fingerprint mismatch")
    manifest_path = probe.FIXTURES / "opus-regional-manifest.json"
    if report["modelManifestSHA256"] != probe.draft.sha_file(manifest_path):
        raise ValueError("Model manifest fingerprint mismatch")
    if report["modelRevision"] != probe.draft.read(manifest_path)["revision"]:
        raise ValueError("Model revision mismatch")
    rows = report["rows"]
    index = {(row["id"], row["locale"]): row for row in rows}
    expected = {(uid, tag) for uid in units for tag in probe.LOCALES}
    if len(index) != len(rows) or index.keys() != expected:
        raise ValueError("Expected exactly one observed row per fixture and language, including Hindi")
    parallel = defaultdict(set)
    for row in rows:
        unit = units[row["id"]]
        if row["source"] != unit["source"] or row["sourceSha256"] != sha(unit["source"]):
            raise ValueError("Unbound source text")
        if row["eligibleForCorpus"] or row["publicationAuthorized"] or row["nativeApproval"] or row["semanticApproval"]:
            raise ValueError("Probe cannot confer approvals")
        if row["locale"] != "hin":
            parallel[(row["id"], lexical_key(row["candidate"]))].add(row["locale"])

    items = []
    for (uid, locale), row in sorted(index.items()):
        if locale == "hin":
            continue
        output = row["candidate"]
        hindi = index[(uid, "hin")]["candidate"]
        others = parallel[(uid, lexical_key(output))]
        reasons = list(row["candidateChecks"])
        for issue in additional_controls(output, hindi, others):
            if issue not in reasons:
                reasons.append(issue)
        opposite = units[uid].get("opposite")
        if opposite and output and lexical_key(output) == lexical_key(index[(opposite, locale)]["candidate"]):
            reasons.append("OPPOSITE_POLARITY_LEXICAL_COLLISION")
        items.append({
            "id": uid, "locale": locale, "group": row["group"], "sourceSha256": row["sourceSha256"],
            "source": row["source"], "candidateForReviewer": output,
            "candidateSha256": sha(output) if output else None,
            "hindiControlForReviewer": hindi, "sameLexicalOutputTargetTags": sorted(others) if output else [],
            "pairedOppositeSourceId": opposite, "automatedReasons": reasons,
            "disposition": "REJECT" if reasons else "SEMANTIC_AND_NATIVE_REVIEW_REQUIRED",
            "nativeReviewEvidence": None, "semanticReviewEvidence": None,
            "runtimeDisplayText": None, "fallbackLocale": None, "corpusAdmission": False,
        })
    by_locale = {
        locale: dict(Counter(r["disposition"] for r in items if r["locale"] == locale))
        for locale in probe.LOCALES if locale != "hin"
    }
    return {
        "schemaVersion": 1, "purpose": "ML-08 non-production human review handoff",
        "inputProbeSHA256": probe_digest, "model": report["model"], "modelRevision": report["modelRevision"],
        "fixtureSHA256": report["fixtureSHA256"], "originalRulesSHA256": report["originalRulesSHA256"],
        "statusByTargetLocale": by_locale, "nativeQualifiedTargets": [],
        "publicationAuthorized": False, "sourceOriginalsMutated": False,
        "unchangedAcceptanceCriteria": {
            "1-model-identity-revision": "Pinned original model revision.",
            "2-license-commercial-use": "Retain original license and commercial-use review.",
            "3-model-file-hashes": "Checked pinned files before inference.",
            "4-target-vocabulary": "Force and verify the exact first input token for each target.",
            "5-held-out-inference": "Paired actual inference on four previously unseen protected-field prompts.",
            "6-language-script-meaning": "Run script controls. Independent language identity and meaning evaluation remain required.",
            "7-protected-tokens": "Preserve literal values, multiplicity and exact source order.",
            "8-negation-and-payment": "Opposing payment prompts detect collisions. Human assessment of meaning and disclosure remains required.",
            "9-astrology-terminology": "Retain original terminology fixtures. This protected-field probe provides no terminology approval.",
            "10-Hindi-echo-hallucinations": "Compare independent Hindi output and source echoes. Repetition checks cannot certify faithfulness.",
            "11-record-failures": "Preserve all rows and each machine rejection reason.",
            "12-native-evaluation": "Require qualified native evaluation before any model can enter the production corpus.",
        },
        "scope": "This narrower protected-field probe contributes structural measurements only. Shared lexical outputs are conservative holds, not language identification. No Hindi or source fallback is emitted.",
        "items": items,
    }


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    source, destination = map(Path, sys.argv[1:])
    probe.draft.write(destination, handoff(json.loads(source.read_text()), probe.draft.sha_file(source)))
