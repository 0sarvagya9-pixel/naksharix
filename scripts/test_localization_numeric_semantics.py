"""Regression for signed/scaled/grouped values; no linguistic approval."""
import importlib.util
import unittest
from pathlib import Path

SPEC = importlib.util.spec_from_file_location(
    "numeric_semantic_rules", Path(__file__).with_name("localization-offline-mt.py")
)
rules = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(rules)


class NumericSemanticTests(unittest.TestCase):
    def assert_tokens(self, source, target, expected):
        self.assertEqual(rules.protected_tokens_match({"source": source}, target), expected)

    def test_negative_sign_flip(self):
        self.assert_tokens("Latitude -25", "अक्षांश +२५", False)

    def test_negative_sign_drop(self):
        self.assert_tokens("Latitude -25", "अक्षांश २५", False)

    def test_positive_sign_flip(self):
        self.assert_tokens("Offset +5", "अंतर -५", False)

    def test_positive_and_negative_native_digits(self):
        self.assert_tokens("Values -25 and +5", "मान -२५ और +५", True)

    def test_spaced_unary_signs_preserve_value_and_polarity(self):
        for space in [" ", "\t", "\u00a0", "\u202f"]:
            self.assert_tokens("Offset +5.5", "अंतर +" + space + "५.५", True)
            self.assert_tokens("Value -25", "मान -" + space + "२५", True)
            self.assert_tokens("Value −25", "मान −" + space + "२५", True)
            self.assert_tokens("Offset +5.5", "अंतर -" + space + "५.५", False)
            self.assert_tokens("Value -25", "मान +" + space + "२५", False)
        self.assert_tokens("Offset +5.5", "अंतर ५.५", False)
        self.assert_tokens("Offset 5.5", "अंतर + ५.५", False)

    def test_han_adjacent_labels_preserve_signs(self):
        self.assert_tokens("Offset +5.5", "偏移为+5.5", True)
        self.assert_tokens("Offset -5.5", "偏移為-5.5", True)
        self.assert_tokens("Offset −5.5", "偏移为−5.5", True)
        self.assert_tokens("Offset +5.5", "偏移为-5.5", False)
        self.assert_tokens("Offset -5.5", "偏移為+5.5", False)
        self.assert_tokens("Offset -5.5", "偏移为5.5", False)
        self.assert_tokens("Offset 5.5", "偏移為-5.5", False)

    def test_dotted_and_combining_letter_identifier_hyphens(self):
        # Synthetic labels exercise the lexer; they do not approve an encoding
        # name translation or import any private candidate's prose.
        self.assert_tokens("ABC-8", "A. B. C.-8", True)
        self.assert_tokens("ABC-8", "का.-८", True)
        self.assert_tokens("ABC-8", "ཀི-8", True)
        self.assert_tokens("ABC-8", "का-८", True)
        self.assert_tokens("ABC-8", "A. B. C.-9", False)
        self.assert_tokens("ABC-8", "A. B. C. -8", False)
        self.assert_tokens("ABC-8", "ཀི - 8", False)
        self.assert_tokens("Value 8", "मान \u0301-8", False)

    def test_spaced_range_and_signed_list_are_distinct(self):
        self.assert_tokens("Range 18-25", "सीमा १८ - २५", True)
        self.assert_tokens("Values 25 and -5", "मान २५ -५", True)
        self.assert_tokens("Values 25 and -5", "मान २५ ५", False)
        self.assert_tokens("Values 25 and -5", "मान २५ +५", False)

    def test_unicode_minus_preserved(self):
        self.assert_tokens("Value −25", "मान −२५", True)
        self.assert_tokens("Value −25", "मान +२५", False)

    def test_utc_offset_keeps_sign(self):
        self.assert_tokens("UTC+5:30", "UTC+५:३०", True)
        self.assert_tokens("UTC+5:30", "UTC-५:३०", False)

    def test_gmt_offset_keeps_sign(self):
        self.assert_tokens("GMT-5", "GMT-५", True)
        self.assert_tokens("GMT-5", "GMT+५", False)

    def test_word_hyphens_do_not_create_negative_quantities(self):
        self.assert_tokens("A 3-by-3 layout", "३ गुणा ३ व्यवस्था", True)

    def test_range_hyphens_do_not_create_negative_quantities(self):
        self.assert_tokens("Ages 18-25", "आयु १८–२५", True)
        self.assert_tokens("Ages 18 – 25", "आयु १८ - २५", True)

    def test_local_ordinal_suffix(self):
        self.assert_tokens("The 21st day", "२१वें दिन", True)

    def test_loss_of_percent(self):
        self.assert_tokens("Save 25%", "२५ बचाएँ", False)

    def test_percent_to_per_mille(self):
        self.assert_tokens("Save 25%", "२५‰ बचाएँ", False)

    def test_percent_with_native_digits_and_typographic_space(self):
        for target in ["२५%", "२५ %", "२५\u00a0%", "२५\u202f%"]:
            self.assert_tokens("Save 25%", target, True)

    def test_per_mille_and_per_ten_thousand_stay_distinct(self):
        self.assert_tokens("Rate 2‰", "दर २‰", True)
        self.assert_tokens("Rate 2‰", "दर २‱", False)

    def test_arabic_percent_sign_is_not_assumed_identical(self):
        self.assert_tokens("Rate 2٪", "दर २٪", True)
        self.assert_tokens("Rate 2٪", "दर २%", False)

    def test_percent_attachment_to_quantity(self):
        self.assert_tokens("25% and 3", "२५ और ३%", False)

    def test_percent_suffix_does_not_swallow_format_placeholder(self):
        self.assert_tokens("Value 25%s", "मान २५%s", True)
        self.assert_tokens("Value 25%s", "मान २५%", False)
        self.assertEqual(rules.protected("Value 25%s"), ["%s", "25"])

    def test_complete_grouped_number_cannot_be_split(self):
        self.assert_tokens("Count 1,234,567", "गिनती १,२३४ और ५६७", False)

    def test_complete_indian_grouping_is_preserved(self):
        self.assert_tokens("Count 12,34,567", "गिनती १२,३४,५६७", True)

    def test_grouping_must_not_change(self):
        self.assert_tokens("Count 12,34,567", "गिनती १,२३४,५६७", False)

    def test_decimal_after_grouped_integer(self):
        self.assert_tokens("Total 1,234,567.50", "कुल १,२३४,५६७.५०", True)
        self.assert_tokens("Total 1,234,567.50", "कुल १,२३४ और ५६७.५०", False)

    def test_version_chain_must_not_be_split(self):
        self.assert_tokens("Version 1.2.3", "संस्करण १.२.३", True)
        self.assert_tokens("Version 1.2.3", "संस्करण १.२ और ३", False)

    def test_repeated_complete_numeric_values(self):
        self.assert_tokens("1,234,567 and 1,234,567", "१,२३४,५६७ और १,२३४,५६७", True)
        self.assert_tokens("1,234,567 and 1,234,567", "१,२३४,५६७", False)

    def test_added_nondecimal_numeric_characters(self):
        for number in ["²", "②", "Ⅱ", "½"]:
            self.assert_tokens("Home", "घर " + number, False)

    def test_exact_nondecimal_numeral_and_multiplicity(self):
        self.assert_tokens("Part Ⅱ", "भाग Ⅱ", True)
        self.assert_tokens("Part Ⅱ", "भाग Ⅱ Ⅱ", False)
        self.assert_tokens("Part Ⅱ", "भाग 2", False)

    def test_superscript_changes_are_not_hidden(self):
        self.assert_tokens("Value 2²", "मान २²", True)
        self.assert_tokens("Value 2²", "मान २³", False)

    def test_protected_literal_bodies_are_not_normalized(self):
        for source, target in [
            ("URL https://example.org/v1.2.3?q=-25%", "https://example.org/v१.२.३?q=-25%"),
            ("Email a2@example.org", "a२@example.org"),
            ("Keep {value2}", "{value२}"),
            ("Keep {{ value2 }}", "{{ value२ }}"),
        ]:
            self.assert_tokens(source, target, False)

    def test_nondecimal_inside_exact_protected_literal_is_counted_once(self):
        for text in ["Open https://example.org/x²", "Keep {{ value² }}"]:
            tokens = rules.protected(text)
            self.assertEqual(len(tokens), 1)
            self.assertFalse(tokens[0].startswith("NONDECIMAL_NUMERAL:"))
            self.assert_tokens(text, text, True)

    def test_mask_restore_preserves_original_sign_scale_and_group_bytes(self):
        source = "Values -२५.५% and +५‰ with १२,३४,५६७.५० at UTC+५:३० {value2}"
        masked, tokens = rules.mask_protected(source)
        self.assertIn("-२५.५%", tokens)
        self.assertIn("+५‰", tokens)
        self.assertIn("१२,३४,५६७.५०", tokens)
        self.assertEqual(rules.restore_protected(masked, tokens), source)

    def test_mask_restore_preserves_spaced_signs_and_identifier_bytes(self):
        source = "值为+ ५.५ and A. B. C.-8 with -\u202f२५% at https://example.org/-8?q=+5 {x8}"
        masked, tokens = rules.mask_protected(source)
        self.assertIn("+ ५.५", tokens)
        self.assertIn("-\u202f२५%", tokens)
        self.assertIn("https://example.org/-8?q=+5", tokens)
        self.assertEqual(rules.restore_protected(masked, tokens), source)

    def test_full_validator_refuses_semantic_mismatch(self):
        self.assertEqual(rules.valid({"source": "Latitude -25"}, "अक्षांश २५", "hi"), "PROTECTED_TOKEN_MISMATCH")
        self.assertEqual(rules.valid({"source": "Save 25%"}, "२५ बचाएँ", "hi"), "PROTECTED_TOKEN_MISMATCH")


if __name__ == "__main__":
    unittest.main(verbosity=2)
