"""Deterministic regressions; no inference, provider call, or native approval."""
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest import mock

SCRIPT = Path(os.environ.get("INDIC_TEST_SCRIPT", Path(__file__).with_name("localization-indic-recovery.py")))
SPEC = importlib.util.spec_from_file_location("indic_exact_reuse_test", SCRIPT)
indic = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(indic)


def unit(uid, source="View Couple Report"):
    return {"id": uid, "source": source, "sourceSha256": hashlib.sha256(source.encode()).hexdigest()}


def entry(u, text="युगल रिपोर्ट देखें"):
    return {"sourceSha256": u["sourceSha256"], "text": text,
            "reviewStatus": "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}


class ExactReuseTests(unittest.TestCase):
    def test_same_source_alias_preserves_existing_entry(self):
        a, b = unit("seo.first"), unit("seo.second")
        entries = {a["id"]: entry(a)}
        original = copy.deepcopy(entries[a["id"]])
        proof = indic.reuse_exact_text([a, b], entries, "hi")
        self.assertEqual(entries[a["id"]], original)
        self.assertEqual(entries[b["id"]]["text"], original["text"])
        self.assertEqual(proof[b["id"]]["donorIds"], [a["id"]])
        self.assertEqual(entries[b["id"]]["reviewStatus"], "DRAFT_NATIVE_REVIEW_REQUIRED")
        self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi"), {})

    def test_conflicting_translations_are_not_propagated(self):
        a, b, c = (unit("seo." + x) for x in ("a", "b", "c"))
        entries = {a["id"]: entry(a), b["id"]: entry(b, "दंपति रिपोर्ट देखें")}
        self.assertEqual(indic.reuse_exact_text([a, b, c], entries, "hi"), {})
        self.assertNotIn(c["id"], entries)

    def test_rejection_or_grant_hold_blocks_recipient_and_donor(self):
        a, b = unit("seo.a"), unit("seo.b")
        for held in (a["id"], b["id"]):
            entries = {a["id"]: entry(a)}
            self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi", {held}), {})
            self.assertNotIn(b["id"], entries)

    def test_stale_source_binding_and_different_source_text_are_refused(self):
        a, b = unit("seo.a"), unit("seo.b")
        entries = {a["id"]: {**entry(a), "sourceSha256": "0" * 64}}
        self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi"), {})
        entries = {a["id"]: entry(a)}
        b = {**b, "source": "View Your Report"}
        self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi"), {})

    def test_script_and_protected_tokens_are_revalidated(self):
        a, b = unit("seo.a"), unit("seo.b")
        for text in ("View Couple Report", "যুগল প্রতিবেদন দেখুন", "युगल Report देखें"):
            entries = {a["id"]: entry(a, text)}
            self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi"), {})
        a, b = unit("checkout.a", "Pay 500 INR"), unit("checkout.b", "Pay 500 INR")
        entries = {a["id"]: entry(a, "50 INR दें")}
        self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi"), {})

    def test_zodiac_identity_never_reuses_ordinary_word(self):
        a, b = unit("public.sign", "Aries"), unit("zodiac.aries", "Aries")
        entries = {a["id"]: entry(a, "मेष")}
        self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi"), {})
        self.assertNotIn(b["id"], entries)

    def test_canonical_placeholder_origin_is_preserved(self):
        for source in ("Puja", "Panchang"):
            a, b = unit("core.term", source), unit("public.term", source)
            entries = {a["id"]: indic.base.literal_canonical_entry(a)}
            proof = indic.reuse_exact_text([a, b], entries, "hi")
            self.assertEqual(proof[b["id"]]["donorIds"], [a["id"]])
            self.assertEqual(entries[b["id"]]["origin"], indic.base.PLACEHOLDER_ORIGIN)
            self.assertEqual(entries[b["id"]]["text"], source)

    def test_same_text_mixed_donors_keep_placeholder_provenance(self):
        a, b, c = (unit("public." + key, "Puja") for key in ("a", "b", "c"))
        entries = {a["id"]: indic.base.literal_canonical_entry(a), b["id"]: entry(b, "Puja")}
        indic.reuse_exact_text([a, b, c], entries, "hi")
        self.assertEqual(entries[c["id"]]["origin"], indic.base.PLACEHOLDER_ORIGIN)

    def test_existing_selected_recipient_is_immutable(self):
        a, b = unit("seo.a"), unit("seo.b")
        entries = {a["id"]: entry(a), b["id"]: entry(b, "पुराना चयन")}
        before = copy.deepcopy(entries)
        self.assertEqual(indic.reuse_exact_text([a, b], entries, "hi"), {})
        self.assertEqual(entries, before)

    def test_worker_materializes_duplicate_granted_id_without_extra_inference(self):
        # Exercise the actual main/save path with a synthetic local translator.
        # The old worker returned only two entries for three granted source IDs.
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "lib/localization").mkdir(parents=True)
            for name in ("core-language-packs.json", "zodiac-language-packs.json"):
                (root / "lib/localization" / name).write_text("{}")
            units = [unit("seo.a"), unit("seo.b"), unit("seo.c", "View Profile"), unit("seo.ungranted")]
            digest = hashlib.sha256(json.dumps(units, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()
            (root / "corpus.json").write_text(json.dumps({"schemaVersion": 1, "corpusSha256": digest, "units": units}))
            seed = root / "seed"
            seed.mkdir()
            (seed / "hi.json").write_text(json.dumps({"schemaVersion": 1, "locale": "hi", "corpusSha256": digest,
                "releaseAuthorized": False, "eligibleMissingIds": [u["id"] for u in units[:3]]}))
            model = root / "model"
            model.mkdir()
            (model / "source_vocabulary.json").write_text('["eng_Latn", "hin_Deva"]')
            (model / "synthetic.bin").write_bytes(b"synthetic-test-only")
            checksum = hashlib.sha256((model / "synthetic.bin").read_bytes()).hexdigest()
            prompts = []
            def translate(texts, *, tgt):
                self.assertEqual(tgt, "hin_Deva")
                prompts.extend(texts)
                table = {"View Couple Report": "युगल रिपोर्ट देखें", "View Profile": "प्रोफ़ाइल देखें"}
                return [table[text] for text in texts]
            old_cwd = Path.cwd()
            try:
                os.chdir(root)
                args = [str(SCRIPT), "--locale", "hi", "--model-dir", str(model), "--corpus", str(root / "corpus.json"),
                        "--seed-dir", str(seed), "--out", str(root / "out"), "--max-units", "28", "--seconds", "30"]
                with mock.patch.object(sys, "argv", args), mock.patch.object(indic, "HASHES", {"synthetic.bin": checksum}), \
                     mock.patch.dict(sys.modules, {"bhashantar": types.SimpleNamespace(translate=translate)}), mock.patch.dict(os.environ):
                    indic.main()
            finally:
                os.chdir(old_cwd)
            pack = json.loads((root / "out/hi.json").read_text())
            self.assertEqual(set(pack["entries"]), {u["id"] for u in units[:3]})
            self.assertEqual(prompts.count("View Couple Report"), 1)
            self.assertEqual(len(prompts), 2)
            self.assertFalse(pack["releaseAuthorized"])
            receipt = json.loads((root / "out/receipt.json").read_text())
            self.assertEqual(receipt["results"][0]["exactTextReused"], 1)
            self.assertEqual(receipt["nativeReviewPassed"], 0)
            self.assertEqual(receipt["providerCalls"], 0)


class PrivateAdmissionTests(unittest.TestCase):
    def setUp(self):
        import runpy
        self.api = runpy.run_path(str(Path(__file__).with_name("localization-reuse-exact-drafts.py")))
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.selection = self.root / "selection"
        self.selection.mkdir()
        self.units = [unit("seo.a"), unit("seo.b"), unit("seo.rejected", "View Profile")]
        digest = hashlib.sha256(json.dumps(self.units, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()
        self.corpus = self.root / "corpus.json"
        self.corpus.write_text(json.dumps({"schemaVersion": 1, "corpusSha256": digest, "units": self.units}))
        self.policy = self.root / "policy.json"
        self.policy.write_text(json.dumps({"sourceCorpusSha256": digest,
            "grants": {"hi": {"priority": [0, 1, 2], "engine": "indic"}}}))
        self.policy_hash = hashlib.sha256(self.policy.read_bytes()).hexdigest()
        self.write("hi.json", {"locale": "hi", "corpusSha256": digest, "releaseAuthorized": False,
            "nativeReviewPassed": 0, "entries": {"seo.a": entry(self.units[0])},
            "missingIds": ["seo.b", "seo.rejected"], "conflicts": {}})
        self.write("wave-sanitized-checkpoints.json", {"hi": {"engine": "indic", "locale": "hi",
            "sourceCommit": "a" * 40, "policySha256": self.policy_hash, "sourceCorpusSha256": digest,
            "releaseAuthorized": False, "nativeReviewPassed": 0, "runtimeAdmissions": 0,
            "generatedIndexes": [0], "rejectedIndexes": [2], "pendingIndexes": [1]}})
        self.write("wave-rejections.json", {"hi": [{"id": "seo.rejected", "reason": "MIXED_OR_WRONG_SCRIPT"}]})
        self.write("coverage.json", {"releaseAuthorized": False, "nativeReviewPassed": 0,
            "draftEntries": 1, "missing": 2, "conflicts": 0,
            "coverage": [{"locale": "hi", "draftEntries": 1, "missing": 2, "missingWithoutConflicts": 2}]})
        self.admission = {"status": "PRIVATE_MACHINE_DRAFTS_ADDED_ONLY", "releaseAuthorized": False,
            "nativeApprovalsAdded": 0, "runtimeAdmissions": 0, "policySha256": self.policy_hash,
            "sourceCorpusSha256": digest, "sourceCommit": "a" * 40, "runId": 1,
            "selected": 1, "missing": 2, "conflicts": 0}
        self.bind()

    def tearDown(self):
        self.temp.cleanup()

    def write(self, name, value):
        (self.selection / name).write_text(json.dumps(value))

    def bind(self):
        self.admission["outputFiles"] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
            for p in self.selection.iterdir() if p.name != "wave-admission.json"}
        self.write("wave-admission.json", self.admission)

    def recover(self):
        return self.api["recover"](self.selection, self.corpus, self.policy, self.root / "out")

    def test_recovery_preserves_prior_selection_rejection_and_receipts(self):
        before = {p.name: p.read_bytes() for p in self.selection.iterdir()}
        report = self.recover()
        self.assertEqual(report["addedExactTextDrafts"], 1)
        self.assertEqual((report["selected"], report["missing"], report["conflicts"]), (2, 1, 0))
        self.assertEqual(report["modelInferenceCalls"], 0)
        self.assertEqual(report["nativeApprovalsAdded"], 0)
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.selection.iterdir()})
        new = json.loads((self.root / "out/hi.json").read_text())
        self.assertEqual(new["missingIds"], ["seo.rejected"])
        self.assertEqual((self.root / "out/wave-sanitized-checkpoints.json").read_bytes(), before["wave-sanitized-checkpoints.json"])

    def test_tampered_input_or_policy_is_refused(self):
        with (self.selection / "hi.json").open("a") as stream:
            stream.write(" ")
        with self.assertRaisesRegex(ValueError, "INPUT_SELECTION_DIGEST_CHANGED"):
            self.recover()
        self.bind()
        with self.policy.open("a") as stream:
            stream.write(" ")
        with self.assertRaisesRegex(ValueError, "POLICY_CHANGED"):
            self.recover()

    def test_disputed_pending_id_is_not_filled(self):
        p = json.loads((self.selection / "hi.json").read_text())
        p["conflicts"]["seo.b"] = {"sourceSha256": self.units[1]["sourceSha256"]}
        self.write("hi.json", p)
        self.bind()
        with self.assertRaisesRegex(ValueError, "NO_ELIGIBLE_EXACT_REUSE"):
            self.recover()

    def test_wrong_locale_or_source_binding_is_refused(self):
        p = json.loads((self.selection / "hi.json").read_text())
        p["locale"] = "bn"
        self.write("hi.json", p)
        self.bind()
        with self.assertRaisesRegex(ValueError, "PACK_IDENTITY_CHANGED"):
            self.recover()
        p["locale"] = "hi"
        p["entries"]["seo.a"]["sourceSha256"] = "0" * 64
        self.write("hi.json", p)
        self.bind()
        with self.assertRaisesRegex(ValueError, "NO_ELIGIBLE_EXACT_REUSE"):
            self.recover()


if __name__ == "__main__":
    unittest.main()
