"""Isolated public-source draft inference for scheduled Indic languages.

Model: IndicTrans2 English-to-Indic distilled 200M, MIT (Gala et al., TMLR 2023).
CTranslate2 int8 conversion is public model data, not remote executable code.
Never accepts customer data, production secrets, or sends generated copy to runtime.
"""
import argparse
import hashlib
import importlib.util
import json
import os
import re
import sys
import time
import unicodedata
from pathlib import Path

MODEL = "zaidwhys/indictrans2-en-indic-dist-200M-ct2-int8"
REV = "abf8512c45febe9cc9fbb30ee781bb3be4f18956"
HASHES = {
    "model.bin": "c2cbf665f6a11655291641f6cf4bf047bd86bdec0c7ea368f948bc8a01b27c8d",
    "model.SRC": "3cedc5cbcc740369b76201942a0f096fec7287fee039b55bdb956f301235b914",
    "model.TGT": "ac9257c8e76b8b607705b959cc3d075656ea33032f7a974e467b8941df6e98d4",
}
# Scheduled-language target tags from IndicTrans2; keep product script choices.
TARGETS = {"hi": ("hin_Deva", 0x0900, 0x097F),
           "bn": ("ben_Beng", 0x0980, 0x09FF),
           "te": ("tel_Telu", 0x0C00, 0x0C7F),
           "mr": ("mar_Deva", 0x0900, 0x097F),
           "ta": ("tam_Taml", 0x0B80, 0x0BFF),
           "ur": ("urd_Arab", 0x0600, 0x06FF),
           "gu": ("guj_Gujr", 0x0A80, 0x0AFF),
           "kn": ("kan_Knda", 0x0C80, 0x0CFF),
           "or": ("ory_Orya", 0x0B00, 0x0B7F),
           "ml": ("mal_Mlym", 0x0D00, 0x0D7F),
           "pa": ("pan_Guru", 0x0A00, 0x0A7F),
           "as": ("asm_Beng", 0x0980, 0x09FF),
           "mai": ("mai_Deva", 0x0900, 0x097F),
           "sa": ("san_Deva", 0x0900, 0x097F),
           "ne": ("npi_Deva", 0x0900, 0x097F),
           "ks": ("kas_Arab", 0x0600, 0x06FF),
           "sd": ("snd_Arab", 0x0600, 0x06FF),
           "brx": ("brx_Deva", 0x0900, 0x097F),
           "sat": ("sat_Olck", 0x1C50, 0x1C7F),
           "mni": ("mni_Mtei", 0xABC0, 0xABFF),
           "doi": ("doi_Deva", 0x0900, 0x097F),
           # Explicit fallback retains the existing product's Devanagari Konkani mapping.
           "kok": ("gom_Deva", 0x0900, 0x097F)}
SPEC = importlib.util.spec_from_file_location("offline_mt", Path(__file__).with_name("localization-offline-mt.py"))
base = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(base)

# Source-bound technical identifiers are not ordinary translatable English.
# This explicit list is deliberately narrower than arbitrary capitalized words.
# Base numeric, placeholder, URL, email, canonical-term and content checks
# still run against the original source/result BEFORE this script-only check.
SOURCE_TECHNICAL_IDS = re.compile(
    r"(?<![A-Za-z0-9_])(?:UTF-8|SUPER_ADMIN|API_KEY|CC0|D(?:1|2|3|4|7|9|10|12|16|20|24|27|30|40|45|60)|"
    r"AI|API|VIP|SKU|PIN|HTTPS|HTTP|URL|CSRF|DNS|SPF|DKIM|DMARC|IST|ID|HTML|ASCII|RAM|CMS|ZIP|TXT|JSON|SSL|CSS|UI|SEO|RTL|FAQ|QR|GPS|KYC|SLA|SOP|HD|NASA|POST)(?![A-Za-z0-9_])"
)

def strip_source_technical_identifiers(source, result):
    from collections import Counter
    allowance = Counter(SOURCE_TECHNICAL_IDS.findall(source))
    actual = Counter(SOURCE_TECHNICAL_IDS.findall(result))
    # No invented, duplicated, or substring-matched Latin tokens.
    if any(count > allowance[token] for token, count in actual.items()):
        return None
    return SOURCE_TECHNICAL_IDS.sub("", result)


def validated(unit, result, code):
    error = base.valid(unit, result, code)
    if error:
        return error
    if unit["source"] in base.CANONICAL:
        return None
    _, low, high = TARGETS[code]
    # All letters must be in the required script, except exact protected
    # Latin identifiers. Mixed Oriya/Bengali/Arabic Santali fails closed.
    literal_stripped = strip_source_technical_identifiers(unit["source"], result)
    if literal_stripped is None:
        return "MIXED_OR_WRONG_SCRIPT"
    stripped = base.PROTECTED.sub("", literal_stripped)
    for term in ("Kundli", "Panchang", "Puja", "Naksharix", "NAKSHARIX"):
        stripped = stripped.replace(term, "")
    # Combining marks are also script-specific (e.g. Odia visarga in
    # otherwise valid Ol Chiki output). Checking letters alone misses them.
    script_chars = [c for c in stripped if unicodedata.category(c)[0] in "LMN"]
    letters = [c for c in script_chars if unicodedata.category(c).startswith("L")]
    if not letters or any(not low <= ord(c) <= high for c in script_chars):
        return "MIXED_OR_WRONG_SCRIPT"
    return None

def require_target(vocabulary, tag):
    if not isinstance(vocabulary, (list, dict)) or tag not in vocabulary:
        raise RuntimeError("Indic target is missing from the model source vocabulary: " + tag)


def reuse_exact_text(units, entries, code, blocked=()):
    """Reuse one unambiguous, valid same-locale draft for identical source text.

    Missing-only grants and rejection holds apply to both donors and recipients.
    Zodiac IDs remain separate even when an ordinary label has the same text.
    Returned provenance records describe reuse; they are not new model outputs.
    """
    blocked = set(blocked)
    groups = {}
    for unit in units:
        uid = unit["id"]
        entry = entries.get(uid)
        if uid in blocked or not isinstance(entry, dict):
            continue
        if entry.get("sourceSha256") != unit["sourceSha256"] or not isinstance(entry.get("text"), str):
            continue
        key = (base.unit_group(unit), unit["source"])
        groups.setdefault(key, {}).setdefault(entry["text"], []).append(uid)
    reused = {}
    for unit in units:
        uid = unit["id"]
        if uid in entries or uid in blocked:
            continue
        candidates = groups.get((base.unit_group(unit), unit["source"]), {})
        if len(candidates) != 1:
            continue
        text, donors = next(iter(candidates.items()))
        if validated(unit, text, code) is not None:
            continue
        entries[uid] = {"sourceSha256": unit["sourceSha256"], "text": text,
                        "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED"}
        # Canonical literals are placeholders, not translated language evidence.
        # A mixed donor set must retain the more conservative provenance too.
        if (unit["source"] in base.CANONICAL and text == unit["source"]
                and any(entries[donor].get("origin") == base.PLACEHOLDER_ORIGIN for donor in donors)):
            entries[uid]["origin"] = base.PLACEHOLDER_ORIGIN
        reused[uid] = {"sourceSha256": unit["sourceSha256"], "donorIds": sorted(donors)}
    return reused

def direct_translator(model):
    """Run the verified model directly for an English to Devanagari target."""
    import ctranslate2
    import sentencepiece

    source = sentencepiece.SentencePieceProcessor(model_file=str(model/"model.SRC"))
    target = sentencepiece.SentencePieceProcessor(model_file=str(model/"model.TGT"))
    engine = ctranslate2.Translator(str(model),device="cpu",compute_type="int8",intra_threads=2,inter_threads=1)

    def translate(texts, *, tgt):
        if not tgt.endswith("_Deva"):
            raise ValueError("The direct adapter only supports Devanagari targets")
        tokens=[["eng_Latn",tgt,*source.encode(text,out_type=str)] for text in texts]
        if any(len(text)>512 for text in tokens):
            raise ValueError("A source exceeds the direct adapter token limit")
        results=engine.translate_batch(tokens,beam_size=5,max_input_length=512,max_decoding_length=384)
        return [target.decode(result.hypotheses[0]).strip() for result in results]

    return translate

def infer_isolated(translate, texts, tag, deadline):
    """Preserve good rows when one model input rejects a batch."""
    if not texts:
        return []
    if time.monotonic() >= deadline:
        return [(None, "INFERENCE_BUDGET_EXHAUSTED")] * len(texts)
    try:
        values = translate(texts, tgt=tag)
    except (ValueError, RuntimeError) as error:
        if len(texts) == 1:
            return [(None, "INFERENCE_REJECTED_" + type(error).__name__)]
        middle = len(texts) // 2
        return (infer_isolated(translate, texts[:middle], tag, deadline)
                + infer_isolated(translate, texts[middle:], tag, deadline))
    if not isinstance(values, (list, tuple)) or len(values) != len(texts):
        raise RuntimeError("Indic translation count mismatch")
    return [(value, None) for value in values]


def recover_batch(translate, pending, code, tag, deadline):
    prompts = [("Zodiac sign: " if unit["id"].startswith("zodiac.") else "")
               + unit["source"] for unit in pending]
    successes, failures, retry = {}, {}, []
    for unit, (value, error) in zip(pending, infer_isolated(translate, prompts, tag, deadline)):
        reason = error or validated(unit, value, code)
        if reason:
            failures[unit["id"]] = reason
            masked = base.mask_protected(unit["source"]) if reason == "PROTECTED_TOKEN_MISMATCH" else None
            if masked:
                retry.append((unit, *masked))
        else:
            successes[unit["id"]] = value
    attempts = repairs = 0
    if retry and time.monotonic() < deadline:
        attempts = len(retry)
        prompts = [("Zodiac sign: " if unit["id"].startswith("zodiac.") else "") + masked
                   for unit, masked, _ in retry]
        for (unit, _, tokens), (value, error) in zip(retry, infer_isolated(translate, prompts, tag, deadline)):
            restored = base.restore_protected(value, tokens) if not error and isinstance(value, str) else None
            if restored is not None and validated(unit, restored, code) is None:
                successes[unit["id"]] = restored
                del failures[unit["id"]]
                repairs += 1
    return successes, failures, attempts, repairs


def self_test():
    # Synthetic adapter fixtures, not a native language approval.
    deadline = time.monotonic() + 10
    def fragile(texts, *, tgt):
        if "bad" in texts:
            raise ValueError("fixture")
        return ["ठीक" for _ in texts]
    assert infer_isolated(fragile, ["one", "bad", "three"], "hin_Deva", deadline) == [
        ("ठीक", None), (None, "INFERENCE_REJECTED_ValueError"), ("ठीक", None)]
    assert infer_isolated(fragile, ["one"], "hin_Deva", time.monotonic() - 1) == [
        (None, "INFERENCE_BUDGET_EXHAUSTED")]
    try:
        infer_isolated(lambda texts, **kw: [], ["one"], "hin_Deva", deadline)
    except RuntimeError:
        pass
    else:
        raise AssertionError("count mismatch was accepted")
    units = [{"id": "checkout.pay", "source": "Pay {amount} INR"},
             {"id": "checkout.otp", "source": "Enter OTP"},
             {"id": "checkout.pdf", "source": "Download PDF"}]
    def mock(texts, *, tgt):
        table = {"Pay {amount} INR": "राशि दें", "Enter OTP": "कोड लिखें",
                 "Download PDF": "PDF डाउनलोड करें",
                 "Pay ZQX1QXZ ZQX2QXZ": "ZQX1QXZ ZQX2QXZ दें",
                 "Enter ZQX1QXZ": "ZQX2QXZ लिखें"}
        return [table[t] for t in texts]
    successes, failures, attempts, repairs = recover_batch(mock, units, "hi", "hin_Deva", deadline)
    assert successes == {"checkout.pdf": "PDF डाउनलोड करें", "checkout.pay": "{amount} INR दें"}
    assert failures == {"checkout.otp": "PROTECTED_TOKEN_MISMATCH"}
    assert (attempts, repairs) == (2, 1)
    print("INDIC_BATCH_RECOVERY_PASS: isolation, budget, cardinality and protected-token fixtures")
    assert validated({"source":"Choose your language"}, "ᱟᱹᱢᱟᱜ ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ ᱢᱮ", "sat") is None
    assert validated({"source":"Choose your language"}, "ᱟᱹᱢᱟᱜ বাংলা", "sat") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Choose your language"}, "ꯂꯣꯟ ꯈꯜꯂꯨ", "mni") is None
    assert validated({"source":"Panchang"}, "Panchang", "brx") is None
    assert validated({"source":"Your PDF costs 500 INR"}, "PDF 50 INR खार", "brx") == "PROTECTED_TOKEN_MISMATCH"
    assert validated({"source":"Zodiac sign"}, "ᱡᱳᱰᱤᱠଃ", "sat") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Choose language"}, "ꯂꯣꯟा", "mni") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Choose language"}, "गावनि रावखौ", "brx") is None
    assert validated({"source":"Choose your language"}, "अपनी भाशा चुनो", "doi") is None
    assert validated({"source":"Choose your language"}, "अपनी বাংলা चुनो", "doi") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Pay {amount} INR"}, "{amount} INR दित्ते जाओ", "doi") is None
    assert validated({"source":"Choose language"}, "भास वेंचात", "kok") is None
    require_target(["eng_Latn", "doi_Deva"], "doi_Deva")
    try:
        require_target(["eng_Latn", "hin_Deva"], "doi_Deva")
    except RuntimeError:
        pass
    else:
        raise AssertionError("The model must explicitly support Dogri")
    samples = {"hi":"अपनी भाषा चुनें","bn":"নিজের ভাষা বেছে নিন","te":"మీ భాషను ఎంచుకోండి","mr":"तुमची भाषा निवडा","ta":"உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்","ur":"اپنی زبان منتخب کریں","gu":"તમારી ભાષા પસંદ કરો","kn":"ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ","or":"ଆପଣଙ୍କ ଭାଷା ବାଛନ୍ତୁ","ml":"നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക","pa":"ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ","as":"আপোনাৰ ভাষা বাছনি কৰক","mai":"अपन भाषा चुनू","sa":"स्वभाषां चिनोतु","ne":"आफ्नो भाषा छान्नुहोस्","ks":"پنُن زَبان ژارِو","sd":"پنهنجي ٻولي چونڊيو","brx":"गावनि रावखौ","sat":"ᱟᱹᱢᱟᱜ ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ ᱢᱮ","mni":"ꯂꯣꯟ ꯈꯜꯂꯨ","doi":"अपनी भाशा चुनो","kok":"भास वेंचात"}
    assert len(TARGETS) == 22 and set(samples) == set(TARGETS)
    assert len({value[0] for value in TARGETS.values()}) == 22
    for code, sample in samples.items():
        unit = {"source": "Choose your language"}
        assert validated(unit, sample, code) is None, (code, validated(unit, sample, code))
        assert validated(unit, unit["source"], code) is not None
        assert validated(unit, sample + " English", code) == "MIXED_OR_WRONG_SCRIPT"
        technical = {"source": "Choose your language for AI API SKU D1 UTF-8"}
        assert validated(technical, sample + " AI API SKU D1 UTF-8", code) is None, code
        assert validated(technical, sample + " AI AI API SKU D1 UTF-8", code) == "MIXED_OR_WRONG_SCRIPT"
        assert validated(technical, sample + " AI API SKU D1 UTF-8 GPS", code) == "MIXED_OR_WRONG_SCRIPT"
        assert validated(technical, sample + " AI API SKU D9 UTF-8", code) == "PROTECTED_TOKEN_MISMATCH"
        assert validated(technical, sample + " AI API SKU D1 UTF-8 Name", code) == "MIXED_OR_WRONG_SCRIPT"
        assert validated({"source": "Choose your language for AI"}, "AI", code) is not None
        assert validated({"source": "Choose your language for AI"}, sample + " AIX", code) == "MIXED_OR_WRONG_SCRIPT"
        assert validated({"source": "Choose your language with Name"}, sample + " Name", code) == "MIXED_OR_WRONG_SCRIPT"
    print("INDIC_SCRIPT_VALIDATION_PASS: legacy checks plus 22-locale script fixtures (not model or native qualification)")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--out")
    p.add_argument("--corpus")
    p.add_argument("--seed-dir")
    p.add_argument("--model-dir", type=Path, help="Use a local copy of the same checksum-pinned model")
    p.add_argument("--direct-ct2", action="store_true", help="Use the local CTranslate2 adapter for an explicit Devanagari locale")
    p.add_argument("--locale", choices=sorted(TARGETS))
    p.add_argument("--max-units", type=int, default=300)
    p.add_argument("--seconds", type=int, default=900)
    a=p.parse_args()
    if a.self_test:
        self_test()
        return
    if not a.out or not 28 <= a.max_units <= 4000 or not 30 <= a.seconds <= 3600:
        p.error("bounded output and inference limits required")
    if a.direct_ct2 and (not a.model_dir or not a.locale or not TARGETS[a.locale][0].endswith("_Deva")):
        p.error("direct CTranslate2 inference needs a local model and one explicit Devanagari locale")
    core=base.read("lib/localization/core-language-packs.json")
    zodiac=base.read("lib/localization/zodiac-language-packs.json")
    units=base.load_units(core,zodiac,a.corpus)
    # Core labels first, then actual public strings. Never truncate long text.
    units.sort(key=base.priority)
    digest=base.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":")))
    out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    receipt={"schemaVersion":1,"model":MODEL,"revision":REV,"license":"MIT",
             "sourceSha256":digest,"providerCalls":0,"nativeReviewPassed":0,
             "releaseAuthorized":False,"results":[],"status":"STARTED"}
    receipt["adapter"]="DIRECT_CT2_ENGLISH_DEVANAGARI" if a.direct_ct2 else "BHASHANTAR"
    if a.corpus:
        receipt["corpusSha256"]=base.read(a.corpus)["corpusSha256"]
    base.write(out/"receipt.json",receipt)
    model=a.model_dir
    if model is None:
        from huggingface_hub import snapshot_download
        model=Path(snapshot_download(MODEL,revision=REV,allow_patterns=list(HASHES)+[
            "config.json","source_vocabulary.json","target_vocabulary.json","LICENSE","provenance.json"],token=False,max_workers=2))
    for name,expected in HASHES.items():
        if base.sha_file(model/name)!=expected:
            raise RuntimeError("Indic model checksum mismatch: "+name)
    requested=[a.locale] if a.locale else ["brx","sat","mni","doi"]
    targets=[(code,TARGETS[code][0]) for code in requested]
    vocabulary=base.read(model/"source_vocabulary.json")
    for _,tag in targets:
        require_target(vocabulary,tag)
    # Bind the adapter to the already checksum-verified local snapshot.
    os.environ["BHASHANTAR_MODEL"] = str(model.resolve())
    os.environ["HF_HUB_OFFLINE"] = "1"
    if a.direct_ct2:
        translate=direct_translator(model.resolve())
    else:
        from bhashantar import translate
    deadline=time.monotonic()+a.seconds
    for code,tag in targets:
        rejected=[];file=out/(code+".json")
        previous=base.read(file) if file.is_file() else {}
        seed_path=Path(a.seed_dir)/(code+".json") if a.seed_dir else None
        seed=base.read(seed_path) if seed_path and seed_path.is_file() else {}
        by_id={u["id"]:u for u in units}
        entries=base.reusable_entries(units,code,[
            seed.get("entries",{}) if seed.get("locale")==code and seed.get("releaseAuthorized") is False else {},
            previous.get("entries",{}) if previous.get("locale")==code and previous.get("releaseAuthorized") is False else {},
        ])
        entries={k:v for k,v in entries.items() if validated(by_id[k],v["text"],code) is None}
        reused=len(entries)
        protected_retries=protected_repairs=0
        conflicts=seed.get("conflicts",{}) if seed.get("locale")==code and seed.get("releaseAuthorized") is False else {}
        blocked={uid for uid,row in conflicts.items() if uid in by_id and isinstance(row,dict) and row.get("sourceSha256")==by_id[uid]["sourceSha256"]}
        blocked.update(base.selected_but_not_reusable(units, code, seed, entries, receipt.get("corpusSha256")))
        prior_rejections={row["id"] for row in previous.get("rejected",[]) if isinstance(row,dict) and "id" in row} if previous.get("sourceSha256")==digest else set()
        exact_text_reuse = reuse_exact_text(units, entries, code, blocked | prior_rejections)
        missing=base.unique_missing(units,entries,blocked,prior_rejections)[:a.max_units]
        def save():
            # unique_missing schedules one inference for duplicate source text;
            # materialize its remaining granted IDs before persisting the pack.
            held = blocked | prior_rejections | {row["id"] for row in rejected}
            exact_text_reuse.update(reuse_exact_text(units, entries, code, held))
            evidence={"schemaVersion":1,"locale":code,"sourceSha256":digest,"targetTag":tag,
                "model":MODEL,"revision":REV,"entries":entries,"rejected":rejected,
                "complete":len(entries)==len(units),"releaseAuthorized":False,"adapter":receipt["adapter"]}
            if a.corpus:
                evidence["corpusSha256"]=receipt["corpusSha256"]
            base.write(file,evidence)
        for start in range(0,len(missing),8):
            if time.monotonic()>=deadline:break
            batch=missing[start:start+8]
            pending=[]
            for u in batch:
                if u["source"] in base.CANONICAL:
                    entries[u["id"]]=base.literal_canonical_entry(u)
                elif len(u["source"])>1000:
                    rejected.append({"id":u["id"],"reason":"SOURCE_TOO_LONG"})
                else:pending.append(u)
            if pending:
                # A failing row must not discard its valid siblings.
                successes, failures, attempts, repairs = recover_batch(translate, pending, code, tag, deadline)
                protected_retries += attempts
                protected_repairs += repairs
                for u in pending:
                    uid=u["id"]
                    if uid in successes:
                        entries[uid]={"sourceSha256":u["sourceSha256"],"text":successes[uid],"reviewStatus":"MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}
                    else:
                        rejected.append({"id":uid,"sourceSha256":u["sourceSha256"],"reason":failures[uid]})
            save()
        # Retry only rejected zodiac units, with different contextual prompts.
        # These remain unqualified drafts; never guess missing signs or use a
        # translation of an ambiguous bare word as a released zodiac label.
        by_id={u["id"]:u for u in units}
        retry_ids=list(dict.fromkeys(r["id"] for r in rejected if r["id"].startswith("zodiac.")))
        retry_attempts=0
        for unit_id in retry_ids:
            u=by_id.get(unit_id)
            if not u or unit_id in entries:
                continue
            for prompt in ("Astrological zodiac sign: "+u["source"], u["source"]+" (zodiac constellation)"):
                if time.monotonic()>=deadline:
                    break
                retry_attempts+=1
                try:
                    values=translate([prompt],tgt=tag)
                except (ValueError,RuntimeError):
                    continue
                if len(values)!=1:
                    raise RuntimeError("Indic retry response count mismatch")
                v=values[0]
                if validated(u,v,code) is None:
                    entries[unit_id]={"sourceSha256":u["sourceSha256"],"text":v,"reviewStatus":"MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}
                    rejected=[r for r in rejected if r["id"]!=unit_id]
                    break
            save()
        # A distinct source ID must not be accepted with the same sign label.
        sign_ids=[k for k in entries if k.startswith("zodiac.")]
        sign_texts=[entries[k]["text"].casefold().strip() for k in sign_ids]
        for k,v in zip(sign_ids,sign_texts):
            if sign_texts.count(v)>1:
                del entries[k]
                rejected.append({"id":k,"reason":"DUPLICATE_ZODIAC_LABEL"})
        save()
        result={"locale":code,"targetTag":tag,"generated":len(entries),"reused":reused,"exactTextReused":len(exact_text_reuse),"rejected":len(rejected),"retryAttempts":retry_attempts,"protectedRetries":protected_retries,"protectedRepairs":protected_repairs,"requestedUnits":len(units),"unresolved":len(units)-len(entries),"status":"DRAFT_ONLY"}
        receipt["results"].append(result);base.write(out/"receipt.json",receipt)
        print(json.dumps(result,ensure_ascii=False),flush=True)
    receipt["status"]="BOUNDED_RUN_FINISHED"
    receipt["generated"]=sum(r["generated"] for r in receipt["results"])
    base.write(out/"receipt.json",receipt)
    if not receipt["generated"]:sys.exit("No validated Indic draft entries")

if __name__=="__main__":main()
