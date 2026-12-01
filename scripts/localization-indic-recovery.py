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
    letters = [c for c in stripped if unicodedata.category(c).startswith("L")]
    if not letters or any(not low <= ord(c) <= high for c in letters):
        return "MIXED_OR_WRONG_SCRIPT"
    return None

def self_test():
    assert validated({"source":"Choose your language"}, "ᱟᱹᱢᱟᱜ ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ ᱢᱮ", "sat") is None
    assert validated({"source":"Choose your language"}, "ᱟᱹᱢᱟᱜ বাংলা", "sat") == "MIXED_OR_WRONG_SCRIPT"
    assert validated({"source":"Choose your language"}, "ꯂꯣꯟ ꯈꯜꯂꯨ", "mni") is None
    assert validated({"source":"Panchang"}, "Panchang", "brx") is None
    assert validated({"source":"Your PDF costs 500 INR"}, "PDF 50 INR खार", "brx") == "PROTECTED_TOKEN_MISMATCH"
    print("INDIC_SCRIPT_VALIDATION_PASS 5/5")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test", action="store_true")
    p.add_argument("--out")
    p.add_argument("--corpus")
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
    units.sort(key=lambda u:(not u["id"].startswith(("core.","zodiac.")), u["id"]))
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
        entries={};rejected=[];file=out/(code+".json")
        def save():
            base.write(file,{"schemaVersion":1,"locale":code,"sourceSha256":digest,
                "model":MODEL,"revision":REV,"entries":entries,"rejected":rejected,
                "complete":len(entries)==len(units),"releaseAuthorized":False})
        for start in range(0,min(len(units),a.max_units),8):
            if time.monotonic()>=deadline:break
            batch=units[start:min(start+8,a.max_units)]
            pending=[]
            for u in batch:
                if u["source"] in base.CANONICAL:
                    entries[u["id"]]={"sourceSha256":u["sourceSha256"],"text":u["source"],"reviewStatus":"MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}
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
        result={"locale":code,"generated":len(entries),"rejected":len(rejected),"requestedUnits":len(units),"status":"DRAFT_ONLY"}
        receipt["results"].append(result);base.write(out/"receipt.json",receipt)
        print(json.dumps(result,ensure_ascii=False),flush=True)
    receipt["status"]="BOUNDED_RUN_FINISHED"
    receipt["generated"]=sum(r["generated"] for r in receipt["results"])
    base.write(out/"receipt.json",receipt)
    if not receipt["generated"]:sys.exit("No validated Indic draft entries")

if __name__=="__main__":main()
