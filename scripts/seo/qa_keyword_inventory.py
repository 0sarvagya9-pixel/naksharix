"""Regression tests for keyword deduplication, rejection and byte-offset resume."""

import json
from pathlib import Path
from hashlib import sha256
import sqlite3
import tempfile
import unittest

# unittest discovers this imported TestCase in the existing native SEO QA step.
from qa_prepare_recovered_drafts import DraftAdapterTest
from attach_external_labels import validated_rows
from attach_cldr_zodiac import direct_names
from attach_localized_draft_terms import editorial_intent_matches
from keyword_inventory import (
    SCHEMA, ingest, normal_form, prepare_inventory, read_records, report, write_chunk,
)
from verify_placements import Page, block_text, fields_for, robot_allows, wildcard_robots


def candidate(text, *, topic="guide", locale="en", intent="informational"):
    return {
        "topic": topic, "locale": locale, "text": text, "kind": "canonical",
        "intent": intent, "evidence": "lib/guides.ts",
    }


class KeywordInventoryTest(unittest.TestCase):
    def setUp(self):
        self.connection = sqlite3.connect(":memory:")
        self.addCleanup(self.connection.close)
        self.connection.executescript(SCHEMA)
        self.source_digests = {"lib/guides.ts": "fixture-source-sha256"}
        self.snapshot = {
            "version": 1, "baselineCommit": "fixture", "sourceDigests": self.source_digests,
            "locales": [
                {"code": "en", "name": "English", "direction": "ltr"},
                {"code": "hi", "name": "Hindi", "direction": "ltr"},
                {"code": "fr", "name": "French", "direction": "ltr"},
            ],
            "topics": [
                {"id": "guide", "kind": "guide", "label": "Guide", "evidence": "lib/guides.ts",
                 "availability": "reference", "targets": {"en": "/learn/guide", "hi": "/hi/learn/guide"}},
                {"id": "tool", "kind": "calculator", "label": "Tool", "evidence": "lib/guides.ts",
                 "availability": "indexed_source", "targets": {"en": "/calculator"}},
                {"id": "held", "kind": "service", "label": "Service", "evidence": "lib/guides.ts",
                 "availability": "held", "targets": {}},
            ],
            "candidates": [candidate("Birth Chart")],
        }
        self.inventory, self.locales, self.topics = prepare_inventory(self.connection, self.snapshot)

    def test_normalization_preserves_native_marks_and_context(self):
        self.assertEqual(normal_form("  ＢＩＲＴＨ—Chart!  "), "birth chart")
        self.assertEqual(normal_form("जन्म-कुंडली?"), "जन्म कुंडली")
        self.assertNotEqual(normal_form("कुंडली"), normal_form("कंडली"))

    def test_resume_deduplicates_and_reports_competing_paths(self):
        entries = [
            candidate("Birth Chart"), candidate("ＢＩＲＴＨ Chart!"), candidate("Birth Chart", topic="tool"),
            candidate("जन्म कुंडली", locale="hi"), candidate("Birth Chart", locale="fr"),
            candidate("birth chart", locale="hi"), candidate("Birth Chart", locale="trp"),
            candidate("Reserve a service", topic="held", intent="transactional"),
        ]
        with tempfile.TemporaryDirectory() as directory:
            file = Path(directory) / "queries.ndjson"
            file.write_text("\n".join(json.dumps(row, ensure_ascii=False) for row in entries) + "\n", encoding="utf-8")
            self.connection.execute("INSERT INTO batch (inventory_id, id, label) VALUES (?, ?, ?)",
                                    (self.inventory, "fixture-batch", "queries.ndjson"))
            self.connection.commit()
            rows = read_records(file, 0, 0)
            first_chunk = [next(rows), next(rows)]
            rows.close()
            write_chunk(self.connection, self.inventory, "fixture-batch", first_chunk,
                        self.locales, self.topics, self.source_digests, True)
            resume_calls = []

            def reader(cursor, offset):
                resume_calls.append((cursor, offset))
                return read_records(file, cursor, offset)

            for _ in range(2):
                ingest(self.connection, self.inventory, "fixture-batch", "queries.ndjson", reader,
                       self.locales, self.topics, self.source_digests, external=True)
            self.assertEqual(resume_calls, [(2, first_chunk[-1][1])])

        summary = report(self.connection, self.inventory, self.locales, self.topics, True)
        self.assertEqual(summary["rawCandidates"], len(entries))
        self.assertEqual(summary["structurallyAcceptedUniqueLocaleKeywords"], 2)
        self.assertEqual(summary["duplicateKeywordRecords"], 2)
        self.assertEqual(summary["rejectionsByReason"], {
            "missing_hindi_script": 1, "same_as_english_source_needs_review": 1,
            "locale_out_of_scope": 1, "restricted_topic_commercial_claim": 1,
        })
        self.assertEqual(summary["candidateTargetConflicts"], [
            {"locale": "en", "keyword": "birth chart", "intent": "informational", "paths": ["/calculator", "/learn/guide"]}
        ])
        self.assertEqual(summary["integrity"], ["ok"])

    def test_rejects_an_indexable_target_for_held_topic(self):
        self.snapshot["topics"][2]["targets"]["en"] = "/held"
        with self.assertRaisesRegex(ValueError, "Unsafe SEO target"):
            prepare_inventory(self.connection, self.snapshot)
        self.assertEqual(self.connection.execute("SELECT count(*) FROM inventory").fetchone()[0], 1)

    def test_external_labels_keep_alternatives_and_reject_invalid_provenance(self):
        example = {
            "topic": "guide", "locale": "en", "text": "Birth chart",
            "kind": "canonical", "externalEntityId": "Q42", "revision": 1,
            "evidence": "https://www.wikidata.org/wiki/Q42",
        }
        input_rows = [
            example, example, {**example, "text": "Natal chart", "kind": "external_alias"},
            {**example, "locale": "trp"}, {**example, "revision": False},
            {**example, "evidence": "https://www.wikidata.org:444/wiki/Q42"},
        ]
        rows, rejected = validated_rows(input_rows, self.locales, self.topics)
        self.assertEqual([row[5] for row in rows], ["canonical", "external_alias"])
        self.assertEqual(rejected, {
            "repeated_observation": 1, "unresolved_topic_locale_or_kind": 1,
            "invalid_entity_revision": 1, "unresolved_wikidata_provenance": 1,
        })
        self.assertEqual(self.connection.execute("SELECT count(*) FROM keyword").fetchone()[0], 0)

    def test_cldr_uses_only_direct_default_approved_zodiac_short_names(self):
        xml = """<ldml><annotations>
        <annotation cp="♈">zodiac | ram</annotation>
        <annotation cp="♈" type="tts">मेष</annotation>
        <annotation cp="♉" type="tts">↑↑↑</annotation>
        <annotation cp="♊" type="tts" draft="provisional">Draft</annotation>
        <annotation cp="♋" type="tts" alt="variant">Alternative</annotation>
        <annotation cp="☀" type="tts">Sun</annotation>
        </annotations></ldml>"""
        self.assertEqual(direct_names(xml), {"♈": "मेष"})

    def test_editorial_queries_require_exact_source_file_hash_and_unique_topic(self):
        phrase = "What is Lagna?"
        digest = sha256(phrase.encode()).hexdigest()
        unit = {"id": "authored.example", "source": phrase, "sourceSha256": digest, "sourceRef": "lib/guides.ts:2"}
        packed = json.dumps([unit], ensure_ascii=False, separators=(",", ":")).encode()
        corpus = {"units": [unit], "corpusSha256": sha256(packed).hexdigest(), "sourceHashes": self.source_digests}
        en = {unit["id"]: {"text": phrase, "sourceSha256": digest, "reviewStatus": "SOURCE"}}
        item = {**candidate(phrase), "kind": "question"}
        self.snapshot["candidates"].append(item)
        def run():
            return editorial_intent_matches(self.snapshot, en, corpus, corpus["corpusSha256"])
        self.assertEqual(run(), {unit["id"]: ("guide", phrase, digest)})
        corpus["sourceHashes"] = {"lib/guides.ts": "obsolete"}
        self.assertEqual(run(), {})
        self.snapshot["answerPlacements"] = [{"topic": "guide", "locale": "en", "text": phrase}]
        self.assertEqual(run(), {unit["id"]: ("guide", phrase, digest)})
        self.snapshot["answerPlacements"][0]["text"] = "Reworded heading"
        self.assertEqual(run(), {})
        corpus["sourceHashes"] = self.source_digests
        self.snapshot["candidates"].append({**item, "topic": "tool"})
        self.assertEqual(run(), {})
        unit["source"] = "Revised question?"
        with self.assertRaisesRegex(ValueError, "source units"):
            run()

    def test_sitelink_titles_need_exact_locale_and_pinned_entity_revision(self):
        row = {"topic": "guide", "locale": "hi", "text": "जन्म कुंडली", "kind": "external_sitelink_title",
               "sourceSite": "hiwiki", "externalEntityId": "Q42", "revision": 7,
               "evidence": "https://www.wikidata.org/w/index.php?title=Q42&oldid=7"}
        out, rejected = validated_rows([row, {**row, "sourceSite": "enwiki"},
                                       {**row, "evidence": "https://www.wikidata.org/wiki/Q42"}], self.locales, self.topics)
        self.assertEqual(len(out), 1)
        self.assertEqual(rejected, {"unverified_language_specific_sitelink": 2})

    def test_placements_use_content_without_navigation_hidden_text_or_token_substrings(self):
        page = Page()
        page.feed('<html lang="en"><head><title>Birth Chart</title></head><body>'
                  '<nav><p>Secret alias</p></nav><main><h1>Birth <em>chart</em></h1>'
                  '<p>Learn about <strong>Rashi</strong>.</p><p hidden>Secret alias</p>'
                  '<script>Secret alias</script><p>charting</p></main></body></html>')
        blocks = block_text(page)
        self.assertEqual(set(fields_for("birth-chart", blocks)), {"title", "heading"})
        self.assertEqual(fields_for("Rashi", blocks), ["page_text"])
        self.assertEqual(fields_for("secret alias", blocks), [])
        self.assertEqual(fields_for("chartin", blocks), [])
        rules = wildcard_robots("User-agent: *\nAllow: /\nDisallow: /shop/orders\nAllow: /shop/orders-info$\n")
        self.assertFalse(robot_allows("/shop/orders", rules))
        self.assertTrue(robot_allows("/shop/orders-info", rules))


if __name__ == "__main__":
    unittest.main()
