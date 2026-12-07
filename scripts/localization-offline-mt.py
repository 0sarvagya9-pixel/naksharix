"""CPU-only draft translation of public Naksharix source. Never promotes a locale.

Model: Google MADLAD-400-3B-MT (Apache-2.0), CTranslate2 INT8 data conversion.
https://huggingface.co/google/madlad400-3b-mt
https://huggingface.co/cstr/madlad400-3b-ct2-int8/tree/724392861bbe8d3d43fc0407ca1e4975f80a3e57

No customer data, production credentials, remote executable model code, or paid
inference APIs. Unknown language/script or incomplete translation fails closed.
"""
import argparse
import hashlib
import json
import re
import runpy
import sys
import time
import unicodedata
from pathlib import Path

# This validator is also imported by file path from independent worker scripts.
punctuation_replaces_prose = runpy.run_path(
    str(Path(__file__).with_name("localization_text_quality.py"))
)["punctuation_replaces_prose"]

REPO = "cstr/madlad400-3b-ct2-int8"
REVISION = "724392861bbe8d3d43fc0407ca1e4975f80a3e57"
CHECKSUMS = {
    "model.bin": "890ed3b7e4654dcf1b9e7f2ce6ce641447462e782881e81aac443568eb1ca702",
    "tokenizer.json": "a2799ccc696b752ba00c34f58726bfe253a04921ceb6cfc620400f560474790b",
}
MODEL_FILES = ["config.json", "model.bin", "shared_vocabulary.json", "tokenizer.json"]
ALIASES = {"kok": "gom", "nb": "no", "he": "iw", "zh-Hans": "zh", "zh-Hant": "zh_Hant"}
# Explicit scripts matter especially for low-resource Indian languages.
SCRIPTS = {
    "brx": (0x0900, 0x097F), "doi": (0x0900, 0x097F),
    "kok": (0x0900, 0x097F), "ks": (0x0600, 0x06FF),
    "sd": (0x0600, 0x06FF), "sat": (0x1C50, 0x1C7F),
    "mni": (0xABC0, 0xABFF), "ar": (0x0600, 0x06FF),
    "ur": (0x0600, 0x06FF), "fa": (0x0600, 0x06FF),
    "ta": (0x0B80, 0x0BFF), "te": (0x0C00, 0x0C7F),
    "kn": (0x0C80, 0x0CFF), "ml": (0x0D00, 0x0D7F),
    "bn": (0x0980, 0x09FF), "as": (0x0980, 0x09FF),
    "pa": (0x0A00, 0x0A7F), "gu": (0x0A80, 0x0AFF),
    "or": (0x0B00, 0x0B7F), "hi": (0x0900, 0x097F),
    "mr": (0x0900, 0x097F), "ne": (0x0900, 0x097F),
    "mai": (0x0900, 0x097F), "sa": (0x0900, 0x097F),
    "ckb": (0x0600, 0x06FF), "ps": (0x0600, 0x06FF),
    "prs": (0x0600, 0x06FF), "dv": (0x0780, 0x07BF),
    "km": (0x1780, 0x17FF), "lo": (0x0E80, 0x0EFF),
    "my": (0x1000, 0x109F), "si": (0x0D80, 0x0DFF),
    "bo": (0x0F00, 0x0FFF), "dz": (0x0F00, 0x0FFF),
    "am": (0x1200, 0x137F), "ti": (0x1200, 0x137F),
    "yi": (0x0590, 0x05FF), "he": (0x0590, 0x05FF),
    # Registry editions of Tulu and Kodava use Kannada script.
    "tcy": (0x0C80, 0x0CFF), "kfa": (0x0C80, 0x0CFF),
}
# Only numeric spans use Unicode decimal digits. Keep ASCII word boundaries
# for literal identifiers beside Indic text, and match whole URLs/templates
# before numbers so their bytes can never be normalized by the comparator.
# Preserve complete punctuation-separated numeric chains. Their separators may
# mean grouping, a decimal point, or a version; do not guess or split a chain
# into independently reorderable numbers. Numeric comparison distinguishes a
# unary ASCII minus from a word/range hyphen using its surrounding characters.
# Plus and mathematical minus signs may adjoin unspaced labels. Horizontal
# space around a sign/suffix is formatting; it never changes the signed value.
# A percent/per-mille suffix belongs to its quantity, including typographic space.
DECIMAL_NUMBER_PATTERN = (r"(?:[+−-][ \t\u00a0\u202f]*)?"
                          r"(?u:\d+(?:[.,]\d+)*)"
                          r"(?:[ \t\u00a0\u202f]*(?:%(?![sdif])|[‰‱٪]))?")
DECIMAL_NUMBER = re.compile(DECIMAL_NUMBER_PATTERN)
PROTECTED = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}|\{\{[^{}]+\}\}|\{[A-Za-z_][A-Za-z0-9_.-]*\}|%[sdif]|https?://[^\s]+|\b(?:NAKSHARIX|Naksharix|Razorpay|OTP|PDF|UPI|INR|GST|UTC)\b|" + DECIMAL_NUMBER_PATTERN, re.ASCII)
CANONICAL = {"Puja", "Panchang"}
ZODIAC_SOURCE = {"Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"}
ARTIFACT_NOISE = re.compile(r"(?:\bcity\s+in\b|zodiac\s+sign\s*:|\bkgm\b|\bchina\s*\.|\b(?:QDialogButtonBox|QCharSelect|QSql|KCharSelect)\b|\bunicode block name\b|select-action|^\s*[@_](?:\s*action\b|\S))", re.I)
REPEATED_WORD = re.compile(r"(?<!\w)(\w{2,})(?:\s+\1){5,}(?!\w)", re.I)

# Model output can cycle across several words, including combining marks that
# Python's word character class does not consume as part of a single token.
REPEATED_PHRASE = re.compile(r"(?<!\S)(\S+(?: \S+){0,5}?) (?:\1 ){4,}\1(?=$| )")
TOKEN_PUNCTUATION = ".,;:?!()\"“”।،؛۔"


def repeated_cycles(text, minimum_phrase_tokens):
    repeated = 0
    for match in REPEATED_WORD.finditer(text):
        if any(char.isalpha() for char in match[1]):
            repeated = max(repeated, len(match[0].split()))
    if len(text.split(None, minimum_phrase_tokens - 1)) < minimum_phrase_tokens:
        return repeated
    tokens = (word.casefold().strip(TOKEN_PUNCTUATION) for word in text.split())
    normalized = " ".join(token for token in tokens if token)
    for match in REPEATED_PHRASE.finditer(normalized):
        run_size = len(match[0].split())
        if run_size >= minimum_phrase_tokens and any(char.isalpha() for char in match[1]):
            repeated = max(repeated, run_size // len(match[1].split()))
    return repeated


def sha_text(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()

def sha_file(file):
    h = hashlib.sha256()
    with open(file, "rb") as stream:
        for block in iter(lambda: stream.read(8 * 1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()

def read(file):
    return json.loads(Path(file).read_text(encoding="utf-8"))

def write(file, data):
    file = Path(file)
    file.parent.mkdir(parents=True, exist_ok=True)
    tmp = file.with_suffix(file.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(file)

def hyphen_is_separator(text, start, token):
    """Distinguish identifier/range hyphens from an ASCII unary minus.

    Combining marks belong to their preceding letter, including in localized
    identifiers. Dotted abbreviations have the same boundary as ordinary words.
    Han labels commonly adjoin numeric values without a word-separating space;
    preserve their signs. No literal URL/template/email reaches this helper.
    """
    if not token.startswith("-") or start == 0:
        return False
    index = start - 1
    previous = text[index]
    if previous in " \t\u00a0\u202f":
        # A spaced range has spaces on both sides. A following signed list
        # item, as in "25 -5", must retain its independent unary minus.
        if len(token) < 2 or token[1] not in " \t\u00a0\u202f":
            return False
        while index >= 0 and text[index] in " \t\u00a0\u202f":
            index -= 1
        return index >= 0 and text[index].isdecimal()
    if previous.isdecimal() or previous == "_":
        return True
    if previous == ".":
        index -= 1
    while index >= 0 and unicodedata.category(text[index]).startswith("M"):
        index -= 1
    if index < 0 or not text[index].isalpha():
        return False
    prefix = text[:start]
    if prefix.endswith(("UTC", "GMT")):
        return False
    return not unicodedata.name(text[index], "").startswith(
        ("CJK UNIFIED IDEOGRAPH", "CJK COMPATIBILITY IDEOGRAPH")
    )


def protected(text):
    tokens = []
    cursor = 0
    def keep_nondecimal(span):
        # Nl/No include Roman numerals, fractions, superscripts and circled
        # numbers. Preserve exact characters and multiplicity; never treat them
        # as equivalent decimal digits. Whole protected literals are excluded.
        tokens.extend("NONDECIMAL_NUMERAL:" + char for char in span
                      if unicodedata.category(char) in {"Nl", "No"})
    for match in PROTECTED.finditer(text):
        keep_nondecimal(text[cursor:match.start()])
        token = match.group()
        if DECIMAL_NUMBER.fullmatch(token):
            # Compare each decimal digit's value without parsing a number:
            # leading zeroes, separators and duplicate mentions remain exact.
            # Mask/restore still uses the original matched bytes, not this key.
            if hyphen_is_separator(text, match.start(), token):
                token = token[1:].lstrip(" \t\u00a0\u202f")
            token = re.sub(r"^([+−-])[ \t\u00a0\u202f]+", r"\1", token)
            token = "".join(str(unicodedata.decimal(char)) if char.isdecimal() else char
                            for char in token)
            token = re.sub(r"[ \t\u00a0\u202f]+(?=[%‰‱٪]$)", "", token)
        tokens.append(token)
        cursor = match.end()
    keep_nondecimal(text[cursor:])
    return sorted(tokens)

MASK = re.compile(r"ZQX([0-9]+)QXZ")
PLACEHOLDER_ORIGIN = "CANONICAL_SOURCE_PLACEHOLDER"

def mask_protected(source):
    """Shield literal slots for a second model pass. Never repair a guessed value."""
    if "ZQX" in source or "QXZ" in source:
        return None
    tokens = []
    def replace(match):
        tokens.append(match.group())
        return f"ZQX{len(tokens)}QXZ"
    shielded = PROTECTED.sub(replace, source)
    return (shielded, tokens) if tokens else None

def restore_protected(translated, tokens):
    # The model must echo every opaque marker once, intact and in source order.
    if MASK.findall(translated) != [str(i) for i in range(1, len(tokens) + 1)]:
        return None
    residual = MASK.sub("", translated)
    if "ZQX" in residual or "QXZ" in residual:
        return None
    return MASK.sub(lambda match: tokens[int(match[1]) - 1], translated)

def literal_canonical_entry(unit):
    if unit["source"] not in CANONICAL:
        raise ValueError("Source is not a canonical placeholder")
    return {"sourceSha256": unit["sourceSha256"], "text": unit["source"],
            "origin": PLACEHOLDER_ORIGIN, "reviewStatus": "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}

def source_bound_alternatives(artifact, unit, conflict, corpus_digest):
    """Read a conflict row only when its source is unchanged."""
    if not isinstance(conflict, dict) or not isinstance(conflict.get("candidates"), list) or not conflict["candidates"]:
        return None
    if "sourceSha256" in conflict:
        if conflict["sourceSha256"] != unit["sourceSha256"]:
            return None
    elif artifact.get("corpusSha256") != corpus_digest:
        # Older reconciliation artifacts bind conflicts to the whole corpus.
        return None
    return conflict["candidates"]

# Observed contamination in artifact 15479762215 is never accepted as
# localized copy. Script checks alone cannot distinguish two Latin languages.
LOW_RESOURCE_KNOWN_BAD = {
    "trp": {"& automatically detect", "horoskop", "siopa", "konsultasi",
            "home / my account", "esplora", "a moment for reflection, every day | vikipedi"},
    "tcy": {"/_ikb", "horoskop", "eksplore"},
}

# These regional editions use Devanagari in the project registry and authored
# packs. Allow product names and acronyms only when the source contains them.
REGIONAL_DEVANAGARI = {"anp", "bfy", "bgc", "bns", "bra", "kfy", "mwr"}


def regional_script_valid(source, result, locale):
    if locale in {"ky", "hy"} and len(source.split()) > 1:
        expected = "CYRILLIC " if locale == "ky" else "ARMENIAN "
        visible = PROTECTED.sub("", result)
        letters = [ch for ch in visible if unicodedata.category(ch).startswith("L")]
        if letters and not any(unicodedata.name(ch, "").startswith(expected) for ch in letters):
            return False
    if locale == "su":
        letters = [ch for ch in PROTECTED.sub("", result) if unicodedata.category(ch).startswith("L")]
        if letters and all(unicodedata.name(ch, "").startswith("CYRILLIC ") for ch in letters):
            return False
    if locale in {"raj", "gbm"} and source not in CANONICAL:
        letters = [ch for ch in PROTECTED.sub("", result) if unicodedata.category(ch).startswith("L")]
        return not letters or any(unicodedata.name(ch, "").startswith("DEVANAGARI ") for ch in letters)
    if locale not in REGIONAL_DEVANAGARI or source in CANONICAL:
        return True
    stripped = PROTECTED.sub("", result)
    tokens = set(re.findall(r"(?<![A-Za-z])[A-Za-z]+(?![A-Za-z])", source))
    keep = {token for token in tokens if token.isupper() or token in {"Kundli", "Puja", "Panchang", "Google", "Bing"}}
    stripped = re.sub(r"[A-Za-z]+", lambda m: "" if m[0] in keep else m[0], stripped)
    letters = [ch for ch in stripped if unicodedata.category(ch).startswith("L")]
    return bool(letters) and all(unicodedata.name(ch, "").startswith("DEVANAGARI ") for ch in letters)


def low_resource_script_valid(result, locale):
    if locale not in ("tcy", "kfa", "grt", "trp"):
        return True
    stripped = PROTECTED.sub("", result)
    for term in ("Kundli", "Panchang", "Puja", "Naksharix", "NAKSHARIX"):
        stripped = stripped.replace(term, "")
    letters = [c for c in stripped if unicodedata.category(c).startswith("L")]
    if not letters:
        return False
    if locale in ("tcy", "kfa"):
        return all(0x0C80 <= ord(c) <= 0x0CFF for c in letters)
    return all(unicodedata.name(c, "").startswith("LATIN ") for c in letters)

TRANSLATOR_CONTEXT = re.compile(r"^\s*@\s*(?:action|info|item|label|title)\b", re.I)


DESKTOP_FIELDS = re.compile(r"^\s*(?:Name|Comment|GenericName|Keywords|Icon|Exec)\s*=")
BROWSER_BRAND_TOKEN = re.compile(r"\b(?:vendor|brand)(?:Short|Full)Name\b")


def quality_exclusion(unit, result, locale):
    if punctuation_replaces_prose(unit["source"], result):
        return "PUNCTUATION_INSTEAD_OF_TEXT"
    # Compare cycles, rather than word counts, since a translated label may
    # contain a different number of words. Numeric sequences stay under the
    # existing protected-token check. This gate also runs on imported seeds.
    repetitions = repeated_cycles(result, 24)
    if repetitions and repetitions > repeated_cycles(unit["source"], 6):
        return "REPETITIVE_DEGENERATION"
    for marker in (DESKTOP_FIELDS, BROWSER_BRAND_TOKEN):
        if marker.search(result) and not marker.search(unit["source"]):
            return "UNRELATED_PRODUCT_TEMPLATE"
    # KDE's @major:minor strings are translator context. Cached MT may emit
    # them as display text with spaces after @ and around the colon.
    if TRANSLATOR_CONTEXT.match(result) and not TRANSLATOR_CONTEXT.match(unit["source"]):
        return "TRANSLATOR_CONTEXT_AS_COPY"
    if "unit-format" in result.casefold() and "unit-format" not in unit["source"].casefold():
        return "TEMPLATE_CONTAMINATION"
    if (unit.get("id", "").startswith("zodiac.") and locale in SCRIPTS
            and result.casefold() == unit["source"].casefold()):
        return "UNLOCALIZED_ZODIAC_LABEL"
    key = (locale, unit.get("id"), unit.get("sourceSha256"))
    variants = REJECTED_VARIANTS.get(key)
    if variants and sha_text(result) in variants:
        return "SOURCE_BOUND_REJECTED_VARIANT"
    return None


def protected_tokens_match(unit, result):
    # This file-size limit is an integer. A comma is the decimal separator in
    # many editions. Only the exact verified source admits its ungrouped form.
    if (unit.get("id") == "ai.widget.invalidFile" and
            unit["source"] == "Choose a plain-text (.txt) file up to 1,500 bytes."):
        return protected(result) in (protected(unit["source"]), ["1500"])
    # Hindi and many other languages keep these Latin abbreviations singular
    # after a number. Preserve one acronym per mention, including plural English.
    plurals = r"\b(PDF|OTP)s\b"
    if re.search(plurals, unit["source"]):
        source = re.sub(plurals, r"\1", unit["source"])
        translated = re.sub(plurals, r"\1", result)
        return protected(translated) == protected(source)
    return protected(result) == protected(unit["source"])


REJECTED_VARIANTS = {}
QUALIFIED_SIGN_ALTERNATIVES = {}
for rejected_variant in read(Path(__file__).with_name("localization-rejected-variants.json")):
    variant_key = tuple(rejected_variant[k] for k in ("locale", "id", "sourceSha256"))
    REJECTED_VARIANTS.setdefault(variant_key, set()).add(rejected_variant["draftSha256"])
    if "replacementSha256" in rejected_variant:
        if not variant_key[1].startswith("zodiac.") or rejected_variant["errorClass"]!="DIFFERENT_REFERENT_VERIFIED":
            raise ValueError("Qualified lexical alternative requires exact sign evidence")
        QUALIFIED_SIGN_ALTERNATIVES.setdefault(variant_key,set()).add(rejected_variant["replacementSha256"])

# Both PDF renderers use the same English field and zodiac referent. Keep each
# rejection scoped to its exact locale, field ID, English digest and variant.
PDF_MOON_SIGN = read(Path(__file__).with_name("localization-pdf-moon-sign.json"))
for moon_locale, review in PDF_MOON_SIGN["locales"].items():
    for uid in PDF_MOON_SIGN["ids"]:
        key = (moon_locale, uid, PDF_MOON_SIGN["sourceSha256"])
        REJECTED_VARIANTS.setdefault(key, set()).update(review["rejectedSha256"])


def known_sign_dispute(locale, unit, candidates):
    key = (locale, unit.get("id"), unit.get("sourceSha256"))
    accepted = QUALIFIED_SIGN_ALTERNATIVES.get(key, set())
    if len(accepted) != 1 or not candidates or not all(isinstance(s, str) for s in candidates):
        return False
    known = REJECTED_VARIANTS[key] | accepted
    return all(sha_text(s) in known for s in candidates)


# Roman Hindi shares exact spellings with English for specific place names,
# original Indic terms and non-linguistic display literals. A private list of
# candidate identities binds each one to an exact unit and exact source hash.
HINGLISH_SHARED_LABELS = read(Path(__file__).resolve().parents[1] /
    "lib/localization/draft-corpus/quality/hinglish-shared-spellings.json")["entries"]

def listed_hinglish_spelling(unit, result, locale):
    if locale != "hinglish" or result != unit["source"]:
        return False
    label = HINGLISH_SHARED_LABELS.get(unit.get("id"))
    return bool(label and label["text"] == result and label["sourceSha256"] == unit.get("sourceSha256"))

def valid(unit, result, locale):
    if not isinstance(result, str) or not result.strip():
        return "EMPTY"
    if "\ufffd" in result or any(unicodedata.category(c) == "Cc" and c not in "\t\n" for c in result):
        return "INVALID_UNICODE"
    exclusion = quality_exclusion(unit, result, locale)
    if exclusion:
        return exclusion
    if ARTIFACT_NOISE.search(result):
        return "TEMPLATE_CONTAMINATION"
    if result.strip().casefold() in LOW_RESOURCE_KNOWN_BAD.get(locale, set()):
        return "KNOWN_WRONG_LANGUAGE_OUTPUT"
    if not regional_script_valid(unit["source"], result, locale) or (unit["source"] not in CANONICAL and not low_resource_script_valid(result, locale)):
        return "WRONG_OR_UNCONFIRMED_SCRIPT"
    if locale == "ku" and any("\u0600" <= c <= "\u08ff" for c in result):
        return "WRONG_KURDISH_VARIANT"
    if unit["source"] in CANONICAL and result != unit["source"]:
        return "CANONICAL_TERM_NOT_PRESERVED"
    if unit.get("id", "").startswith("zodiac.") and result in ZODIAC_SOURCE and result != unit["source"]:
        return "INCORRECT_ZODIAC_IDENTITY"
    if len(result) > max(80, len(unit["source"]) * 8):
        return "EXCESSIVE_LENGTH"
    if not protected_tokens_match(unit, result):
        return "PROTECTED_TOKEN_MISMATCH"
    if locale != "en" and result.casefold() == unit["source"].casefold():
        shared_sign = unit.get("id", "").startswith("zodiac.") and locale not in SCRIPTS
        if unit["source"] not in CANONICAL and not shared_sign and not listed_hinglish_spelling(unit, result, locale):
            return "UNCHANGED_SOURCE"
    # Do not silently use another writing system for a script-specific edition.
    if locale in SCRIPTS and unit["source"] not in CANONICAL:
        start, end = SCRIPTS[locale]
        if not any(start <= ord(c) <= end for c in result):
            return "WRONG_OR_UNCONFIRMED_SCRIPT"
    return None

def load_units(core, zodiac, corpus=None):
    if corpus is None:
        units = [{"id": "core." + k, "source": core["packs"]["en"][k]} for k in core["keys"]]
        units += [{"id": "zodiac." + k, "source": zodiac["packs"]["en"][k]} for k in zodiac["signs"]]
        return [{**u, "sourceSha256": sha_text(u["source"])} for u in units]
    data = read(corpus)
    units = data["units"]
    if data.get("schemaVersion") != 1:
        raise ValueError("Unsupported corpus")
    encoded = json.dumps(units, ensure_ascii=False, separators=(",", ":"))
    if sha_text(encoded) != data["corpusSha256"]:
        raise ValueError("Corpus checksum mismatch")
    seen = set()
    for unit in units:
        if unit["id"] in seen or sha_text(unit["source"]) != unit["sourceSha256"]:
            raise ValueError("Invalid or duplicate source")
        seen.add(unit["id"])
    return units

def self_test():
    for placeholder in (".", "…", ". . .", ".:: .::"):
        assert valid({"source": "Your draft is saved."}, placeholder, "rw") == "PUNCTUATION_INSTEAD_OF_TEXT"
    assert quality_exclusion({"source": "Enter your name"}, "Ingiza izina.", "rw") is None
    assert quality_exclusion({"source": "..."}, "…", "rw") is None
    assert quality_exclusion({"source": "Choose your rating"}, "4", "rw") is None
    unit = {"source": "Your PDF costs 500 INR"}
    assert valid(unit, "PDF की कीमत 500 INR है", "hi") is None
    assert valid(unit, "PDF की कीमत 50 INR है", "hi") == "PROTECTED_TOKEN_MISMATCH"
    assert protected_tokens_match({"source":"Do not share OTPs"}, "OTP साझा न करें।")
    assert protected_tokens_match({"source":"Three PDFs"}, "तीन PDF")
    assert not protected_tokens_match({"source":"Do not share OTPs"}, "अपना पासवर्ड साझा करें।")
    assert not protected_tokens_match({"source":"Three PDFs"}, "तीन PDF और PDF")

    assert valid({"source": "Choose your language"}, "Choose your language", "ta") == "UNCHANGED_SOURCE"
    assert valid({"source": "Choose your language"}, "আপনার ভাষা বেছে নিন", "mni") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source": "Choose your language"}, "ꯂꯣꯟ ꯈꯜꯂꯨ", "mni") is None
    assert valid({"source": "Choose your language"}, "ᱟᱹᱢᱟᱜ ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ ᱢᱮ", "sat") is None
    assert valid({"source": "Please use {name}"}, "Por favor, usa {name}", "es") is None
    assert valid({"source": "Please use {name}"}, "Por favor, usa {nombre}", "es") == "PROTECTED_TOKEN_MISMATCH"
    assert valid({"source": "Panchang"}, "Panchang", "fr") is None
    assert valid({"source": "Hello"}, "\ufffd", "fr") == "INVALID_UNICODE"
    assert valid({"source": "Panchang"}, "AdaCity in China", "af") in ("TEMPLATE_CONTAMINATION", "CANONICAL_TERM_NOT_PRESERVED")
    assert valid({"source": "Puja"}, "Upload", "fr") == "CANONICAL_TERM_NOT_PRESERVED"
    assert valid({"id": "zodiac.aries", "source": "Aries"}, "Gemini", "brx") == "INCORRECT_ZODIAC_IDENTITY"
    assert valid({"id": "zodiac.aries", "source": "Aries"}, "Zodiac sign: Gemini", "brx") == "TEMPLATE_CONTAMINATION"
    assert valid({"id": "zodiac.cancer", "source": "Cancer"}, "Cancer", "fr") is None
    assert valid({"id": "zodiac.cancer", "source": "Cancer"}, "Cancer", "mni") is not None
    city={"id":"mobile.shell.labelMumbai","source":"Mumbai","sourceSha256":sha_text("Mumbai")}
    assert valid(city,"Mumbai","hinglish") is None
    assert valid(city,"Mumbai","fr")=="UNCHANGED_SOURCE"
    assert valid({**city,"id":"unlisted.city"},"Mumbai","hinglish")=="UNCHANGED_SOURCE"
    assert valid({**city,"sourceSha256":"stale"},"Mumbai","hinglish")=="UNCHANGED_SOURCE"
    a={"id":"public.a","source":"Hello","sourceSha256":sha_text("Hello")}
    b={**a,"id":"authored.b"}
    c={**a,"id":"zodiac.aries"}
    old={"public.a":{"sourceSha256":a["sourceSha256"],"text":"Bonjour"}}
    entries=reusable_entries([a,b,c],"fr",[old])
    assert len(entries)==1
    reuse_exact_text([a,b,c],entries,"fr")
    assert entries["authored.b"]["text"]=="Bonjour" and "zodiac.aries" not in entries
    assert [u["id"] for u in unique_missing([a,b,c],{})]==["public.a","zodiac.aries"]
    assert not reusable_entries([a],"fr",[{"public.a":{"sourceSha256":"stale","text":"Bonjour"}}])
    assert not reusable_entries([a],"fr",[{"public.a":{"sourceSha256":a["sourceSha256"],"text":"Hello"}}])
    assert reusable_entries([a],"fr",[old,{"public.a":{"sourceSha256":a["sourceSha256"],"text":"Salut"}}])["public.a"]["text"]=="Bonjour"
    assert valid({"source":"Reports"}, "QDialogButtonBox", "ha") == "TEMPLATE_CONTAMINATION"
    assert valid({"source":"Choose your language"}, "קלײַב אַלץ אױסselect-action", "yi") == "TEMPLATE_CONTAMINATION"
    assert valid({"source":"Search"}, "_Cari", "su") == "TEMPLATE_CONTAMINATION"
    assert valid({"source":"Choose language"}, "ئاڵوگۆڕی "*8, "ckb") == "REPETITIVE_DEGENERATION"
    assert valid({"source":"Review your monthly price"}, "का नाम " * 12, "hi") == "REPETITIVE_DEGENERATION"
    assert quality_exclusion({"source":"Check transaction history"}, "ka jingïoh, " * 12, "kha") == "REPETITIVE_DEGENERATION"
    assert valid({"source":"Day night " * 12}, "दिन रात " * 12, "hi") is None
    assert valid({"source":"Daily label " * 6}, "यह दिन का नाम " * 6, "hi") is None
    assert valid({"source":"Review the names"}, "姓名" * 3, "zh-Hans") is None
    assert valid({"source":"Amounts: " + "10 " * 24}, "Montants : " + "10 " * 24, "fr") is None
    assert not quality_exclusion({"source":"Confirm payment"}, "oui oui, oui oui", "fr")
    assert valid({"source":"Home"}, "ماڵ", "ku") == "WRONG_KURDISH_VARIANT"
    assert valid({"source":"Home"}, "Guriga", "so") is None
    assert valid({"source":"Home"}, "Home", "am") == "UNCHANGED_SOURCE"
    assert valid({"source":"Home"}, "a"*90, "fr") == "EXCESSIVE_LENGTH"
    assert valid({"source":"Home"}, "홈", "tcy") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source":"Choose your language"}, "चयनक भाषा", "tcy") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source":"Search"}, "ស្វែងរក", "trp") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source":"Shop"}, "Siopa", "trp") == "KNOWN_WRONG_LANGUAGE_OUTPUT"
    assert valid({"source":"Use automatic detection"}, "/_Ikb", "tcy") == "KNOWN_WRONG_LANGUAGE_OUTPUT"
    assert valid({"source":"My account"}, "Home / My account", "trp") == "KNOWN_WRONG_LANGUAGE_OUTPUT"
    assert valid({"source":"Home"}, "ಮುಕ್ಯೊ ಪುಟೊ", "tcy") is None
    assert low_resource_script_valid("A·chik", "grt")
    assert valid({"source":"Panchang"}, "Panchang", "kfa") is None
    assert valid({"source":"Private written enquiry"}, "Privé écrit", "raj") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source":"Pause featured slideshow"}, "Featured slideshow", "gbm") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source":"Total payable (INR)"}, "Жалпы төлөнүүчү (INR)", "su") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source":"Total"}, "Jumlah", "su") is None
    assert valid({"source":"Love Clarity"}, "Love Clearness", "ky") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"id":"zodiac.aries","source":"Aries"}, "Aries", "lo") == "UNLOCALIZED_ZODIAC_LABEL"
    mail_unit={"source":"Email help+orders@example.org or care@naksharix.com."}
    assert protected(mail_unit["source"])==["care@naksharix.com","help+orders@example.org"]
    assert valid(mail_unit,"Aide: help+orders@example.org ou care@naksharix.com.","fr") is None
    assert valid(mail_unit,"Aide: help+orders@example.org ou care@naksharix.com.evil.","fr")=="PROTECTED_TOKEN_MISMATCH"
    assert valid(mail_unit,"Aide: care@naksharix.com.","fr")=="PROTECTED_TOKEN_MISMATCH"
    assert valid({"source":"Degree"}, "ଡିଗ୍ରୀunit-format", "or") == "TEMPLATE_CONTAMINATION"
    assert valid({"source":"Your refund is pending"}, "@ info: status", "oc") == "TRANSLATOR_CONTEXT_AS_COPY"
    assert valid({"source":"Your refund is pending"}, "@ item Calendar system", "ha") == "TRANSLATOR_CONTEXT_AS_COPY"
    sign = {"id":"zodiac.cancer","source":"Cancer","sourceSha256":sha_text("Cancer")}
    assert known_sign_dispute("my",sign,["ကရကဋ်","သားအိမ်ခေါင်းကင်ဆာ"])
    assert not known_sign_dispute("my",sign,["ကရကဋ်","အခြား"])
    assert not known_sign_dispute("my",{**sign,"sourceSha256":"stale"},["ကရကဋ်"])
    assert quality_exclusion({"source":"Order status"}, "contact@example.com", "oc") is None
    assert valid({"source":"Premium report"}, "Name=Праглядальнік дакументаў KDEName", "be")=="UNRELATED_PRODUCT_TEMPLATE"
    assert valid({"source":"Order status"}, "Tangira & vendorShortName; gishya", "rw")=="UNRELATED_PRODUCT_TEMPLATE"
    assert quality_exclusion({"source":"your order"}, "Où trouver le nom", "fr") is None
    file_unit = {"id":"ai.widget.invalidFile","source":"Choose a plain-text (.txt) file up to 1,500 bytes."}
    assert protected_tokens_match(file_unit, "Máximo 1500 bytes")
    assert not protected_tokens_match(file_unit, "Máximo 150 bytes")
    assert not protected_tokens_match(file_unit, "Máximo 1500.5 bytes")
    assert not protected_tokens_match(file_unit, "Máximo 1500 bytes {otro}")
    assert valid({"source":"View report"}, "See report", "hy") == "WRONG_OR_UNCONFIRMED_SCRIPT"
    assert valid({"source":"View report"}, "Տեսնել զեկույցը", "hy") is None
    assert valid({"source":"View report"}, "Отчетту көрүү", "ky") is None
    for code in sorted(REGIONAL_DEVANAGARI):
        for bad in ("Sign in", "প্রবেশ", "अपण register account", "।", "PDF"):
            assert valid({"source":"Open PDF"}, bad, code) == "WRONG_OR_UNCONFIRMED_SCRIPT"
        assert valid({"source":"Open PDF"}, "PDF खोलो", code) is None
        assert valid({"source":"Your AI report"}, "अपणी AI रिपोर्ट", code) is None
        assert valid({"source":"Your report"}, "अपणी AI रिपोर्ट", code) == "WRONG_OR_UNCONFIRMED_SCRIPT"

    src = "Open {url} within 5 minutes, {name}"
    shielded, tokens = mask_protected(src)
    assert restore_protected(shielded, tokens) == src
    assert restore_protected("Ouvre ZQX1QXZ dans ZQX2QXZ minutes, ZQX3QXZ", tokens) == "Ouvre {url} dans 5 minutes, {name}"
    assert not restore_protected("ZQX1QXZ ZQX1QXZ ZQX3QXZ", tokens)
    assert not restore_protected("ZQX3QXZ ZQX1QXZ ZQX2QXZ", tokens)
    assert not restore_protected("ZQX1QXZ ZQX2QXZ ZQX3QXZ ZQX", tokens)
    assert not mask_protected("ZQX1QXZ {name}")
    assert not mask_protected("Pick a sign")
    sample={**a,"sourceSha256":sha_text(a["source"])}
    seed={"locale":"de","releaseAuthorized":False,"corpusSha256":"current","missingIds":[],
          "entries":{sample["id"]:{"sourceSha256":sample["sourceSha256"]}}}
    assert selected_but_not_reusable([sample],"de",seed,{},"current")=={sample["id"]}
    assert not selected_but_not_reusable([sample],"de",seed,{},"other")
    assert [u["id"] for u in unique_missing([a,b,c], {}, {a["id"]}, {b["id"]})] == [c["id"], b["id"]]
    skipped = {a["id"]: {"sourceSha256": a["sourceSha256"], "text": "Bonjour"}}
    reuse_exact_text([a,b], skipped, "fr", {a["id"]})
    assert b["id"] not in skipped
    canon = {"id": "core.puja", "source": "Puja", "sourceSha256": sha_text("Puja")}
    placeholder = literal_canonical_entry(canon)
    assert reusable_entries([canon], "hi", [{"core.puja":placeholder}])["core.puja"]["origin"] == PLACEHOLDER_ORIGIN
    assert "origin" not in reusable_entries([a],"fr",[{a["id"]:{**old[a["id"]], "origin":PLACEHOLDER_ORIGIN}}])[a["id"]]
    print("OFFLINE_TRANSLATION_CONTRACT_PASS (validation, protected markers, conflict-aware resume, and source origin)")

def unit_group(unit):
    # Zodiac identity is never deduplicated with an ambiguous ordinary word.
    return ("zodiac", unit["id"]) if unit["id"].startswith("zodiac.") else ("text", unit["sourceSha256"])

def reusable_entries(units, code, candidates):
    by_id = {u["id"]: u for u in units}
    chosen = {}
    for candidate in candidates:
        for unit_id, entry in candidate.items():
            unit = by_id.get(unit_id)
            if unit_id in chosen or unit is None or not isinstance(entry, dict):
                continue
            if entry.get("sourceSha256") != unit["sourceSha256"] or valid(unit, entry.get("text"), code):
                continue
            chosen[unit_id] = {"sourceSha256":unit["sourceSha256"],"text":entry["text"],"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}
            if (entry.get("origin") == PLACEHOLDER_ORIGIN and unit["source"] in CANONICAL
                    and entry["text"] == unit["source"]):
                chosen[unit_id]["origin"] = PLACEHOLDER_ORIGIN
    return chosen

def reuse_exact_text(units, entries, code, blocked=()):
    groups = {}
    for unit in units:
        entry = entries.get(unit["id"])
        if entry and unit["id"] not in blocked:
            key = unit_group(unit)
            groups.setdefault(key, set()).add(entry["text"])
    for unit in units:
        if unit["id"] in entries or unit["id"] in blocked:
            continue
        values = groups.get(unit_group(unit), set())
        # Conflicting draft translations must not be propagated.
        if len(values) == 1:
            text = next(iter(values))
            if valid(unit, text, code) is None:
                entries[unit["id"]] = {"sourceSha256":unit["sourceSha256"],"text":text,"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}

def selected_but_not_reusable(units, code, seed, entries, corpus_sha):
    """A retained draft can be ineligible as a model example and still be selected."""
    if "eligibleMissingIds" in seed:
        allowed = set(seed["eligibleMissingIds"])
        ids = {u["id"] for u in units}
        if (not corpus_sha or seed.get("corpusSha256") != corpus_sha or seed.get("locale") != code
                or seed.get("releaseAuthorized") is not False or not allowed.issubset(ids)
                or len(allowed) != len(seed["eligibleMissingIds"])):
            raise ValueError("Invalid missing-only worker grant")
        return ids - allowed
    if not corpus_sha or seed.get("corpusSha256") != corpus_sha or "missingIds" not in seed:
        return set()
    by_id = {u["id"]: u for u in units}
    selected = seed.get("entries", {})
    missing = set(seed["missingIds"])
    if (seed.get("locale") != code or seed.get("releaseAuthorized") is not False
            or set(selected).intersection(missing) or set(selected).union(missing) != set(by_id)
            or any(row.get("sourceSha256") != by_id[uid]["sourceSha256"] for uid, row in selected.items())):
        raise ValueError("Invalid current missing-only selection")
    return selected.keys() - entries.keys()


def unique_missing(units, entries, blocked=(), prior_rejections=()):
    seen = set()
    pending = []
    # Deterministic rejected attempts should not starve untouched source text.
    # Preserve the existing priority order within both groups.
    ordered = sorted(units, key=lambda u: u["id"] in prior_rejections) if prior_rejections else units
    for unit in ordered:
        key = unit_group(unit)
        if unit["id"] not in entries and unit["id"] not in blocked and key not in seen:
            seen.add(key)
            pending.append(unit)
    return pending

def infer_texts(prompts, tok, translator):
    encoded = [tok.encode(prompt).tokens for prompt in prompts]
    outputs = [(None, "SOURCE_TOO_LONG")] * len(encoded)
    selected = [(index, tokens) for index, tokens in enumerate(encoded) if len(tokens) <= 384]
    if not selected:
        return outputs
    results = translator.translate_batch([tokens for _, tokens in selected], beam_size=1,
                                         max_batch_size=8, max_input_length=384,
                                         max_decoding_length=384, disable_unk=True)
    if len(results) != len(selected):
        raise RuntimeError("Model response count mismatch")
    for (index, _), result in zip(selected, results):
        ids = [tok.token_to_id(t) for t in result.hypotheses[0]]
        outputs[index] = (None, "UNKNOWN_TOKEN") if None in ids else (tok.decode(ids, skip_special_tokens=True).strip(), None)
    return outputs

def priority(unit):
    # Keep the established ordering of older surfaces. Service status, payments
    # and account access take precedence over administrative and editorial copy.
    order = {"core":0,"zodiac":1,"public":2,"pdf":3,"ai":4,"report":5,
             "checkout":6,"payment":6,"auth":6,"consultation":6,"support":6,
             "email":7,"account":7,"notice":7,"package":7,"system":7,"birth":7,
             "chat":4,"notification":7,"mobile":8,"dictionary":8,"expert":8,
             "glossary":9,"admin":9,"learning":9,"guide":10,"blog":10,"authored":10}
    return (order.get(unit["id"].split(".")[0],99),unit["id"])

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--registry")
    p.add_argument("--out")
    p.add_argument("--corpus")
    p.add_argument("--seed-dir", help="Source-bound authored and previously generated draft entries")
    p.add_argument("--per-locale-seconds", type=int, default=0)
    p.add_argument("--locales", help="Comma-separated exact registry locale codes")
    p.add_argument("--max-locales", type=int, default=100)
    p.add_argument("--max-units", type=int, default=28)
    p.add_argument("--seconds", type=int, default=1200)
    p.add_argument("--threads", type=int, default=2)
    args = p.parse_args()
    if args.self_test:
        self_test()
        return
    if not args.registry or not args.out or not (1 <= args.max_locales <= 144 and 1 <= args.max_units <= 4000 and 60 <= args.seconds <= 3600 and 1 <= args.threads <= 4):
        p.error("bounded registry, output, limits and CPU threads required")
    core = read("lib/localization/core-language-packs.json")
    zodiac = read("lib/localization/zodiac-language-packs.json")
    registry = read(args.registry)
    deferred = {"tcy","kfa","grt","trp"}
    registry = [r for r in registry if r["code"] not in deferred]
    by_code = {r["code"]: r for r in registry}
    if args.corpus and set(read(args.corpus).get("targetLocales", [])) != set(by_code):
        p.error("Corpus and active registry differ")
    units = load_units(core, zodiac, args.corpus)
    if args.corpus:
        units.sort(key=priority)
    if args.per_locale_seconds and not 30 <= args.per_locale_seconds <= args.seconds:
        p.error("per-locale seconds must be between 30 and total seconds")
    source_digest = sha_text(json.dumps(units, ensure_ascii=False, separators=(",", ":")))
    frozen_corpus_sha = read(args.corpus)["corpusSha256"] if args.corpus else None
    if args.locales:
        requested = list(dict.fromkeys(args.locales.split(",")))
        if any(code not in by_code or code in ("en", "hinglish") for code in requested):
            p.error("Unsupported requested locale")
    else:
        # Finish the missing scheduled Indian languages before world expansion.
        requested = [r["code"] for r in registry if r["code"] not in core["packs"] and r["code"] not in ("en", "hinglish")]
        requested.sort(key=lambda code: (by_code[code]["group"] != "scheduled-indian", code))
    requested = requested[:args.max_locales]
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    summary = {"schemaVersion": 1, "model": REPO, "revision": REVISION, "license": "Apache-2.0",
               "sourceSha256": source_digest, "requested": requested, "results": [], "providerCalls": 0,
               "nativeReviewPassed": 0, "releaseAuthorized": False, "status": "STARTED"}
    write(out / "receipt.json", summary)
    if not requested:
        summary["status"] = "NO_IN_SCOPE_CORE_GAPS"
        summary["generated"] = 0
        write(out / "receipt.json", summary)
        print("NO_IN_SCOPE_CORE_GAPS", json.dumps({"deferred": sorted(deferred), "providerCalls":0,"nativeReviewPassed":0}))
        return
    from huggingface_hub import snapshot_download
    from tokenizers import Tokenizer
    import ctranslate2
    model_path = Path(snapshot_download(REPO, revision=REVISION, allow_patterns=MODEL_FILES,
                                        token=False, max_workers=2))
    for name, expected in CHECKSUMS.items():
        if sha_file(model_path / name) != expected:
            raise RuntimeError("Model artifact checksum mismatch: " + name)
    tok = Tokenizer.from_file(str(model_path / "tokenizer.json"))
    translator = ctranslate2.Translator(str(model_path), device="cpu", compute_type="int8",
                                       inter_threads=1, intra_threads=args.threads)
    summary["status"] = "MODEL_LOADED"
    write(out / "receipt.json", summary)
    deadline = time.monotonic() + args.seconds
    for code in requested:
        if time.monotonic() >= deadline:
            break
        vocab = tok.get_vocab()
        # Prefer the registered language tag when the actual pinned tokenizer
        # supports it; only then try an explicit equivalent legacy alias.
        tags = ["<2" + c + ">" for c in dict.fromkeys([code, ALIASES.get(code, code)])]
        tag = next((t for t in tags if t in vocab or ("▁" + t) in vocab), None)
        if tag is None:
            summary["results"].append({"locale": code, "status": "MODEL_TAG_UNSUPPORTED", "generated": 0})
            write(out / "receipt.json", summary)
            continue
        entries, rejected = {}, []
        locale_deadline = min(deadline, time.monotonic()+args.per_locale_seconds) if args.per_locale_seconds else deadline
        file = out / (code + ".json")
        previous = read(file) if file.exists() else {}
        seed_path = Path(args.seed_dir) / (code + ".json") if args.seed_dir else None
        seed = read(seed_path) if seed_path and seed_path.is_file() else {}
        entries = reusable_entries(units, code, [
            seed.get("entries", {}) if seed.get("locale") == code and seed.get("releaseAuthorized") is False else {},
            previous.get("entries", {}) if previous.get("locale") == code and previous.get("releaseAuthorized") is False else {},
        ])
        # Reconciled disputes have their own review queue. Generating another
        # answer for them consumes the same budget as a genuinely missing row.
        current_seed = seed.get("locale") == code and seed.get("releaseAuthorized") is False
        blocked = {unit["id"] for unit in units if current_seed and
                   isinstance(seed.get("conflicts", {}).get(unit["id"]), dict) and
                   seed["conflicts"][unit["id"]].get("sourceSha256") == unit["sourceSha256"]}
        blocked.update(selected_but_not_reusable(units, code, seed, entries, frozen_corpus_sha))
        prior_rejections = set()
        if (previous.get("locale") == code and previous.get("releaseAuthorized") is False
                and previous.get("model") == REPO and previous.get("revision") == REVISION):
            by_id = {unit["id"]: unit for unit in units}
            for item in previous.get("rejected", []):
                if not isinstance(item, dict) or item.get("id") not in by_id:
                    continue
                unit = by_id[item["id"]]
                if item.get("sourceSha256") == unit["sourceSha256"] or (
                        "sourceSha256" not in item and previous.get("sourceSha256") == source_digest):
                    prior_rejections.add(unit["id"])
        reuse_exact_text(units, entries, code, blocked)
        reused = len(entries)
        protected_retries = 0
        protected_repairs = 0
        def checkpoint():
            write(file, {"schemaVersion": 1, "locale": code, "sourceSha256": source_digest,
                         "model": REPO, "revision": REVISION, "entries": entries, "rejected": rejected,
                         "complete": len(entries) == len(units), "releaseAuthorized": False})
        for unit in units:
            if unit["source"] in CANONICAL and unit["id"] not in entries and unit["id"] not in blocked:
                entries[unit["id"]] = literal_canonical_entry(unit)
        checkpoint()
        reuse_exact_text(units, entries, code, blocked)
        missing = unique_missing(units, entries, blocked, prior_rejections)[:args.max_units]
        for i in range(0, len(missing), 8):
            if time.monotonic() >= locale_deadline:
                break
            batch = missing[i:i+8]
            prompts = [tag + " " + ("Zodiac sign: " if u["id"].startswith("zodiac.") else "") + u["source"] for u in batch]
            results = infer_texts(prompts, tok, translator)
            retry, failures = [], {}
            for unit, (translated, failure) in zip(batch, results):
                reason = failure or valid(unit, translated, code)
                if reason:
                    failures[unit["id"]] = {"id": unit["id"], "sourceSha256": unit["sourceSha256"], "reason": reason}
                    if reason == "PROTECTED_TOKEN_MISMATCH":
                        masked = mask_protected(unit["source"])
                        if masked:
                            retry.append((unit, *masked))
                else:
                    entries[unit["id"]] = {"sourceSha256": unit["sourceSha256"], "text": translated,
                                           "reviewStatus": "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}
            if retry and time.monotonic() < locale_deadline:
                protected_retries += len(retry)
                results = infer_texts([tag + " " + prompt for _, prompt, _ in retry], tok, translator)
                for (unit, _, tokens), (result, failure) in zip(retry, results):
                    restored = restore_protected(result, tokens) if not failure else None
                    if restored is not None and not valid(unit, restored, code):
                        entries[unit["id"]] = {"sourceSha256": unit["sourceSha256"], "text": restored,
                                              "reviewStatus": "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}
                        del failures[unit["id"]]
                        protected_repairs += 1
            rejected.extend(failures.values())
            reuse_exact_text(units, entries, code, blocked)
            checkpoint()
        # A duplicate zodiac label is not safe even in a draft pack.
        zodiac_ids = [key for key in entries if key.startswith("zodiac.")]
        duplicates = {entries[key]["text"].casefold().strip() for key in zodiac_ids if sum(entries[other]["text"].casefold().strip() == entries[key]["text"].casefold().strip() for other in zodiac_ids) > 1}
        for key in zodiac_ids:
            if entries[key]["text"].casefold().strip() in duplicates:
                del entries[key]
                rejected.append({"id": key, "reason": "DUPLICATE_ZODIAC_LABEL"})
        checkpoint()
        summary["results"].append({"locale": code, "status": "DRAFT_ONLY", "generated": len(entries),
                                   "rejected": len(rejected), "protectedRetries": protected_retries, "protectedRepairs": protected_repairs,
                                   "conflictsHeld": len(blocked), "reused": reused, "requestedUnits": len(units),
                                   "unresolved": len(units)-len(entries)})
        write(out / "receipt.json", summary)
        print(json.dumps(summary["results"][-1], ensure_ascii=False), flush=True)
    summary["status"] = "BOUNDED_RUN_FINISHED"
    summary["generated"] = sum(r["generated"] for r in summary["results"])
    write(out / "receipt.json", summary)
    print("OFFLINE_MODEL_DRAFTS", json.dumps({"generated": summary["generated"], "localesAttempted": len(summary["results"]), "nativeReviewPassed": 0}))
    if summary["generated"] == 0:
        sys.exit("No translation units were generated")

if __name__ == "__main__":
    main()
