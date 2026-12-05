"""Protect numeric values while permitting localized decimal digit shapes.

These are validator tests, not linguistic or production-release acceptance.
No model, provider, network, or private translation data is required.
"""
import importlib.util
import unittest
from pathlib import Path


SPEC = importlib.util.spec_from_file_location(
    "decimal_token_rules", Path(__file__).with_name("localization-offline-mt.py")
)
rules = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(rules)


class DecimalTokenTests(unittest.TestCase):
    def assert_tokens(self, source, translated, expected):
        self.assertEqual(rules.protected_tokens_match({"source": source}, translated), expected)

    def test_hindi_count(self):
        self.assert_tokens("Read 12 reports", "१२ रिपोर्ट पढ़ें", True)

    def test_hindi_amount(self):
        self.assert_tokens("Total 500 INR", "कुल ५०० INR", True)

    def test_hindi_decimal(self):
        self.assert_tokens("Angle 12.5 degrees", "कोण १२.५ डिग्री", True)

    def test_bengali_count(self):
        self.assert_tokens("Read 12 reports", "১২টি রিপোর্ট পড়ুন", True)

    def test_arabic_decimal_digits(self):
        self.assert_tokens("Read 12 reports", "اقرأ ١٢ تقريرًا", True)

    def test_extended_arabic_decimal_digits(self):
        self.assert_tokens("Read 12 reports", "۱۲ گزارش را بخوانید", True)

    def test_ascii_remains_valid(self):
        self.assert_tokens("Read 12 reports", "12 रिपोर्ट पढ़ें", True)

    def test_grouping_is_preserved(self):
        self.assert_tokens("Total 1,500 INR", "कुल १,५०० INR", True)

    def test_repeated_values_are_preserved(self):
        self.assert_tokens("2 adults and 2 children", "२ वयस्क और २ बच्चे", True)

    def test_changed_value_is_rejected(self):
        self.assert_tokens("Read 12 reports", "१३ रिपोर्ट पढ़ें", False)

    def test_extra_hindi_value_is_rejected(self):
        self.assert_tokens("Read 12 reports", "12 रिपोर्ट पढ़ें ९", False)

    def test_extra_arabic_value_is_rejected(self):
        self.assert_tokens("Read reports", "اقرأ ٩ تقارير", False)

    def test_extra_native_value_without_source_number_is_rejected(self):
        self.assert_tokens("Read reports", "९ रिपोर्ट पढ़ें", False)

    def test_missing_number_is_rejected(self):
        self.assert_tokens("Read 12 reports", "रिपोर्ट पढ़ें", False)

    def test_duplicate_number_is_rejected(self):
        self.assert_tokens("Read 12 reports", "१२ १२ रिपोर्ट पढ़ें", False)

    def test_dropped_repeated_number_is_rejected(self):
        self.assert_tokens("2 adults and 2 children", "२ वयस्क और बच्चे", False)

    def test_decimal_change_is_rejected(self):
        self.assert_tokens("Angle 12.5 degrees", "कोण १२.६ डिग्री", False)

    def test_separator_change_is_rejected(self):
        self.assert_tokens("Angle 12.5 degrees", "कोण १२,५ डिग्री", False)

    def test_leading_zero_is_preserved(self):
        self.assert_tokens("Code 0012", "कोड १२", False)

    def test_url_digits_are_not_rewritten(self):
        self.assert_tokens("Open https://example.org/report/12", "https://example.org/report/१२ खोलें", False)

    def test_placeholder_digits_are_not_rewritten(self):
        self.assert_tokens("Open {report12}", "{report१२} खोलें", False)

    def test_double_placeholder_digits_are_not_rewritten(self):
        self.assert_tokens("Open {{ report12 }}", "{{ report१२ }} खोलें", False)

    def test_email_digits_are_not_rewritten(self):
        self.assert_tokens("Email care12@example.org", "care१२@example.org को लिखें", False)

    def test_missing_brand_token_is_rejected(self):
        self.assert_tokens("Read 12 PDF reports", "१२ रिपोर्ट पढ़ें", False)

    def test_mask_restore_keeps_original_native_number_bytes(self):
        source = "Read १२ reports at https://example.org/report/12 with {name2}"
        masked, tokens = rules.mask_protected(source)
        self.assertIn("१२", tokens)
        self.assertEqual(rules.restore_protected(masked, tokens), source)

    def test_full_validator_accepts_hindi_digit_shape(self):
        self.assertIsNone(rules.valid({"source": "Read 12 PDF reports"}, "१२ PDF रिपोर्ट पढ़ें", "hi"))

    def test_full_validator_rejects_hidden_extra_hindi_number(self):
        self.assertEqual(rules.valid({"source": "Read 12 reports"}, "12 रिपोर्ट पढ़ें ९", "hi"), "PROTECTED_TOKEN_MISMATCH")


if __name__ == "__main__":
    unittest.main(verbosity=2)
