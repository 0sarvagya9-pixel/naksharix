"""Isolated feasibility test, NOT native qualification or a production adapter.
The vendor's license and exact revision are checked before loading model data.
No remote code, credentials, customer text, paid inference or release changes.
"""
import argparse
import hashlib
import importlib.util
import json
import re
import time
import unicodedata
from pathlib import Path

MODEL = "shunyalabs/vak-translate-1.3b-ct2"
REVISION = "ca40bc46f5ecd1f8b71566f0474bd8c745c892de"
LICENSE = "cc-by-sa-4.0"
MODEL_CARD = "https://huggingface.co/" + MODEL + "/blob/" + REVISION + "/README.md"
# ISO target tags are hypotheses until both actual vocabularies agree.
# The vendor example explicitly documents brj_Deva for Brajbhasha.
TARGETS = {
    "bfy": ("bfy_Deva",), "bns": ("bns_Deva",),
    "kfy": ("kfy_Deva",), "bgc": ("bgc_Deva",),
    "bra": ("brj_Deva", "bra_Deva"), "mwr": ("mwr_Deva",),
}
BLOCKED = {"anp": "No commercial-use qualified English-to-Angika model established. Do not reuse Old English (ang), Hindi, or noncommercial AngikaMT weights/data."}
TOKEN_FILES = ["config.json", "shared_vocabulary.json", "tokenizer.json",
               "tokenizer_config.json", "sentencepiece.bpe.model"]
SOURCE_TAG = "eng_Latn"
FIXTURES = [
    ("payment.pending", "Payment pending"),
    ("payment.negation", "Your payment is not confirmed."),
    ("payment.amount", "Total payable {amount} INR"),
    ("payment.duplicate", "Do not pay again."),
    ("auth.otp", "Do not share your OTP."),
    ("report.download", "Download PDF"),
    ("birth.time", "Your birth time is unknown."),
    ("request.cancel", "Cancel the request"),
    ("report.account", "Open the report in your account."),
    ("astrology.boundary", "A birth chart is not a guaranteed prediction."),
]
SPEC=importlib.util.spec_from_file_location("offline",Path(__file__).with_name("localization-offline-mt.py"))
mt=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)

def digest(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda:f.read(8*1024*1024),b""):
            h.update(block)
    return h.hexdigest()

def exact_membership(tag, vocabulary):
    return tag in vocabulary

def lexical_vocabulary(raw):
    if isinstance(raw,list) and all(isinstance(x,str) for x in raw):
        return set(raw)
    if isinstance(raw,dict) and all(isinstance(x,str) and type(i) is int for x,i in raw.items()):
        return set(raw)
    raise ValueError("Unrecognized CT2 vocabulary format")

def verify_files(info, root, names):
    siblings={f.rfilename:f for f in info.siblings}
    result={}
    for name in names:
        file=root/name
        meta=siblings.get(name)
        if not meta or not file.is_file():
            raise ValueError("Pinned model file missing: "+name)
        actual=digest(file)
        lfs=getattr(meta,"lfs",None)
        if lfs:
            if actual!=lfs.sha256 or file.stat().st_size!=lfs.size:
                raise ValueError("LFS bytes differ from pinned revision: "+name)
        else:
            # Small files are addressed by Git blob SHA-1 in the immutable tree.
            raw=file.read_bytes()
            blob=hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\x00"+raw).hexdigest()
            if blob!=meta.blob_id:
                raise ValueError("Git blob differs from pinned revision: "+name)
        result[name]={"sha256":actual,"bytes":file.stat().st_size}
    return result

def validate_fixture(code,uid,source,value):
    unit={"id":"qualification."+uid,"source":source,"sourceSha256":mt.sha_text(source)}
    reason=mt.valid(unit,value,code)
    if reason:
        return reason
    letters=[x for x in mt.PROTECTED.sub("",value) if unicodedata.category(x).startswith("L")]
    if not letters or not all(unicodedata.name(x,"").startswith("DEVANAGARI ") for x in letters):
        return "WRONG_SCRIPT"
    return None

def self_test():
    assert lexical_vocabulary(["eng_Latn","brj_Deva"])=={"eng_Latn","brj_Deva"}
    assert lexical_vocabulary({"eng_Latn":1})=={"eng_Latn"}
    assert not exact_membership("anp_Deva",{"ang_Latn","hin_Deva"})
    assert validate_fixture("bra","payment.amount","Total payable {amount} INR","कुल देय {amount} INR") is None
    assert validate_fixture("bra","payment.amount","Total payable {amount} INR","कुल देय 500 INR")=="PROTECTED_TOKEN_MISMATCH"
    assert validate_fixture("bra","auth.otp","Do not share your OTP.","Share your OTP.") is not None
    print("REGIONAL_MODEL_PREFLIGHT_CONTRACT_PASS synthetic fixtures only")

def run(out):
    from huggingface_hub import HfApi,snapshot_download
    import ctranslate2
    from transformers import NllbTokenizer
    out.mkdir(parents=True,exist_ok=True)
    receipt={"schemaVersion":1,"status":"PREFLIGHT_STARTED","model":MODEL,"revision":REVISION,
             "license":LICENSE,"modelCard":MODEL_CARD,"nativeReviewPassed":0,
             "releaseAuthorized":False,"productionUseAuthorized":False,"results":{}}
    def save():
        mt.write(out/"receipt.json",receipt)
    save()
    try:
        info=HfApi().model_info(MODEL,revision=REVISION,files_metadata=True,token=False)
        if info.sha!=REVISION or getattr(info.card_data,"license",None)!=LICENSE:
            raise ValueError("Model identity or license mismatch")
        root=Path(snapshot_download(MODEL,revision=REVISION,allow_patterns=TOKEN_FILES,token=False,max_workers=2))
        receipt["files"]=verify_files(info,root,TOKEN_FILES)
        vocabulary=lexical_vocabulary(json.loads((root/"shared_vocabulary.json").read_text("utf-8")))
        tokenizer=NllbTokenizer.from_pretrained(str(root),src_lang=SOURCE_TAG,local_files_only=True)
        tokenizer_vocabulary=tokenizer.get_vocab()
        if SOURCE_TAG not in vocabulary or SOURCE_TAG not in tokenizer_vocabulary:
            raise ValueError("Exact English source tag missing")
        supported={}
        for code,alternatives in TARGETS.items():
            tag=next((x for x in alternatives if x in vocabulary and x in tokenizer_vocabulary
                      and tokenizer.convert_ids_to_tokens(tokenizer.convert_tokens_to_ids(x))==x),None)
            receipt["results"][code]={"status":"TARGET_TOKEN_PRESENT_NOT_QUALIFIED" if tag else "EXACT_TARGET_TOKEN_UNAVAILABLE",
                                       "attemptedTags":list(alternatives),"targetTag":tag,"fixtures":[]}
            if tag:supported[code]=tag
        receipt["results"].update({code:{"status":"MODEL_NOT_QUALIFIED","reason":reason,"fixtures":[]}
                                   for code,reason in BLOCKED.items()})
        save()
        if supported:
            root=Path(snapshot_download(MODEL,revision=REVISION,allow_patterns=TOKEN_FILES+["model.bin"],token=False,max_workers=2))
            receipt["files"].update(verify_files(info,root,["model.bin"]))
            translator=ctranslate2.Translator(str(root),device="cpu",compute_type="int8",inter_threads=1,intra_threads=2)
            deadline=time.monotonic()+480
            for code,tag in supported.items():
                row=receipt["results"][code]
                row["status"]="STRUCTURAL_FIXTURES_ONLY"
                for uid,source in FIXTURES:
                    if time.monotonic()>=deadline:
                        row["status"]="BOUNDED_INFERENCE_INCOMPLETE"
                        break
                    try:
                        tokens=tokenizer.convert_ids_to_tokens(tokenizer(source)["input_ids"])
                        if len(tokens)>512 or not all(t in vocabulary for t in tokens):
                            raise ValueError("Input token outside exact model vocabulary")
                        started=time.monotonic()
                        results=translator.translate_batch([tokens],target_prefix=[[tag]],beam_size=2,max_decoding_length=128)
                        if len(results)!=1 or not results[0].hypotheses:
                            raise ValueError("Unexpected inference result cardinality")
                        output=list(results[0].hypotheses[0])
                        if output and output[0]==tag:output.pop(0)
                        value=tokenizer.decode(tokenizer.convert_tokens_to_ids(output),skip_special_tokens=True).strip()
                        reason=validate_fixture(code,uid,source,value)
                        row["fixtures"].append({"id":uid,"source":source,"sourceSha256":mt.sha_text(source),
                                                "candidate":value,"structuralStatus":"PASS" if not reason else reason,
                                                "elapsedMs":round((time.monotonic()-started)*1000),
                                                "nativeDecision":"NOT_REVIEWED"})
                    except (RuntimeError,ValueError) as e:
                        row["fixtures"].append({"id":uid,"sourceSha256":mt.sha_text(source),"structuralStatus":"INFERENCE_ERROR",
                                                "errorType":type(e).__name__,"nativeDecision":"NOT_REVIEWED"})
                    save()
                row["structuralPasses"]=sum(x["structuralStatus"]=="PASS" for x in row["fixtures"])
                if len(row["fixtures"])==len(FIXTURES):
                    row["status"]="STRUCTURAL_SAMPLE_COMPLETE_NATIVE_AND_LICENSE_REVIEW_REQUIRED"
                save()
        receipt["status"]="PREFLIGHT_COMPLETE_NOT_RELEASE_QUALIFIED"
        receipt["exactTargetTokens"]=sorted(supported)
        save()
        print(json.dumps({code:{"status":row["status"],"targetTag":row.get("targetTag"),"structuralPasses":row.get("structuralPasses",0),
                                "attemptedFixtures":len(row["fixtures"])} for code,row in receipt["results"].items()},ensure_ascii=False))
    except Exception as e:
        receipt["status"]="PREFLIGHT_BLOCKED"
        receipt["errorType"]=type(e).__name__
        receipt["detail"]=str(e)[:500]
        save()
        raise

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--out",type=Path)
    a=p.parse_args()
    if a.self_test:self_test()
    elif a.out:run(a.out)
    else:p.error("--out required")
