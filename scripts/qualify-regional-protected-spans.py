"""Non-production held-out probe. Copies protected fields outside the model.
Usage: python scripts/qualify-regional-protected-spans.py MODEL_DIR OUTPUT_JSON
Requires only the checked local model and matching pinned Python runtime.
"""
import collections
import importlib.util
import json
import re
import sys
import unicodedata
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
FIXTURES = SCRIPTS.parent / "fixtures/qualification"
LOCALES = ("hin", "anp", "bfy", "bns", "bra", "bgc", "kfy", "mwr")
spec = importlib.util.spec_from_file_location("offline_draft_rules", SCRIPTS / "localization-offline-mt.py")
draft = importlib.util.module_from_spec(spec)
spec.loader.exec_module(draft)


def split_fields(source):
    """Return ordered source text/literal spans. Translate only nonempty linguistic spans."""
    parts = []
    cursor = 0
    for match in draft.PROTECTED.finditer(source):
        parts.append(("text", source[cursor:match.start()]))
        parts.append(("literal", match.group()))
        cursor = match.end()
    parts.append(("text", source[cursor:]))
    return parts


def language_key(text):
    return "".join(c for c in unicodedata.normalize("NFC", text).casefold()
                   if c.isalnum() or unicodedata.category(c).startswith("M"))


def lexical_span(text):
    return any(c.isalpha() for c in text)


def render_spans(parts, translations):
    result = []
    for kind, value in parts:
        if kind == "literal" or not lexical_span(value):
            result.append(value)
            continue
        translated = translations[value.strip()]["text"]
        if not translated or not translated.strip():
            raise ValueError("EMPTY_TRANSLATED_SPAN")
        if draft.PROTECTED.search(translated):
            raise ValueError("GENERATED_EXTRA_PROTECTED_FIELD")
        # Retain source boundary whitespace. A changed grammar still requires semantic review.
        result.extend([value[:len(value)-len(value.lstrip())], translated.strip(),
                       value[len(value.rstrip()):]])
    assembled = "".join(result)
    if [x.group() for x in draft.PROTECTED.finditer(assembled)] != [v for k,v in parts if k=="literal"]:
        raise ValueError("PROTECTED_FIELD_ORDER_OR_VALUE_CHANGED")
    return assembled


def gate(unit, text, locale, hindi, stopped_at_limit):
    if not text:
        return ["NO_CANDIDATE"]
    reasons = []
    original = draft.valid({**unit,"sourceSha256":draft.sha_text(unit["source"])}, text, locale)
    if original:
        reasons.append(original)
    words = draft.PROTECTED.sub(" ", text)
    letters = [c for c in words if c.isalpha()]
    if not letters or any(not unicodedata.name(c,"").startswith("DEVANAGARI ") for c in letters):
        reasons.append("UNCONFIRMED_DEVANAGARI")
    if language_key(words) == language_key(draft.PROTECTED.sub(" ", unit["source"])):
        reasons.append("SOURCE_ECHO")
    if locale != "hin" and (not hindi or language_key(text) == language_key(hindi)):
        reasons.append("HINDI_CONTROL_UNAVAILABLE_OR_EQUIVALENT")
    tokens = words.split()
    repeated = any(max(collections.Counter(tuple(tokens[i:i+n]) for i in range(len(tokens)-n+1)).values(),default=0)>=3 for n in (3,4,5))
    if repeated or re.search(r"(.)\1{5,}", words) or draft.repeated_cycles(words,6):
        reasons.append("REPETITION")
    if stopped_at_limit:
        reasons.append("DECODING_LIMIT")
    return reasons


def main(model_dir, target):
    import torch
    from transformers import MarianMTModel, MarianTokenizer
    from transformers import __version__ as transformers_version

    manifest=draft.read(FIXTURES / "opus-regional-manifest.json")
    for name, expected in manifest["files"].items():
        if draft.sha_file(model_dir / name) != expected["sha256"]:
            raise ValueError("Unexpected model bytes: "+name)
    fixture=FIXTURES / "regional-protected-spans.json"
    units=draft.read(fixture)
    assert len(units)==len({u["id"] for u in units}) and all(draft.protected(u["source"]) for u in units)
    parts={u["id"]:split_fields(u["source"]) for u in units}
    sentences=[u["source"] for u in units]
    fragments=[v.strip() for p in parts.values() for k,v in p if k=="text" and lexical_span(v)]
    inputs=list(dict.fromkeys(sentences+fragments))
    torch.set_num_threads(2)
    torch.set_num_interop_threads(1)
    tokenizer=MarianTokenizer.from_pretrained(model_dir,local_files_only=True)
    model=MarianMTModel.from_pretrained(model_dir,local_files_only=True,use_safetensors=True).eval()
    rows=[]
    seen={}
    for locale in LOCALES:
        tag=">>"+locale+"<<"
        target_id=tokenizer.convert_tokens_to_ids(tag)
        assert tag in tokenizer.supported_language_codes and target_id!=tokenizer.unk_token_id
        assert tokenizer.convert_ids_to_tokens(target_id)==tag
        translations={}
        for start in range(0,len(inputs),4):
            batch=inputs[start:start+4]
            encoded=tokenizer([tag+" "+s for s in batch],return_tensors="pt",padding=True)
            assert all(ids[0].item()==target_id for ids in encoded["input_ids"])
            with torch.inference_mode():
                generated=model.generate(**encoded,num_beams=2,do_sample=False,max_new_tokens=54,
                                         no_repeat_ngram_size=3,repetition_penalty=1.15)
            for src,ids,text in zip(batch,generated,tokenizer.batch_decode(generated,skip_special_tokens=True)):
                tokens=ids.tolist()[1:]
                limit=model.config.eos_token_id not in tokens or tokens.index(model.config.eos_token_id)+1>=54
                translations[src]={"text":text.strip(),"limit":limit}
        for unit in units:
            uid=unit["id"]; source=unit["source"]; pieces=parts[uid]
            direct=translations[source]
            assembled=None; construction_error=None
            try:
                assembled=render_spans(pieces,translations)
            except ValueError as e:
                construction_error=str(e)
            limit=any(translations[v.strip()]["limit"] for k,v in pieces if k=="text" and lexical_span(v))
            control=seen.get(("hin",uid),{})
            errors=gate(unit,assembled,locale,control.get("candidate"),limit)
            if construction_error:
                errors.append(construction_error)
            row={"id":uid,"group":unit["group"],"locale":locale,"source":source,"sourceSha256":draft.sha_text(source),
                 "targetTokenId":target_id,"wholeSentence":direct["text"],"candidate":assembled,
                 "wholeSentenceChecks":gate(unit,direct["text"],locale,control.get("wholeSentence"),direct["limit"]),
                 "candidateChecks":errors,"originalTokens":draft.protected(source),
                 "wholeSentencePreservesTokens":draft.protected_tokens_match(unit,direct["text"]),
                 "candidatePreservesTokens":bool(assembled and draft.protected_tokens_match(unit,assembled)),
                 "components":[{"kind":k,"source":v,**({"decoded":translations[v.strip()]["text"]} if k=="text" and lexical_span(v) else {})} for k,v in pieces],
                 "nativeApproval":None,"semanticApproval":None,"eligibleForCorpus":False,"publicationAuthorized":False}
            seen[(locale,uid)]=row
            rows.append(row)
        print(locale,"finished",flush=True)
    for row in rows:
        unit=next(u for u in units if u["id"]==row["id"])
        if unit.get("opposite"):
            opposite=seen[(row["locale"],unit["opposite"])]
            for field,errors in (("candidate","candidateChecks"),("wholeSentence","wholeSentenceChecks")):
                if row[field] and opposite[field] and language_key(row[field])==language_key(opposite[field]):
                    row[errors].append("OPPOSITE_POLARITY_OUTPUT_COLLISION")
        row["disposition"]=("REJECT" if row["candidateChecks"] else "SEMANTIC_AND_NATIVE_REVIEW_REQUIRED")
    regional=[r for r in rows if r["locale"]!="hin"]
    stats={}
    for label,sample in (("allRegional",regional),("newHeldout",[r for r in regional if r["group"]=="new-heldout"])):
        stats[label]={"comparisonPairs":len(sample),
                      "wholeSentenceTokensPreserved":sum(r["wholeSentencePreservesTokens"] for r in sample),
                      "assembledTokensPreserved":sum(r["candidatePreservesTokens"] for r in sample),
                      "withheldDuringAssembly":sum(r["candidate"] is None for r in sample),
                      "rejectedByStructuralOrControlChecks":sum(bool(r["candidateChecks"]) for r in sample),
                      "pendingMeaningAndNativeReview":sum(not r["candidateChecks"] for r in sample)}
    report={"schemaVersion":1,"model":manifest["model"],"modelRevision":manifest["revision"],"fixtureSHA256":draft.sha_file(fixture),
            "originalRulesSHA256":draft.sha_file(SCRIPTS/"localization-offline-mt.py"),
            "modelManifestSHA256":draft.sha_file(FIXTURES/"opus-regional-manifest.json"),"runtime":{"torch":torch.__version__,"transformers":transformers_version},
            "method":"Identical guarded deterministic decoding for both arms. Full sentences versus source-ordered immutable token spans and separately translated linguistic spans. Hindi control decoded independently.",
            "inferenceInputsPerLocale":len(inputs),"modelGenerationsIncludingHindiControl":len(inputs)*len(LOCALES),
            "locales":LOCALES,"stats":stats,"rows":rows,"sourceNativeLanguageApprovals":0,"releaseAuthorized":False,
            "behavior":"Original checks retained. Exact tokens only measure literal integrity. All candidates require qualified independent meaning and target-language review; structural/control failures are rejected. No fallback translation is substituted."}
    draft.write(target,report)

if __name__=="__main__":
    if len(sys.argv)!=3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]),Path(sys.argv[2]))
