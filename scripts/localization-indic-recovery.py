"""Isolated public-source draft inference for all three missing scheduled languages.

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
TARGETS = {"brx": ("brx_Deva", 0x0900, 0x097F),
           "sat": ("sat_Olck", 0x1C50, 0x1C7F),
           "mni": ("mni_Mtei", 0xABC0, 0xABFF)}
SPEC = importlib.util.spec_from_file_location("offline_mt", Path(__file__).with_name("localization-offline-mt.py"))
base = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(base)

def validated(unit, result, code):
    error = base.valid(unit, result, code)
    if error:
        return error
    if unit["source"] in base.CANONICAL:
        return None
    _, low, high = TARGETS[code]
    # All letters must be in the required script, except exact protected
    # Latin identifiers. Mixed Oriya/Bengali/Arabic Santali fails closed.
    stripped = base.PROTECTED.sub("", result)
    for term in ("Kundli", "Panchang", "Puja", "Naksharix", "NAKSHARIX"):
        stripped = stripped.replace(term, "")
    # Combining marks are also script-specific (e.g. Odia visarga in
    # otherwise valid Ol Chiki output). Checking letters alone misses them.
    script_chars = [c for c in stripped if unicodedata.category(c)[0] in "LMN"]
    letters = [c for c in script_chars if unicodedata.category(c).startswith("L")]
    if not letters or any(not low <= ord(c) <= high for c in script_chars):
        return "MIXED_OR_WRONG_SCRIPT"
    return None

def self_test():
    assert validated({"source":"Choose your language"}, "ᱟᱹᱢᱟᱜ ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ ᱢᱮ", "sat") is None
    assert validated({"source":"Choose your language"}, "ᱟᱹᱢᱟᱜ বাংলা", "sat") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Choose your language"}, "ꯂꯣꯟ ꯈꯜꯂꯨ", "mni") is None
    assert validated({"source":"Panchang"}, "Panchang", "brx") is None
    assert validated({"source":"Your PDF costs 500 INR"}, "PDF 50 INR खार", "brx") == "PROTECTED_TOKEN_MISMATCH"
    assert validated({"source":"Zodiac sign"}, "ᱡᱳᱰᱤᱠଃ", "sat") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Choose language"}, "ꯂꯣꯟा", "mni") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Choose language"}, "गावनि रावखौ", "brx") is None
    print("INDIC_SCRIPT_VALIDATION_PASS 8/8")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--out")
    p.add_argument("--corpus")
    p.add_argument("--seed-dir")
    p.add_argument("--locale", choices=sorted(TARGETS))
    p.add_argument("--max-units", type=int, default=300)
    p.add_argument("--seconds", type=int, default=900)
    a=p.parse_args()
    if a.self_test:
        self_test()
        return
    if not a.out or not 28 <= a.max_units <= 3000 or not 30 <= a.seconds <= 1800:
        p.error("bounded output and inference limits required")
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
    base.write(out/"receipt.json",receipt)
    from huggingface_hub import snapshot_download
    model=Path(snapshot_download(MODEL,revision=REV,allow_patterns=list(HASHES)+[
        "config.json","source_vocabulary.json","target_vocabulary.json","LICENSE","provenance.json"],token=False,max_workers=2))
    for name,expected in HASHES.items():
        if base.sha_file(model/name)!=expected:
            raise RuntimeError("Indic model checksum mismatch: "+name)
    # Bind the adapter to the already checksum-verified local snapshot.
    os.environ["BHASHANTAR_MODEL"] = str(model.resolve())
    os.environ["HF_HUB_OFFLINE"] = "1"
    from bhashantar import translate
    deadline=time.monotonic()+a.seconds
    for code,(tag,_,_) in TARGETS.items():
        if a.locale and code != a.locale: continue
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
        conflicts=seed.get("conflicts",{}) if seed.get("locale")==code and seed.get("releaseAuthorized") is False else {}
        blocked={uid for uid,row in conflicts.items() if uid in by_id and isinstance(row,dict) and row.get("sourceSha256")==by_id[uid]["sourceSha256"]}
        missing=base.unique_missing(units,entries,blocked)[:a.max_units]
        def save():
            base.write(file,{"schemaVersion":1,"locale":code,"sourceSha256":digest,
                "model":MODEL,"revision":REV,"entries":entries,"rejected":rejected,
                "complete":len(entries)==len(units),"releaseAuthorized":False})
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
                # Contextual zodiac phrases remain review drafts, not UI labels.
                texts=[("Zodiac sign: " if u["id"].startswith("zodiac.") else "")+u["source"] for u in pending]
                try: results=translate(texts,tgt=tag)
                except (ValueError,RuntimeError) as e:
                    rejected.extend({"id":u["id"],"reason":"INFERENCE_REJECTED_"+type(e).__name__} for u in pending)
                    save();continue
                if len(results)!=len(pending):raise RuntimeError("Indic translation count mismatch")
                for u,v in zip(pending,results):
                    error=validated(u,v,code)
                    if error:rejected.append({"id":u["id"],"reason":error})
                    else:entries[u["id"]]={"sourceSha256":u["sourceSha256"],"text":v,"reviewStatus":"MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}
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
        result={"locale":code,"generated":len(entries),"reused":reused,"rejected":len(rejected),"retryAttempts":retry_attempts,"requestedUnits":len(units),"unresolved":len(units)-len(entries),"status":"DRAFT_ONLY"}
        receipt["results"].append(result);base.write(out/"receipt.json",receipt)
        print(json.dumps(result,ensure_ascii=False),flush=True)
    receipt["status"]="BOUNDED_RUN_FINISHED"
    receipt["generated"]=sum(r["generated"] for r in receipt["results"])
    base.write(out/"receipt.json",receipt)
    if not receipt["generated"]:sys.exit("No validated Indic draft entries")

if __name__=="__main__":main()
