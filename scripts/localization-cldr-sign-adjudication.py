"""Resolve disputed standalone sign names against direct CLDR 48 annotations in private draft packs."""
from collections import Counter, defaultdict
from copy import deepcopy
from hashlib import file_digest, sha256
from pathlib import Path
import sys
from zipfile import ZipFile

# The existing inventory reader imports its sibling keyword_inventory by name.
sys.path.insert(0, str(Path(__file__).resolve().parent / "seo"))
try:
    from attach_cldr_zodiac import ARCHIVE, ARCHIVE_SHA256, SIGNS, collect
    from keyword_inventory import normal_form
finally:
    sys.path.pop(0)


CORPUS_SHA256 = "61ec60152caf37385eea01812441c94ad9d38f60b4b614e7f8cf5c4dd03af952"
EXCLUDED = {"en", "hi", "hinglish", "tcy", "kfa", "grt", "trp"}
DRAFT = "DRAFT_NATIVE_REVIEW_REQUIRED"
# These position-derived source IDs identify the actual /horoscope/<sign> navigation links in this corpus.
NAV = {
    "Aries": ("ef404a4be1e72c3c583c38fd875cc04f", 61),
    "Taurus": ("77105636b19fece20afbb9e1b8000a1e", 62),
    "Gemini": ("84cddfbedac61828cf0cbc33427f47d8", 63),
    "Cancer": ("d5b45a7f1e69c081a80200aea998bacd", 64),
    "Leo": ("f5365576cc294963ef2376f819246c3e", 65),
    "Virgo": ("36e51d7b075a16256b166c7798a7d104", 66),
    "Libra": ("7babaea8e3299b4fe39e723007b271a7", 67),
    "Scorpio": ("e8b51f0710d64b7a9ce64f4437e1ca86", 68),
    "Sagittarius": ("8c2c2d375ff9b724b6e99095c2f37483", 69),
    "Capricorn": ("435f25a240d720f910f280c2a6b3129c", 70),
    "Aquarius": ("1eb35465011803b8702fbd80584aa20b", 71),
    "Pisces": ("77bd3ac9cc7a1c088b79bfc61d3653f5", 72),
}


def source_bindings():
    bindings = {}
    for sign, (nav_id, line) in NAV.items():
        slug = sign.lower()
        source_hash = sha256(sign.encode()).hexdigest()
        royal_id = "royal.term." + source_hash[:20]
        refs = {
            "zodiac." + slug: f"lib/localization/zodiac-language-packs.json#{slug}",
            royal_id: "lib/reports/editorial-display.ts#" + royal_id,
            "mobile.shell.label" + sign: f"mobile-app/src/ui/mobile-copy.ts#mobileWords.label{sign}",
            "authored." + nav_id: f"components/main-nav.tsx:{line}",
        }
        for uid, ref in refs.items():
            bindings[uid] = (sign, ref, source_hash)
    return bindings


BINDINGS = source_bindings()


def load_labels(archive_path, target_locales):
    """Return unique non-English direct labels by locale and exact English sign, from the pinned bytes."""
    targets = sorted(set(target_locales) - EXCLUDED)
    result = {code: {} for code in targets}
    with Path(archive_path).open("rb") as source:
        if file_digest(source, "sha256").hexdigest() != ARCHIVE_SHA256:
            raise ValueError("CLDR archive differs from the pinned Unicode release")
        source.seek(0)
        with ZipFile(source) as archive:
            labels = collect(archive, targets, SIGNS)
            license_bytes = archive.read("LICENSE")
    license_info = {"spdx": "Unicode-3.0", "member": "LICENSE", "sha256": sha256(license_bytes).hexdigest(),
                    "text": license_bytes.decode("utf-8-sig")}
    counts = Counter((code, normalized) for code, _, _, _, normalized, _, _ in labels)
    for code, slug, glyph, text, normalized, member, xml_hash in labels:
        # Fold only to rule out ambiguous or English labels. The actual match below is byte-exact.
        if counts[code, normalized] == 1 and normalized not in SIGNS.values():
            result[code][slug.title()] = {
                "locale": code, "sign": slug, "glyph": glyph, "text": text, "archiveUrl": ARCHIVE,
                "archiveSha256": ARCHIVE_SHA256, "xmlMember": member, "xmlSha256": xml_hash,
                "license": license_info,
            }
    return result


def apply(pack, units, labels_for_locale):
    """Mutate only corroborated disputes; return complete pre-edit records for the caller's evidence ZIP."""
    if pack.get("schemaVersion") != 1 or pack.get("corpusSha256") != CORPUS_SHA256 or pack.get("releaseAuthorized") is not False:
        raise ValueError("Expected a private pack from the source-bound sign corpus")
    code = pack["locale"]
    if code in EXCLUDED or not labels_for_locale:
        return {}
    if any(label["locale"] != code or SIGNS.get(label["glyph"]) != label["sign"] or label["sign"].title() != sign
           for sign, label in labels_for_locale.items()):
        raise ValueError("CLDR labels belong to a different sign or locale")
    entries, conflicts = pack["entries"], pack["conflicts"]
    missing = {uid: pos for pos, uid in enumerate(pack["missingIds"])}
    if len(missing) != len(pack["missingIds"]):
        raise ValueError("Duplicate missing source ID in private pack")
    evidence = {}
    for uid in sorted(BINDINGS.keys() & conflicts.keys()):
        sign, ref, source_hash = BINDINGS[uid]
        unit = units.get(uid, {})
        if (unit.get("id"), unit.get("source"), unit.get("sourceRef"), unit.get("sourceSha256")) != (uid, sign, ref, source_hash):
            raise ValueError("Pinned sign source changed: " + uid)
        label = labels_for_locale.get(sign)
        if not label:
            continue
        previous, dispute = entries.get(uid), conflicts[uid]
        was_missing = uid in missing
        # Future hold categories, approved selections and structurally inconsistent drafts get no edit.
        if (set(dispute) - {"sourceSha256", "existingRetained", "candidates", "historicalSelectionRetained"} or
                dispute.get("sourceSha256") != source_hash or dispute.get("existingRetained") is not (previous is not None)
                or was_missing != (uid not in entries) or (previous is None and not was_missing)):
            continue
        candidates = dispute.get("candidates")
        if not isinstance(candidates, list) or not candidates or any(not isinstance(v, str) or not v.strip() for v in candidates):
            continue
        observed = set(candidates)
        if previous is not None:
            if (set(previous) - {"sourceSha256", "text", "reviewStatus", "historicalSelection"} or
                    previous.get("reviewStatus") != DRAFT or previous.get("sourceSha256") != source_hash or
                    previous.get("historicalSelection") not in (None, "EXACT_CORPUS_PRIOR_DRAFT_RETAINED_WITH_DISPUTE") or
                    not isinstance(previous.get("text"), str) or not previous["text"].strip()):
                continue
            observed.add(previous["text"])
        if label["text"] not in observed:
            continue
        evidence[uid] = {
            "source": sign, "sourceSha256": source_hash, "sourceRef": ref, "wasMissing": was_missing,
            "missingIndex": missing.get(uid), "selection": deepcopy(previous),
            "dispute": deepcopy(dispute), "cldr": deepcopy(label),
        }
    # An existing display for a different sign must not become indistinguishable. A held
    # change restores its earlier display and can therefore affect a second proposed edit.
    while evidence:
        claims = defaultdict(set)
        for uid, (sign, _, _) in BINDINGS.items():
            entry = evidence[uid]["cldr"] if uid in evidence else entries.get(uid, {})
            if isinstance(entry, dict) and isinstance(entry.get("text"), str):
                claims[normal_form(entry["text"])].add(sign)
        ambiguous = [uid for uid, record in evidence.items() if len(claims[normal_form(record["cldr"]["text"])]) > 1]
        if not ambiguous:
            break
        for uid in ambiguous:
            del evidence[uid]
    # Validate the entire pack above before any mutation, including when a late source bind fails.
    for uid, record in evidence.items():
        entries[uid] = {"text": record["cldr"]["text"], "sourceSha256": record["sourceSha256"],
                        "reviewStatus": DRAFT, "editorialEvidence": "CLDR48_EXACT_DISPUTED_SIGN"}
        del conflicts[uid]
    if any(record["wasMissing"] for record in evidence.values()):
        pack["missingIds"] = [uid for uid in pack["missingIds"] if uid not in evidence]
    return evidence
