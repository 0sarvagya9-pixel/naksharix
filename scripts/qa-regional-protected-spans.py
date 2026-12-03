"""Test the immutable-field adapter and independently audit actual inference outputs.

Usage: python scripts/qa-regional-protected-spans.py PROBE_JSON HANDOFF_JSON
"""
import copy
import importlib.util
import json
import re
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("reviewer", HERE / "review-regional-protected-spans.py")
reviewer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reviewer)
adapter = reviewer.probe

# Independent, declared answers for the frozen fixtures, including occurrence order.
EXPECTED = {
    "payment.token": ["{amount}", "INR"],
    "account.security": ["OTP"],
    "reserve.token": ["OTP", "{code}"],
    "heldout.bank.positive": ["{order_id}", "725", "INR"],
    "heldout.bank.negative": ["{order_id}", "725", "INR"],
    "heldout.download": ["PDF", "{url}"],
    "heldout.security": ["OTP", "{code}", "support@example.org"],
}
FIELD = re.compile(
    r"[a-z_]+@[a-z]+[.][a-z]+|\{[a-z_]+\}|(?<![A-Za-z])(?:OTP|INR|PDF|GST|UTC|UPI)(?![A-Za-z])|[0-9]+"
)
SYNTHETIC = {"id": "test", "source": "Keep your OTP private."}


class AdapterTests(unittest.TestCase):
    def test_repeated_and_adjacent_slots_are_exact(self):
        source = "Send  OTP {code} 725 INR to {code}."
        pieces = adapter.split_fields(source)
        decoded = {"Send": {"text": "भेजें"}, "to": {"text": "पर"}}
        self.assertEqual(adapter.render_spans(pieces, decoded), "भेजें  OTP {code} 725 INR पर {code}.")
        self.assertEqual(adapter.render_spans(adapter.split_fields("OTP{code}"), {}), "OTP{code}")

    def test_reject_empty_and_invented_fields(self):
        pieces = adapter.split_fields("Keep OTP")
        for text, reason in [(" ", "EMPTY_TRANSLATED_SPAN"), ("रखें 9", "GENERATED_EXTRA_PROTECTED_FIELD"),
                             ("रखें OTP", "GENERATED_EXTRA_PROTECTED_FIELD")]:
            with self.subTest(text=text), self.assertRaisesRegex(ValueError, reason):
                adapter.render_spans(pieces, {"Keep": {"text": text}})

    def test_hindi_english_and_repetition_fail(self):
        hindi = "अपना OTP रखें।"
        self.assertIn("HINDI_CONTROL_UNAVAILABLE_OR_EQUIVALENT",
                      adapter.gate(SYNTHETIC, "अपना OTP रखें!", "bgc", hindi, False))
        self.assertIn("SOURCE_ECHO", adapter.gate(SYNTHETIC, SYNTHETIC["source"], "bgc", hindi, False))
        self.assertIn("UNCONFIRMED_DEVANAGARI", adapter.gate(SYNTHETIC, "Keep OTP", "anp", hindi, False))
        repeated = "OTP " + "रखें यहाँ आज " * 5
        self.assertIn("REPETITION", adapter.gate(SYNTHETIC, repeated, "anp", hindi, False))
        self.assertIn("DECODING_LIMIT", adapter.gate(SYNTHETIC, hindi, "anp", "दूसरा", True))

    def test_unavailable_controls_and_cross_target_matches_hold(self):
        self.assertIn("HINDI_LEXICAL_CONTROL_UNAVAILABLE", reviewer.additional_controls("अपना OTP रखें", None, set()))
        self.assertIn("HINDI_LEXICAL_CONTROL_EQUIVALENT",
                      reviewer.additional_controls("अपना OTP रखें", "अपना PDF रखें।", {"a"}))
        self.assertIn("SHARED_LEXICAL_OUTPUT_ACROSS_THREE_OR_MORE_TARGETS",
                      reviewer.additional_controls("अपना OTP रखें", "अलग", {"a", "b", "c"}))


class EvidenceTests(unittest.TestCase):
    def test_complete_pairs_and_measured_outcomes(self):
        self.assertEqual(len(probe["rows"]), 56)
        for tag in adapter.LOCALES:
            rows = [r for r in probe["rows"] if r["locale"] == tag]
            self.assertCountEqual([r["id"] for r in rows], EXPECTED)
            self.assertEqual(len({r["targetTokenId"] for r in rows}), 1)
        self.assertEqual(len({r["targetTokenId"] for r in probe["rows"]}), len(adapter.LOCALES))
        for row in probe["rows"]:
            expected = EXPECTED[row["id"]]
            self.assertEqual(FIELD.findall(row["source"]), expected)
            self.assertEqual(FIELD.findall(row["candidate"]), expected)
            self.assertEqual(sorted(FIELD.findall(row["wholeSentence"])) == sorted(expected),
                             row["wholeSentencePreservesTokens"])
            for part in row["components"]:
                if part["kind"] == "literal":
                    self.assertNotIn("decoded", part)
        regional = [r for r in probe["rows"] if r["locale"] != "hin"]
        for group in ("allRegional", "newHeldout"):
            sample = regional if group == "allRegional" else [r for r in regional if r["group"] == "new-heldout"]
            direct = sum(FIELD.findall(r["wholeSentence"]) == EXPECTED[r["id"]] for r in sample)
            immutable = sum(FIELD.findall(r["candidate"]) == EXPECTED[r["id"]] for r in sample)
            self.assertEqual(len(sample), probe["stats"][group]["comparisonPairs"])
            self.assertGreater(immutable, direct)
            print(f"{group} source-order exact: {direct}/{len(sample)} whole sentence, {immutable}/{len(sample)} immutable fields")

    def test_reproduce_every_assembly(self):
        for row in probe["rows"]:
            pieces = adapter.split_fields(row["source"])
            decoded = {p["source"].strip(): {"text": p["decoded"]} for p in row["components"] if "decoded" in p}
            self.assertEqual(adapter.render_spans(pieces, decoded), row["candidate"])

    def test_complete_fail_closed_handoff(self):
        self.assertEqual(handoff, reviewer.handoff(probe, adapter.draft.sha_file(probe_path)))
        self.assertEqual(len(handoff["items"]), 49)
        self.assertIs(handoff["publicationAuthorized"], False)
        self.assertEqual(handoff["nativeQualifiedTargets"], [])
        for row in handoff["items"]:
            self.assertIn(row["disposition"], {"REJECT", "SEMANTIC_AND_NATIVE_REVIEW_REQUIRED"})
            self.assertEqual(row["disposition"] == "REJECT", bool(row["automatedReasons"]))
            self.assertIs(row["corpusAdmission"], False)
            for key in ("runtimeDisplayText", "nativeReviewEvidence", "semanticReviewEvidence", "fallbackLocale"):
                self.assertIsNone(row[key])

    def test_tampered_evidence_fails_closed(self):
        for mutation in ("row", "duplicate", "source", "approval", "rule", "model"):
            changed = copy.deepcopy(probe)
            if mutation == "row":
                changed["rows"].pop()
            elif mutation == "duplicate":
                changed["rows"].append(changed["rows"][0])
            elif mutation == "source":
                changed["rows"][0]["source"] += "!"
            elif mutation == "approval":
                changed["rows"][0]["nativeApproval"] = True
            elif mutation == "rule":
                changed["originalRulesSHA256"] = "invalid"
            else:
                changed["modelRevision"] = "invalid"
            with self.subTest(mutation=mutation), self.assertRaises(ValueError):
                reviewer.handoff(changed, "test")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    probe_path, handoff_path = map(Path, sys.argv[1:])
    probe = json.loads(probe_path.read_text())
    handoff = json.loads(handoff_path.read_text())
    unittest.main(argv=[sys.argv[0]], verbosity=2)
