"""Reconcile public source units without activating runtime copy."""
import argparse
import importlib.util
import json
import tempfile
import unicodedata
from pathlib import Path
SPEC=importlib.util.spec_from_file_location("offline",Path(__file__).with_name("localization-offline-mt.py"))
mt=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)
BULK_SPEC=importlib.util.spec_from_file_location("bulk_recovery",Path(__file__).with_name("localization-bulk-recovery.py"))
bulk=importlib.util.module_from_spec(BULK_SPEC)
BULK_SPEC.loader.exec_module(bulk)
PRIORITY_SPEC=importlib.util.spec_from_file_location("priority_editorial", Path(__file__).with_name("localization-priority-editorial.py"))
priority_editorial=importlib.util.module_from_spec(PRIORITY_SPEC)
PRIORITY_SPEC.loader.exec_module(priority_editorial)
BULK_EDITORIAL=bulk.load_editorial()
CURRENT_EDITORIAL=bulk.load_current_editorial()
DEFERRED={"tcy","kfa","grt","trp"}
PLACEHOLDER_ORIGIN="CANONICAL_SOURCE_PLACEHOLDER"
OTHER_ORIGIN="TRANSLATION_OR_UNKNOWN"
PLACEHOLDER=1
OTHER=2

def candidate_origin(unit,text,recorded_origins):
    if (unit["source"] not in mt.CANONICAL or text!=unit["source"]
            or not isinstance(recorded_origins,list) or PLACEHOLDER_ORIGIN not in recorded_origins):
        return OTHER
    return PLACEHOLDER if recorded_origins==[PLACEHOLDER_ORIGIN] else PLACEHOLDER|OTHER

def origin_labels(origin):
    return [name for bit,name in ((PLACEHOLDER,PLACEHOLDER_ORIGIN),(OTHER,OTHER_ORIGIN)) if origin&bit]

def add_candidate(pool,uid,text,origin):
    choices=pool.setdefault(uid,{})
    choices[text]=choices.get(text,0)|origin

def canonical_alternate(unit,text,reason):
    return (reason=="CANONICAL_TERM_NOT_PRESERVED"
            and len(text)<=max(80,len(unit["source"])*8)
            and mt.protected(text)==mt.protected(unit["source"]))

PDF_BIRTH_REVIEW = mt.read(Path(__file__).with_name("localization-pdf-birth-labels.json"))["pairs"]


def apply_reviewed_pdf_birth_pair(locale, units, entries, conflicts):
    """Choose a private display form only for the exact researched date/clock pair."""
    review = PDF_BIRTH_REVIEW.get(locale)
    if not review:
        return
    for uid, field in review["fields"].items():
        unit = units.get(uid)
        choice = field["preferred"]
        if not unit or unit["sourceSha256"] != field["sourceSha256"] or mt.valid(unit, choice, locale):
            return
        entry = entries.get(uid, {})
        dispute = conflicts.get(uid)
        if dispute is None and entry.get("text") == choice:
            continue
        if not dispute or dispute.get("existingRetained"):
            return
        if set(dispute["candidates"]) != set(field["observedForms"]):
            return
    for uid, field in review["fields"].items():
        conflicts.pop(uid, None)
        entries[uid] = {
            "sourceSha256": field["sourceSha256"],
            "text": field["preferred"],
            "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED",
            "privateTerminologyRecord": "localization-pdf-birth-labels.json#" + locale,
        }


def quarantine_birth_field_collision(units, entries, conflicts):
    """Date and clock time distinguish two PDF input fields in the same table."""
    date_id = "pdf.kundliServer.dob"
    time_id = "pdf.kundliServer.tob"
    if date_id not in units or time_id not in units:
        return
    if (units[date_id]["source"], units[time_id]["source"]) != ("Date of Birth", "Time of Birth"):
        return

    def current_candidate(uid):
        if uid in entries:
            return entries[uid]["text"]
        candidates = conflicts.get(uid, {}).get("candidates", [])
        return candidates[0] if len(candidates) == 1 else None

    date_text, time_text = current_candidate(date_id), current_candidate(time_id)
    if not date_text or not time_text:
        return
    def comparable(text):
        return " ".join(unicodedata.normalize("NFC", text).casefold().split())
    if comparable(date_text) != comparable(time_text):
        return
    for uid, text in ((date_id, date_text), (time_id, time_text)):
        entries.pop(uid, None)
        row = conflicts.setdefault(uid, {"sourceSha256": units[uid]["sourceSha256"]})
        row["candidates"] = sorted({*row.get("candidates", []), text})
        row["existingRetained"] = False
        row["classification"] = "BIRTH_DATE_TIME_LABEL_COLLISION"


# Project editorial correction, independently checked against actual artifact
# 15594978165 / source artifact 15589628624. These are draft decisions, NOT
# independent native reviewer receipts. Exact unit identity and original text
# are mandatory; any unexamined competing translation remains unresolved.
IMMUTABLE_DISPLAY_LITERALS = {
  "authored.46bd1f8e9c13536e3de12ea4c0b2fa51": "Naksharix",
  "authored.54fbf06639163c7daddab5d7facd3269": "✧ &nbsp;",
  "authored.6bd614bbe91bd013930649469d4fe1cd": "&nbsp; ✧",
  "authored.da4c697c8524ed5d0b3095f1b3a1cc12": "Naksharix",
  "authored.f15639750bcf6cf812d2594173b75fc6": "Naksharix."
}
HI_EDITORIAL_DECISIONS = [
  [
    "account.workspace.portalSubtitle",
    "Naksharix professional portal",
    "Naksharix का पेशेवर पोर्टल",
    []
  ],
  [
    "account.workspace.userName",
    "Naksharix User",
    "Naksharix उपयोगकर्ता",
    []
  ],
  [
    "auth.page.applyQuestion",
    "Want to consult on Naksharix?",
    "क्या आप Naksharix पर परामर्श देना चाहते हैं?",
    []
  ],
  [
    "auth.page.newGuide",
    "New guide on Naksharix?",
    "क्या आप Naksharix पर नए मार्गदर्शक हैं?",
    []
  ],
  [
    "authored.00023d91e1885749a0c792dbff8419aa",
    "Use tarot as a structured reflection exercise with practical questions, without treating a card draw as certain evidence of future events.",
    "व्यावहारिक प्रश्नों के साथ टैरो का इस्तेमाल व्यवस्थित आत्मचिंतन के लिए करें; निकाले गए कार्ड को भविष्य की घटनाओं का निश्चित प्रमाण न मानें।",
    [
      "एक व्यवहारिक प्रश्नों के साथ एक संरचित प्रतिबिंब अभ्यास के रूप में टारो का उपयोग करें, बिना भविष्य की घटनाओं के लिए एक कार्ड ड्राइव के रूप में निश्चित सबूत के रूप में व्यवहार किए।",
      "टारोट को व्यावहारिक प्रश्नों के साथ एक संरचित प्रतिबिंब अभ्यास के रूप में उपयोग करें, बिना किसी कार्ड ड्राइव को भविष्य की घटनाओं के निश्चित सबूत के रूप में व्यवहार किए।"
    ]
  ],
  [
    "authored.008bdfcf1dc2f0f1a36b2b64e0525f5f",
    "Understand the traditional Ashtakoota Guna Milan total, why a score out of 36 is only one part of compatibility, and what to discuss together.",
    "पारंपरिक अष्टकूट गुण मिलान के कुल अंक समझें, जानें कि 36 में से मिले अंक अनुकूलता का केवल एक हिस्सा क्यों हैं और आपस में किन बातों पर चर्चा करनी चाहिए।",
    [
      "पारंपरिक Ashtakoota Guna Milan कुल समझें, क्यों 36 से एक स्कोर केवल एक भाग अनुकूलता है, और क्या एक साथ चर्चा करने के लिए है।",
      "पारंपरिक अष्टाकूट गुना मिलान कुल को समझें, 36 में से एक स्कोर केवल संगतता का एक हिस्सा है और साथ में क्या चर्चा करें।"
    ]
  ],
  [
    "authored.0488e6db6b8e2a67cb4532de386f18f2",
    "Aaj Ka Panchang - Today's Tithi & Nakshatra",
    "आज का पंचांग - आज की तिथि और नक्षत्र",
    [
      "आज का पंचांग - आज का तिथी और नक्षत्र",
      "आज का पंचांग - आज की तिथि और नक्षत्र"
    ]
  ],
  [
    "authored.04b1665f78594255ec16d3279d44b911",
    "Comprendre le thème natal védique, le Lagna, les douze maisons, le Rashi, les Nakshatra et les Dasha, ainsi que l'importance de l'heure de naissance.",
    "वैदिक जन्म कुंडली, लग्न, बारह भाव, राशि, नक्षत्र और दशाओं के साथ जन्म समय का महत्व समझें।",
    []
  ],
  [
    "authored.69df5c190b38cc5d6a32c4e5d1f4a3a5",
    "¿Qué es una Kundli? Guía de carta natal védica, Lagna y Dasha",
    "कुंडली क्या है? वैदिक जन्म कुंडली, लग्न और दशा की मार्गदर्शिका",
    []
  ],
  [
    "email.reportDelivery.ready",
    "Your personalized report is ready for secure download. Sign in to your Naksharix account to access your private PDF.",
    "आपकी व्यक्तिगत रिपोर्ट सुरक्षित डाउनलोड के लिए तैयार है। अपनी निजी PDF तक पहुँचने के लिए अपने Naksharix खाते में साइन इन करें।",
    []
  ],
  [
    "glossary.antardasha",
    "Sub-period within the stated major period.",
    "निर्दिष्ट महादशा के भीतर की उप-अवधि।",
    [
      "यह समय द्रविड़ काल के अंतर्गत आता है।",
      "यह समय द्रुत गति से आगे बढ़ने वाला समय है।"
    ]
  ],
  [
    "glossary.rashi",
    "Zodiac sign; identify the referenced graha or chart instead of assuming the Sun sign.",
    "राशिचक्र की राशि; सूर्य राशि मान लेने के बजाय देखें कि किस ग्रह या कुंडली का संदर्भ है।",
    [
      "ग्रहों के नामकरण में, सूर्य के नाम के बजाय, उनके ग्रहों के नामों का प्रयोग किया जाता है।",
      "ग्रहों के नामकरण में, सूर्य के नाम के बजाय, ग्रहों के नामों का प्रयोग किया जाता है।"
    ]
  ],
  [
    "mobile.accountExplore.f10926f880b83e4df63a61898337a4d7634910545114e233a58091c91ab6cf1a",
    "Explore Naksharix",
    "Naksharix के बारे में जानें",
    []
  ],
  [
    "mobile.shell.footer",
    "NAKSHARIX  ·  EXPLORE WITH CONFIDENCE",
    "NAKSHARIX  ·  भरोसे के साथ जानें",
    []
  ],
  [
    "mobile.shell.linkFailed",
    "Could not open the official Naksharix website.",
    "Naksharix की आधिकारिक वेबसाइट नहीं खुल सकी।",
    []
  ],
  [
    "mobile.shell.moreFrom",
    "More from Naksharix",
    "Naksharix की अन्य पेशकशें",
    []
  ],
  [
    "support.workspace.replyHint",
    "Reply without passwords, OTPs or card details.",
    "पासवर्ड, OTP या कार्ड का विवरण दिए बिना उत्तर दें।",
    []
  ],
  [
    "email.fulfilment.privacy",
    "Do not reply with passwords, OTPs, complete birth details or payment credentials.",
    "उत्तर में पासवर्ड, OTP, जन्म की पूरी जानकारी या भुगतान संबंधी गोपनीय जानकारी न भेजें।",
    [
      "इनमें से कोई भी शुल्क, शुल्क, शुल्क, शुल्क, शुल्क, शुल्क, शुल्क, शुल्क, शुल्क, शुल्क, शुल्क, शुल्क नहीं है।"
    ]
  ],
  [
    "admin.overview.pdfs",
    "PDFs generated",
    "तैयार की गई PDF फ़ाइलें",
    [
      "तैयार की गई पीडीएफ फ़ाइलें"
    ]
  ],
  [
    "email.supportReply.privacy",
    "We do not include private ticket messages, birth details, OTPs or passwords in this notification.",
    "इस सूचना में हम निजी सहायता टिकट के संदेश, जन्म विवरण, OTP या पासवर्ड शामिल नहीं करते हैं।",
    [
      "इस सूची में वाणिज्यिक, निजी, सार्वजनिक, या निजी क्षेत्र के बैंकों को शामिल नहीं किया गया है।"
    ]
  ],
  [
    "package.description.complete-life",
    "Five personalized PDFs: Kundli, career, wealth, numerology and rolling twelve-month report for one confirmed birth profile.",
    "एक पुष्टि की गई जन्म प्रोफ़ाइल के लिए पाँच व्यक्तिगत PDF: कुंडली, करियर, धन, अंक ज्योतिष और अगले बारह महीनों की रिपोर्ट।",
    [
      "पांच व्यक्तिगत पीडीएफ: कुंडली, करियर, धन, संख्या विज्ञान और एक पुष्टिकृत जन्म प्रोफ़ाइल के लिए बारह महीने की रिपोर्ट।"
    ]
  ],
  [
    "package.description.family-three",
    "Three separate Kundli PDFs for three consenting people; confirm each birth profile and permission separately.",
    "तीन सहमति देने वाले व्यक्तियों के लिए तीन अलग-अलग कुंडली PDF; हर व्यक्ति की जन्म प्रोफ़ाइल और अनुमति की अलग से पुष्टि करें।",
    [
      "तीन सहमत लोगों के लिए तीन अलग कुंडली पीडीएफ; प्रत्येक जन्म प्रोफ़ाइल और अनुमति अलग से पुष्टि करें।"
    ]
  ]
]

def source_matches(unit, source):
    return bool(unit and unit["source"] == source and unit["sourceSha256"] == mt.sha_text(source))

def apply_editorial_recovery(code, units, entries, conflicts):
    immutable = 0
    applied = 0
    resolved = 0
    for uid, source in IMMUTABLE_DISPLAY_LITERALS.items():
        unit = units.get(uid)
        if not source_matches(unit, source):
            continue
        # Exact product marks and decorative HTML entities are not language
        # translations. Preserve them byte-for-byte across all locales.
        entries[uid] = {"sourceSha256": unit["sourceSha256"], "text": source,
                        "reviewStatus": "SOURCE" if code == "en" else "IMMUTABLE_SOURCE_LITERAL",
                        "contentClass": "IMMUTABLE_DISPLAY_LITERAL"}
        conflicts.pop(uid, None)
        immutable += 1
    if code == "hi":
        for uid, source, preferred, observed in HI_EDITORIAL_DECISIONS:
            unit = units.get(uid)
            if not source_matches(unit, source) or mt.valid(unit, preferred, code):
                continue
            allowed = set(observed) | {preferred}
            current = entries.get(uid)
            dispute = conflicts.get(uid)
            if current and (current.get("sourceSha256") != unit["sourceSha256"]
                            or current.get("text") not in allowed):
                continue
            if dispute and (dispute.get("sourceSha256") != unit["sourceSha256"]
                            or not set(dispute.get("candidates", [])).issubset(allowed)):
                continue
            if not current or current.get("text") != preferred:
                applied += 1
            if dispute:
                resolved += 1
            entries[uid] = {"sourceSha256": unit["sourceSha256"], "text": preferred,
                            "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED",
                            "editorialEvidence": "artifact-15594978165/source-15589628624"}
            conflicts.pop(uid, None)
    return immutable, applied, resolved

def test_editorial_recovery():
    units = {uid: {"id": uid, "source": source, "sourceSha256": mt.sha_text(source)}
             for uid, source in IMMUTABLE_DISPLAY_LITERALS.items()}
    for uid, source, preferred, observed in HI_EDITORIAL_DECISIONS:
        unit = {"id": uid, "source": source, "sourceSha256": mt.sha_text(source)}
        assert mt.valid(unit, preferred, "hi") is None, (uid, mt.valid(unit, preferred, "hi"))
        units[uid] = unit
    assert len(HI_EDITORIAL_DECISIONS) == 22 and len(IMMUTABLE_DISPLAY_LITERALS) == 5
    uid, source, preferred, observed = next(x for x in HI_EDITORIAL_DECISIONS if x[3])
    digest = units[uid]["sourceSha256"]
    entries = {}
    conflicts = {uid: {"sourceSha256": digest, "candidates": observed}}
    assert apply_editorial_recovery("hi", units, entries, conflicts) == (5, 22, 1)
    assert not conflicts and len(entries) == 27
    assert apply_editorial_recovery("hi", units, entries, conflicts) == (5, 0, 0)
    contested = {uid: {"sourceSha256": digest, "candidates": observed + ["Unexamined variant"]}}
    empty = {}
    apply_editorial_recovery("hi", units, empty, contested)
    assert uid not in empty and uid in contested
    newer = {uid: {"sourceSha256": digest, "text": "Unexamined authored variant"}}
    apply_editorial_recovery("hi", units, newer, {})
    assert newer[uid]["text"] == "Unexamined authored variant"
    stale = dict(units)
    stale[uid] = dict(units[uid], source="Changed source", sourceSha256=mt.sha_text("Changed source"))
    empty = {}
    apply_editorial_recovery("hi", stale, empty, {})
    assert uid not in empty
    for locale in ("en", "fr", "bra"):
        empty = {}
        assert apply_editorial_recovery(locale, units, empty, {}) == (5, 0, 0)
        assert set(empty) == set(IMMUTABLE_DISPLAY_LITERALS)

def load_prior_selection(directory, corpus, codes):
    """Explicit exact-corpus historical draft selection, not an approval."""
    if directory is None:
        return {}
    root = Path(directory)
    coverage = mt.read(root / "coverage.json")
    if (coverage.get("status") != "DRAFT_ONLY" or coverage.get("releaseAuthorized") is not False
            or coverage.get("nativeReviewPassed") != 0 or coverage.get("sourceUnits") != len(corpus["units"])
            or coverage.get("inScopeCount") != len(codes)):
        raise ValueError("Historical selection scope is not the current draft corpus")
    rows = {row["locale"]: row for row in coverage["coverage"]}
    if len(rows) != len(coverage["coverage"]) or set(rows) != set(codes):
        raise ValueError("Historical selection locale ledger mismatch")
    ids = {u["id"] for u in corpus["units"]}
    selected = {}
    for code in codes:
        pack = mt.read(root / (code + ".json"))
        entries, missing = pack.get("entries"), pack.get("missingIds")
        if (pack.get("schemaVersion") != 1 or pack.get("locale") != code
                or pack.get("releaseAuthorized") is not False
                or pack.get("corpusSha256") != corpus["corpusSha256"]
                or not isinstance(entries, dict) or not isinstance(missing, list)
                or set(entries) & set(missing) or set(entries) | set(missing) != ids
                or len(missing) != len(set(missing))
                or len(entries) != rows[code]["draftEntries"] or len(missing) != rows[code]["missing"]
                or not isinstance(pack.get("conflicts"), dict)):
            raise ValueError("Historical selection packet mismatch for " + code)
        selected[code] = entries
    if sum(len(v) for v in selected.values()) != coverage["draftEntries"]:
        raise ValueError("Historical selection total mismatch")
    return selected


def retain_reanchored_display_terms(code, units, entries, conflicts, prior):
    """Restore exact, already identified display literals after their source line moves."""
    bound_terms = {(row["sourceSha256"], row["text"]) for row in BULK_EDITORIAL["records"]
                   if code == "hinglish" and row["kind"] == "RETAINED_DISPLAY_TERM"}
    retained = 0
    for uid, old in prior.items():
        if uid in entries or uid in conflicts or not isinstance(old, dict):
            continue
        unit = units.get(uid)
        if not unit or old.get("sourceSha256") != unit["sourceSha256"] or old.get("text") != unit["source"]:
            continue
        mark = (old.get("reviewStatus") == "IMMUTABLE_SOURCE_LITERAL" and
                unit["source"] in IMMUTABLE_DISPLAY_LITERALS.values())
        term = (old.get("reviewStatus") == "RETAINED_DISPLAY_TERM" and
                (unit["sourceSha256"], old["text"]) in bound_terms)
        if mark or term:
            entries[uid] = dict(old)
            retained += 1
    return retained


def retain_prior_drafts(code, units, entries, conflicts, prior):
    """Retain an exact still-valid prior selection only as a disputed draft.

    Run after editorial adjudication; never overwrite current selections,
    remove a review dispute, restore known invalid text or cross a source hash.
    """
    if code == "en":
        return 0
    retained = 0
    for uid, old in prior.items():
        unit = units.get(uid)
        dispute = conflicts.get(uid)
        if uid in entries or not unit or not isinstance(old, dict) or not isinstance(dispute, dict):
            continue
        if (old.get("sourceSha256") != unit["sourceSha256"] or
                dispute.get("sourceSha256") != unit["sourceSha256"] or
                dispute.get("classification") == "BIRTH_DATE_TIME_LABEL_COLLISION" or
                old.get("reviewStatus") != "DRAFT_NATIVE_REVIEW_REQUIRED"):
            continue
        value = old.get("text")
        if not isinstance(value, str) or mt.valid(unit, value, code):
            continue
        candidates = dispute.get("candidates", [])
        if not isinstance(candidates, list) or not any(isinstance(x, str) and unicodedata.normalize("NFC", x) == unicodedata.normalize("NFC", value) for x in candidates):
            continue
        row = {"sourceSha256": unit["sourceSha256"], "text": value,
               "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED",
               "historicalSelection": "EXACT_CORPUS_PRIOR_DRAFT_RETAINED_WITH_DISPUTE"}
        if old.get("origin") == PLACEHOLDER_ORIGIN and unit["source"] in mt.CANONICAL and value == unit["source"]:
            row["origin"] = PLACEHOLDER_ORIGIN
        elif isinstance(old.get("origins"), list) and PLACEHOLDER_ORIGIN in old["origins"] and unit["source"] in mt.CANONICAL and value == unit["source"]:
            row["origins"] = origin_labels(candidate_origin(unit, value, old["origins"]))
        entries[uid] = row
        # Keep the complete alternative ledger; the explicit conflict remains a
        # qualification blocker even if only a previously rejected form remains.
        dispute["existingRetained"] = True
        dispute["historicalSelectionRetained"] = True
        retained += 1
    return retained


def merge(corpus,registry,seed_dir,folders,out,prior_selected_dir=None):
    units=corpus["units"]
    if corpus.get("schemaVersion")!=1 or mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":")))!=corpus["corpusSha256"]:
        raise ValueError("Invalid corpus digest")
    byid={u["id"]:u for u in units}
    if len(byid)!=len(units) or any(mt.sha_text(u["source"])!=u["sourceSha256"] for u in units):
        raise ValueError("Invalid source units")
    codes=[r["code"] for r in registry if r["code"] not in DEFERRED]
    if codes!=corpus.get("targetLocales") or len(set(codes))!=len(codes):
        raise ValueError("Scope mismatch")
    prior_selected=load_prior_selection(prior_selected_dir,corpus,codes)
    pools={c:{} for c in codes}
    contested={c:set() for c in codes}
    unqualified={c:{} for c in codes}
    rejects=0
    # Research-backed PDF terms are private candidates. The ordinary merge
    # still retains current authored forms and reports unresolved alternatives.
    for code, review in mt.PDF_MOON_SIGN["locales"].items():
        if code not in pools or not review["draft"]:
            continue
        for uid in mt.PDF_MOON_SIGN["ids"]:
            unit = byid.get(uid)
            if (unit and unit["sourceSha256"] == mt.PDF_MOON_SIGN["sourceSha256"]
                    and not mt.valid(unit, review["draft"], code)):
                add_candidate(pools[code], uid, review["draft"], OTHER)
    for folder in folders:
        for file in sorted(Path(folder).rglob("*.json")):
            obj=mt.read(file)
            if not isinstance(obj,dict) or obj.get("locale") not in pools or obj.get("releaseAuthorized") is not False or not isinstance(obj.get("entries"),dict):
                continue
            code=obj["locale"]
            for uid,entry in obj["entries"].items():
                u=byid.get(uid)
                if u is None or not isinstance(entry,dict) or entry.get("sourceSha256")!=u["sourceSha256"]:
                    rejects+=1;continue
                text=entry.get("text")
                reason=mt.valid(u,text,code)
                if reason:
                    if canonical_alternate(u,text,reason):
                        unqualified[code].setdefault(uid,set()).add(text)
                    rejects+=1;continue
                origins=entry.get("origins",[entry.get("origin")])
                add_candidate(pools[code],uid,text,candidate_origin(u,text,origins))
            conflicts=obj.get("conflicts",{})
            if not isinstance(conflicts,dict):
                rejects+=1;continue
            for uid,conflict in conflicts.items():
                u=byid.get(uid)
                choices=mt.source_bound_alternatives(obj,u,conflict,corpus["corpusSha256"]) if u is not None else None
                if choices is None:
                    rejects+=1;continue
                retained=obj["entries"].get(uid)
                observed=list(choices)
                if (isinstance(retained,dict) and isinstance(retained.get("text"),str)
                        and mt.quality_exclusion(u,retained["text"],code)!="UNLOCALIZED_ZODIAC_LABEL"):
                    observed.append(retained["text"])
                fully_identified=mt.known_sign_dispute(code,u,observed)
                if conflict.get("existingRetained") is True:
                    valid_retained=isinstance(retained,dict) and retained.get("sourceSha256")==u["sourceSha256"] and not mt.valid(u,retained.get("text"),code)
                    if not valid_retained and not fully_identified:
                        contested[code].add(uid)
                elif len(choices)==1 and not fully_identified:
                    contested[code].add(uid)
                origins=conflict.get("candidateOrigins",{})
                if not isinstance(origins,dict):
                    origins={}
                for text in choices:
                    reason=mt.valid(u,text,code)
                    if reason:
                        if canonical_alternate(u,text,reason):
                            unqualified[code].setdefault(uid,set()).add(text)
                            pools[code].setdefault(uid,{})
                        if not fully_identified:
                            contested[code].add(uid)
                        rejects+=1;continue
                    add_candidate(pools[code],uid,text,candidate_origin(u,text,origins.get(text)))
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    coverage=[]
    for code in codes:
        path=Path(seed_dir)/(code+".json")
        seed=mt.read(path) if path.is_file() else {}
        if seed and (seed.get("locale")!=code or seed.get("corpusSha256")!=corpus["corpusSha256"] or seed.get("releaseAuthorized") is not False):
            raise ValueError("Invalid current seed "+code)
        entries={}
        for uid,entry in seed.get("entries",{}).items():
            u=byid.get(uid)
            if not u or not isinstance(entry,dict) or entry.get("sourceSha256")!=u["sourceSha256"] or not isinstance(entry.get("text"),str) or not entry["text"].strip() or not mt.protected_tokens_match(u,entry["text"]) or mt.quality_exclusion(u,entry["text"],code) or not mt.regional_script_valid(u["source"],entry["text"],code):
                rejects+=1;continue
            entries[uid]={"sourceSha256":u["sourceSha256"],"text":entry["text"],"reviewStatus":"SOURCE" if code=="en" else "DRAFT_NATIVE_REVIEW_REQUIRED"}
        seeded_ids=set(entries)
        conflicts={}
        for uid,choices in pools[code].items():
            unit=byid[uid]
            source_sha=unit["sourceSha256"]
            # Canonically equivalent Unicode spellings are one candidate. Keep
            # an observed form and prefer the NFC form when it was supplied.
            normal_forms={}
            for choice in sorted(choices):
                normal=unicodedata.normalize("NFC",choice)
                if normal not in normal_forms or choice==normal:
                    normal_forms[normal]=choice
            rejected_alternates=unqualified[code].get(uid,set())
            if uid in entries:
                preferred=unicodedata.normalize("NFC",entries[uid]["text"])
                normal_forms.pop(preferred,None)
                rejected_alternates={text for text in rejected_alternates if unicodedata.normalize("NFC",text)!=preferred}
            elif len(normal_forms)==1 and uid not in contested[code] and not rejected_alternates:
                text=next(iter(normal_forms.values()))
                entry={"sourceSha256":source_sha,"text":text,"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}
                if choices[text]==PLACEHOLDER:
                    entry["origin"]=PLACEHOLDER_ORIGIN
                elif choices[text]&PLACEHOLDER:
                    entry["origins"]=origin_labels(choices[text])
                entries[uid]=entry
                continue
            if not normal_forms and not rejected_alternates:
                continue
            retained=uid in entries
            candidates=sorted(set(normal_forms.values())|rejected_alternates)
            conflict={"sourceSha256":source_sha,"existingRetained":retained,"candidates":candidates}
            known_origins={text:origin_labels(choices[text]) for text in candidates if choices.get(text,0)&PLACEHOLDER}
            if known_origins:
                conflict["candidateOrigins"]=known_origins
            source=unit["source"]
            if retained and source in mt.CANONICAL and candidates==[source] and preferred!=source:
                # A known literal fallback is not evidence of a competing
                # translation. Keep the raw row and require review whenever
                # any alternate origin or rejected competitor is unresolved.
                if choices[source]==PLACEHOLDER:
                    conflict["classification"]="CANONICAL_PLACEHOLDER_ONLY"
                else:
                    conflict["classification"]="POSSIBLE_CANONICAL_PLACEHOLDER"
            conflicts[uid]=conflict
        apply_reviewed_pdf_birth_pair(code,byid,entries,conflicts)
        quarantine_birth_field_collision(byid,entries,conflicts)
        immutable_count, editorial_applied, editorial_resolved = apply_editorial_recovery(code, byid, entries, conflicts)
        bulk_counts = bulk.apply_hinglish_editorial(code, byid, entries, conflicts, mt, BULK_EDITORIAL)
        current_editorial_counts = bulk.apply_current_editorial(code, byid, entries, conflicts, mt, CURRENT_EDITORIAL, corpus['corpusSha256'], prior_selected.get(code))
        retained_display = retain_reanchored_display_terms(code, byid, entries, conflicts, prior_selected.get(code, {}))
        priority_filled, priority_corrected, priority_resolved = priority_editorial.apply(code, byid, entries, conflicts, mt)
        exact_memory_count = bulk.recover_exact_memory(code, byid, entries, conflicts, mt)
        royal_named_terms = bulk.recover_royal_named_terms(code, byid, entries, conflicts, mt)
        historical_retained=retain_prior_drafts(code,byid,entries,conflicts,prior_selected.get(code,{}))
        quarantine_birth_field_collision(byid,entries,conflicts)
        historical_retained=sum(row.get("historicalSelection")=="EXACT_CORPUS_PRIOR_DRAFT_RETAINED_WITH_DISPUTE" for row in entries.values())
        selected_disputed=sum(uid in conflicts for uid in entries)
        seed_count=len(seeded_ids.intersection(entries))
        missing=[u["id"] for u in units if u["id"] not in entries]
        missing_disputed=sum(uid in conflicts for uid in missing)
        confirmed=sum(row.get("classification")=="CANONICAL_PLACEHOLDER_ONLY" for row in conflicts.values())
        possible=sum(row.get("classification")=="POSSIBLE_CANONICAL_PLACEHOLDER" for row in conflicts.values())
        coverage.append({"locale":code,"sourceUnits":len(units),"authoredSeeds":seed_count,"recovered":len(entries)-seed_count,"draftEntries":len(entries),"missing":len(missing),"conflicts":len(conflicts),"conflictsRequiringReview":len(conflicts)-confirmed,"confirmedCanonicalPlaceholderConflicts":confirmed,"possibleCanonicalPlaceholderConflicts":possible,"nativeReviewPassed":0,"historicalSelectedDraftsRetained":historical_retained,"selectedWithUnresolvedConflicts":selected_disputed,"unconflictedDraftEntries":len(entries)-selected_disputed,"missingWithConflicts":missing_disputed,"missingWithoutConflicts":len(missing)-missing_disputed,"immutableSourceEntries":immutable_count,"reanchoredDisplayTermsRetained":retained_display,"editorialDraftRepairs":editorial_applied,"editorialDisputesResolved":editorial_resolved,"bulkEditorialMissingFilled":bulk_counts["missingFilled"],"bulkEditorialExistingCorrected":bulk_counts["existingCorrected"],"bulkEditorialDisputesAdjudicated":bulk_counts["knownDisputesAdjudicated"],"bulkEditorialUnexaminedHeld":bulk_counts["unexaminedVariantsHeld"],"bulkEditorialRetainedTerms":bulk_counts["retainedDisplayTerms"],"bulkExactMemoryFilled":exact_memory_count,"royalNamedTermsFilled":royal_named_terms,"priorityEditorialFilled":priority_filled,"priorityEditorialCorrected":priority_corrected,"priorityEditorialDisputesResolved":priority_resolved,"currentEditorialMissingFilled":current_editorial_counts["missingFilled"],"currentEditorialCorrected":current_editorial_counts["existingCorrected"],"currentEditorialDisputesAdjudicated":current_editorial_counts["knownDisputesAdjudicated"],"currentEditorialUnexaminedHeld":current_editorial_counts["unexaminedVariantsHeld"]})
        mt.write(out/(code+".json"),{"schemaVersion":1,"locale":code,"corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,"entries":entries,"missingIds":missing,"conflicts":conflicts})
    result={"status":"DRAFT_ONLY","releaseAuthorized":False,"catalogCount":len(codes)+len(DEFERRED),"inScopeCount":len(codes),"deferredLocales":sorted(DEFERRED),"sourceUnits":len(units),"draftEntries":sum(r["draftEntries"] for r in coverage),"missing":sum(r["missing"] for r in coverage),"conflicts":sum(r["conflicts"] for r in coverage),"rejected":rejects,"nativeReviewPassed":0,"coverage":coverage}
    for metric in ("historicalSelectedDraftsRetained","selectedWithUnresolvedConflicts","unconflictedDraftEntries","missingWithConflicts","missingWithoutConflicts","conflictsRequiringReview","confirmedCanonicalPlaceholderConflicts","possibleCanonicalPlaceholderConflicts","immutableSourceEntries","reanchoredDisplayTermsRetained","editorialDraftRepairs","editorialDisputesResolved","bulkEditorialMissingFilled","bulkEditorialExistingCorrected","bulkEditorialDisputesAdjudicated","bulkEditorialUnexaminedHeld","bulkEditorialRetainedTerms","bulkExactMemoryFilled","royalNamedTermsFilled","priorityEditorialFilled","priorityEditorialCorrected","priorityEditorialDisputesResolved","currentEditorialMissingFilled","currentEditorialCorrected","currentEditorialDisputesAdjudicated","currentEditorialUnexaminedHeld"):
        result[metric]=sum(row[metric] for row in coverage)
    assert result["draftEntries"]==result["unconflictedDraftEntries"]+result["selectedWithUnresolvedConflicts"]
    assert result["missing"]==result["missingWithConflicts"]+result["missingWithoutConflicts"]
    mt.write(out/"coverage.json",result)
    return result

def test_royal_named_terms():
    digest=mt.sha_text("Cancer")
    refs=["zodiac.cancer","royal.term.cancer","dictionary.medicalCancer"]
    units={uid:{"id":uid,"source":"Cancer","sourceSha256":digest} for uid in refs}
    old={"text":"Krebs","sourceSha256":digest,"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}
    for conflict in ({refs[0]:{}},{refs[1]:{}}):
        entries={refs[0]:old}
        assert not bulk.recover_royal_named_terms("de",units,entries,conflict,mt)
    entries={refs[0]:old}
    assert bulk.recover_royal_named_terms("de",units,entries,{},mt)==1
    assert entries[refs[1]]["text"]=="Krebs" and refs[2] not in entries
    assert not bulk.recover_royal_named_terms("de",units,entries,{},mt)
    entries={refs[0]:{**old,"sourceSha256":"stale"}}
    assert not bulk.recover_royal_named_terms("de",units,entries,{},mt)


def test_reanchored_display_terms():
    term = next(row for row in BULK_EDITORIAL["records"] if row["kind"] == "RETAINED_DISPLAY_TERM" and row["text"] == "Nakshatra")
    uid = "authored.moved"
    unit = {"source": term["text"], "sourceSha256": term["sourceSha256"]}
    old = {"sourceSha256": unit["sourceSha256"], "text": unit["source"], "reviewStatus": "RETAINED_DISPLAY_TERM"}
    entries = {}
    assert retain_reanchored_display_terms("hinglish", {uid: unit}, entries, {}, {uid: old}) == 1
    assert entries[uid] == old
    assert retain_reanchored_display_terms("hinglish", {uid: unit}, entries, {}, {uid: old}) == 0
    for code, conflict, selected in (("hi", {}, old), ("hinglish", {uid: {}}, old),
                                     ("hinglish", {}, {**old, "sourceSha256": "stale"})):
        entries = {}
        assert retain_reanchored_display_terms(code, {uid: unit}, entries, conflict, {uid: selected}) == 0 and not entries


def test_prior_selection_retention():
    source="Home"; uid="public.home"; digest=mt.sha_text(source)
    unit={"id":uid,"source":source,"sourceSha256":digest}
    units=[unit]
    corpus={"schemaVersion":1,"units":units,"corpusSha256":mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":"))),"targetLocales":["fr"]}
    scope=[{"code":"fr"}]
    with tempfile.TemporaryDirectory() as temp:
        root=Path(temp)
        seed,first,second,prior,merged=(root/name for name in ("seed","first","second","prior","merged"))
        def pack(text):
            return {"schemaVersion":1,"locale":"fr","corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,
                    "entries":{uid:{"sourceSha256":digest,"text":text,"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}}}
        mt.write(first/"fr.json",pack("Accueil"))
        mt.write(second/"fr.json",pack("Domicile"))
        base=merge(corpus,scope,seed,[first],prior)
        assert base["draftEntries"]==1 and base["conflicts"]==0
        result=merge(corpus,scope,seed,[prior,second],merged,prior)
        packet=mt.read(merged/"fr.json")
        assert result["draftEntries"]==result["historicalSelectedDraftsRetained"]==1
        assert result["selectedWithUnresolvedConflicts"]==1 and result["unconflictedDraftEntries"]==0
        assert result["conflicts"]==1 and result["nativeReviewPassed"]==0 and result["releaseAuthorized"] is False
        assert packet["entries"][uid]["text"]=="Accueil" and packet["conflicts"][uid]["existingRetained"] is True
        assert packet["conflicts"][uid]["candidates"]==["Accueil","Domicile"]
        # New authored current copy always wins.
        mt.write(seed/"fr.json",pack("Page d'accueil"))
        next_result=merge(corpus,scope,seed,[prior,second],merged,prior)
        assert mt.read(merged/"fr.json")["entries"][uid]["text"]=="Page d'accueil"
        assert next_result["historicalSelectedDraftsRetained"]==0 and next_result["conflicts"]==1
        stale=mt.read(prior/"fr.json");stale["corpusSha256"]="stale";mt.write(prior/"fr.json",stale)
        try: load_prior_selection(prior,corpus,["fr"])
        except ValueError: pass
        else: raise AssertionError("Stale prior selection was accepted")
    print("HISTORICAL_DRAFT_RETENTION_PASS: exact corpus, retained disputes, current seed priority and stale rejection")


def self_test():
    test_prior_selection_retention()
    moon = mt.PDF_MOON_SIGN
    assert moon["sourceSha256"] == mt.sha_text("Moon Sign")
    assert set(moon["ids"]) == {"pdf.kundliClient.moonSign", "pdf.kundliServer.moonSign"}
    assert moon["nativeReviewPassed"] == 0 and moon["releaseAuthorized"] is False
    for code, review in moon["locales"].items():
        assert review["references"] and all(url.startswith("https://") for url in review["references"])
        for uid in moon["ids"]:
            unit = {"id": uid, "source": moon["source"], "sourceSha256": moon["sourceSha256"]}
            if review["draft"]:
                assert mt.valid(unit, review["draft"], code) is None
            if code == "ko":
                assert mt.quality_exclusion(unit, "달 표시", code) == "SOURCE_BOUND_REJECTED_VARIANT"
                assert mt.quality_exclusion(dict(unit, sourceSha256=mt.sha_text("New label")), "달 표시", code) is None
                assert mt.quality_exclusion(dict(unit, id="other.moon"), "달 표시", code) is None
    for locale, review in PDF_BIRTH_REVIEW.items():
        units = {uid: {"id": uid, "source": "Date of Birth" if uid.endswith(".dob") else "Time of Birth",
                       "sourceSha256": field["sourceSha256"]} for uid, field in review["fields"].items()}
        assert all(mt.sha_text(unit["source"]) == unit["sourceSha256"] for unit in units.values())
        def disputes():
            return {uid: {"existingRetained": False, "candidates": list(field["observedForms"])}
                    for uid, field in review["fields"].items()}
        for changed in ("new_form", "changed_source", "retained", "missing_clock"):
            pending, source, picked = disputes(), {k: dict(v) for k,v in units.items()}, {}
            clock = "pdf.kundliServer.tob"
            if changed == "new_form": pending[clock]["candidates"].append("unknown competing form")
            if changed == "changed_source": source[clock]["sourceSha256"] = mt.sha_text("New clock")
            if changed == "retained": pending[clock]["existingRetained"] = True
            if changed == "missing_clock": del pending[clock]
            before = json.dumps(pending)
            apply_reviewed_pdf_birth_pair(locale, source, picked, pending)
            assert not picked and json.dumps(pending) == before
        pending, picked = disputes(), {}
        apply_reviewed_pdf_birth_pair(locale, units, picked, pending)
        assert not pending and len(picked) == 2
        assert all(picked[uid]["text"] == field["preferred"] for uid, field in review["fields"].items())
        before = json.dumps(picked)
        apply_reviewed_pdf_birth_pair(locale, units, picked, pending)
        assert json.dumps(picked) == before

    source="Home"
    h=mt.sha_text(source)
    units=[{"id":"public.home","source":source,"sourceSha256":h}]
    corpus={"schemaVersion":1,"corpusSha256":mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":"))),"units":units,"targetLocales":["fr","de"]}
    registry=[{"code":"fr"},{"code":"de"},{"code":"tcy"}]
    with tempfile.TemporaryDirectory() as d:
        d=Path(d);seed=d/"seed";old=d/"old";out=d/"out"
        seed.mkdir();old.mkdir()
        mt.write(seed/"fr.json",{"locale":"fr","corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,"entries":{"public.home":{"sourceSha256":h,"text":"Accueil"}}})
        for name,code,value,sh in [("fr","fr","Domicile",h),("de1","de","Startseite",h),("de2","de","Heim",h),("bad","de","Alte Seite","bad"),("deferred","tcy","test",h)]:
            mt.write(old/(name+".json"),{"locale":code,"releaseAuthorized":False,"entries":{"public.home":{"sourceSha256":sh,"text":value}}})
        r=merge(corpus,registry,seed,[old],out)
        assert r["inScopeCount"]==2 and r["draftEntries"]==1 and r["missing"]==1
        assert r["conflicts"]==2 and r["rejected"]==1
        assert mt.read(out/"fr.json")["entries"]["public.home"]["text"]=="Accueil"
        assert not mt.read(out/"de.json")["entries"]
        assert not (out/"tcy.json").exists() and r["releaseAuthorized"] is False
        replay=d/"replay"
        r=merge(corpus,registry,seed,[out],replay)
        assert r["conflicts"]==2 and r["draftEntries"]==1 and r["missing"]==1
        assert [mt.read(replay/(code+".json")) for code in ["fr","de"]]==[mt.read(out/(code+".json")) for code in ["fr","de"]]
        legacy=mt.read(out/"de.json")
        legacy["conflicts"]["public.home"].pop("sourceSha256")
        legacy_dir=d/"legacy"
        mt.write(legacy_dir/"de.json",legacy)
        r=merge(corpus,registry,seed,[legacy_dir],replay)
        assert r["conflicts"]==1 and r["missing"]==1
        assert mt.read(replay/"de.json")["conflicts"]["public.home"]["candidates"]==["Heim","Startseite"]
        legacy["corpusSha256"]="stale"
        legacy["conflicts"]["public.home"]["candidates"]=["Falsch"]
        changed=d/"changed";mt.write(changed/"de.json",legacy)
        r=merge(corpus,registry,seed,[changed],replay)
        assert r["conflicts"]==0 and r["rejected"]==1
        legacy["conflicts"]["public.home"]["sourceSha256"]=h
        legacy["conflicts"]["public.home"]["candidates"]=["Heim","Home"]
        mt.write(changed/"de.json",legacy)
        r=merge(corpus,registry,seed,[changed],replay)
        assert r["conflicts"]==1 and r["rejected"]==1
        replayed=mt.read(replay/"de.json")
        assert not replayed["entries"] and replayed["conflicts"]["public.home"]["candidates"]==["Heim"]
        legacy["conflicts"]["public.home"]["candidates"]=["Zu Hause am Café","Zu Hause am Cafe\u0301"]
        mt.write(changed/"de.json",legacy)
        r=merge(corpus,registry,seed,[changed],replay)
        assert r["conflicts"]==0 and r["missing"]==0
        assert mt.read(replay/"de.json")["entries"]["public.home"]["text"]=="Zu Hause am Café"
    test_placeholder_evidence()
    test_birth_field_collision()
    test_reanchored_display_terms()
    test_royal_named_terms()
    test_editorial_recovery()
    bulk.self_test(mt,BULK_EDITORIAL)
    bulk.self_test_current_editorial(mt,CURRENT_EDITORIAL)
    print("SCOPED_RECONCILIATION_PASS (merge, replay, legacy, stale, Unicode, unresolved and placeholder provenance)")

def test_birth_field_collision():
    date, clock = "pdf.kundliServer.dob", "pdf.kundliServer.tob"
    units = {date:{"source":"Date of Birth"}, clock:{"source":"Time of Birth"}}
    for u in units.values():
        u["sourceSha256"] = mt.sha_text(u["source"])
    entries = {date:{"text":"Fecha de nacimiento"}, clock:{"text":"Fecha de nacimiento"}}
    conflicts = {}
    quarantine_birth_field_collision(units, entries, conflicts)
    assert not entries and set(conflicts) == {date, clock}
    snapshot = json.dumps(conflicts, sort_keys=True)
    quarantine_birth_field_collision(units, entries, conflicts)
    assert json.dumps(conflicts, sort_keys=True) == snapshot
    entries = {date:{"text":"Fecha de nacimiento"}, clock:{"text":"Hora de nacimiento"}}
    conflicts = {}
    quarantine_birth_field_collision(units, entries, conflicts)
    assert len(entries)==2 and not conflicts


def test_placeholder_evidence():
    units=[{"id":"core.puja","source":"Puja","sourceSha256":mt.sha_text("Puja")}]
    corpus={"schemaVersion":1,"corpusSha256":mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":"))),"units":units,"targetLocales":["hi"]}
    scope=[{"code":"hi"}]
    uid=units[0]["id"]
    sha=units[0]["sourceSha256"]
    with tempfile.TemporaryDirectory() as temp:
        root=Path(temp)
        seed,raw,unknown,out,replay=(root/name for name in ("seed","raw","unknown","out","replay"))

        def pack(entry):
            return {"schemaVersion":1,"locale":"hi","corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,"entries":{uid:{"sourceSha256":sha,**entry}}}

        mt.write(seed/"hi.json",pack({"text":"पूजा"}))
        mt.write(raw/"hi.json",pack({"text":"Puja","origin":PLACEHOLDER_ORIGIN}))
        confirmed=merge(corpus,scope,seed,[raw],out)
        assert confirmed["conflicts"]==confirmed["confirmedCanonicalPlaceholderConflicts"]==1
        assert confirmed["conflictsRequiringReview"]==confirmed["possibleCanonicalPlaceholderConflicts"]==0
        row=mt.read(out/"hi.json")["conflicts"][uid]
        assert row["candidates"]==["Puja"] and row["candidateOrigins"]=={"Puja":[PLACEHOLDER_ORIGIN]}
        assert merge(corpus,scope,seed,[out],replay)["confirmedCanonicalPlaceholderConflicts"]==1

        mt.write(unknown/"hi.json",pack({"text":"Puja"}))
        possible=merge(corpus,scope,seed,[unknown],replay)
        assert possible["conflicts"]==possible["conflictsRequiringReview"]==possible["possibleCanonicalPlaceholderConflicts"]==1
        assert possible["confirmedCanonicalPlaceholderConflicts"]==0
        mixed=merge(corpus,scope,seed,[out,unknown],replay)
        assert mixed["conflictsRequiringReview"]==1 and mixed["confirmedCanonicalPlaceholderConflicts"]==0
        row=mt.read(replay/"hi.json")["conflicts"][uid]
        assert row["candidateOrigins"]=={"Puja":[PLACEHOLDER_ORIGIN,OTHER_ORIGIN]}
        assert merge(corpus,scope,seed,[replay],root/"mixed")["conflictsRequiringReview"]==1

        mt.write(unknown/"hi.json",pack({"text":"पूजन","origin":PLACEHOLDER_ORIGIN}))
        disagreement=merge(corpus,scope,seed,[raw,unknown],out)
        assert disagreement["conflictsRequiringReview"]==1 and disagreement["confirmedCanonicalPlaceholderConflicts"]==0
        row=mt.read(out/"hi.json")["conflicts"][uid]
        assert row["candidates"]==["Puja","पूजन"] and row["candidateOrigins"]=={"Puja":[PLACEHOLDER_ORIGIN]}
        assert merge(corpus,scope,seed,[out],replay)["conflictsRequiringReview"]==1
        assert mt.read(replay/"hi.json")["conflicts"][uid]["candidates"]==["Puja","पूजन"]

def main():
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true")
    p.add_argument("--corpus");p.add_argument("--registry");p.add_argument("--seed-dir");p.add_argument("--draft-dir",action="append",default=[]);p.add_argument("--out");p.add_argument("--prior-selected-dir",help="Exact previous reconciled draft corpus; preserve unresolved alternatives")
    a=p.parse_args()
    if a.self_test: self_test();return
    if not all([a.corpus,a.registry,a.seed_dir,a.out]):p.error("Corpus, registry, current seeds and output required")
    r=merge(mt.read(a.corpus),mt.read(a.registry),a.seed_dir,a.draft_dir,a.out,a.prior_selected_dir)
    print(json.dumps({k:v for k,v in r.items() if k!="coverage"}))
if __name__=="__main__": main()
