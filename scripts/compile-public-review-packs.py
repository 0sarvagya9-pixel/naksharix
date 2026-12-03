"""Compile independently supplied, source-bound review receipts into preview-only copy.

No automated native approval, live release, provider requests or customer data.
The compiler validates evidence structure and provenance, not a reviewer's identity.
"""
import argparse
import hashlib
import importlib.util
import json
import tempfile
from pathlib import Path

SPEC=importlib.util.spec_from_file_location("offline",Path(__file__).with_name("localization-offline-mt.py"))
mt=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)
DEFERRED={"tcy","kfa","grt","trp"}
LEGACY={"en","hi","hinglish"}
OTHER_REVIEW_PURPOSES={
    "NATIVE_DICTIONARY_COPY_REVIEW",
    "NATIVE_CHECKOUT_COPY_REVIEW",
    "NATIVE_OTHER_CONTENT_REVIEW_NOTES",
}

def digest_file(file):
    return hashlib.sha256(Path(file).read_bytes()).hexdigest()

def compile_packs(corpus,registry,source_file,receipt_dir):
    units=corpus.get("units")
    if corpus.get("schemaVersion")!=1 or not isinstance(units,list):
        raise ValueError("Invalid corpus schema")
    if mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":")))!=corpus.get("corpusSha256"):
        raise ValueError("Invalid corpus digest")
    source_hash=digest_file(source_file)
    if corpus.get("sourceHashes",{}).get("lib/localization/public-copy.json")!=source_hash:
        raise ValueError("Public source changed; rebuild the corpus before review")
    scope={r["code"] for r in registry}-DEFERRED
    if scope!=set(corpus.get("targetLocales",[])):
        raise ValueError("Review scope mismatch")
    known_sources={source for pack in mt.read(source_file)["packs"].values() for source in pack}
    public={}
    seen=set()
    for u in units:
        uid=u.get("id")
        if not isinstance(uid,str) or uid in seen or mt.sha_text(u["source"])!=u.get("sourceSha256"):
            raise ValueError("Invalid source unit")
        seen.add(uid)
        if uid.startswith("public."):
            if uid!="public."+mt.sha_text(u["source"])[:32] or u["source"] not in known_sources:
                raise ValueError("Unrecognized public source "+uid)
            public[uid]=u
    packs={}
    provenance=[]
    root=Path(receipt_dir).resolve()
    for file in sorted(root.glob("*.json")):
        if file.is_symlink() or not file.is_file() or file.resolve().parent!=root:
            raise ValueError("Invalid receipt path")
        r=mt.read(file)
        if not isinstance(r,dict):
            raise ValueError("Invalid review receipt")
        purpose=r.get("purpose")
        if isinstance(purpose,str) and purpose in OTHER_REVIEW_PURPOSES:
            continue
        code=r.get("locale")
        if code not in scope or code in LEGACY or r.get("schemaVersion")!=1 or purpose!="NATIVE_PUBLIC_COPY_REVIEW":
            raise ValueError("Invalid or out-of-scope review receipt")
        if r.get("corpusSha256")!=corpus["corpusSha256"]:
            raise ValueError("Stale review receipt")
        if r.get("independentReview") is not True or not isinstance(r.get("reviewer"),str) or not r["reviewer"].strip() or not isinstance(r.get("reviewBasis"),str) or not r["reviewBasis"].strip():
            raise ValueError("Independent review evidence missing")
        if not isinstance(r.get("entries"),list) or not r["entries"]:
            raise ValueError("No reviewed entries")
        pack=packs.setdefault(code,{})
        accepted=0
        for e in r["entries"]:
            uid=e.get("id")
            u=public.get(uid)
            text=e.get("text")
            if u is None or e.get("decision")!="APPROVED" or e.get("sourceSha256")!=u["sourceSha256"] or not isinstance(text,str) or e.get("textSha256")!=mt.sha_text(text):
                raise ValueError("Unapproved, stale, or invalid review entry")
            reason=mt.valid(u,text,code)
            if reason:
                raise ValueError("Review entry failed "+reason+" "+uid)
            if u["source"] in pack:
                raise ValueError("Duplicate approved public source: "+uid)
            pack[u["source"]]=text
            accepted+=1
        provenance.append({"locale":code,"receiptSha256":digest_file(file),"entries":accepted})
    return {"schemaVersion":1,"status":"REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY" if provenance else "NO_REVIEW_RECEIPTS","releaseAuthorized":False,"sourceFileSha256":source_hash if provenance else None,"corpusSha256":corpus["corpusSha256"] if provenance else None,"packs":packs,"receipts":provenance}

def self_test():
    import copy
    with tempfile.TemporaryDirectory() as temp:
        d=Path(temp);source=d/"public-copy.json";receipts=d/"receipts";receipts.mkdir()
        mt.write(source,{"packs":{"hi":{"Home":"घर","Price 500 INR":"मूल्य 500 INR"}}})
        unit={"id":"public."+mt.sha_text("Home")[:32],"source":"Home","sourceSha256":mt.sha_text("Home")}
        price={"id":"public."+mt.sha_text("Price 500 INR")[:32],"source":"Price 500 INR","sourceSha256":mt.sha_text("Price 500 INR")}
        units=[unit,price]
        corpus={"schemaVersion":1,"units":units,"corpusSha256":mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":"))),"targetLocales":["fr","hi"],"sourceHashes":{"lib/localization/public-copy.json":digest_file(source)}}
        reg=[{"code":"fr"},{"code":"hi"},{"code":"tcy"}]
        assert compile_packs(corpus,reg,source,receipts)["packs"]=={}
        good={"schemaVersion":1,"purpose":"NATIVE_PUBLIC_COPY_REVIEW","locale":"fr","corpusSha256":corpus["corpusSha256"],"independentReview":True,"reviewer":"Synthetic fixture only","reviewBasis":"Synthetic fixture only","entries":[{"id":unit["id"],"decision":"APPROVED","sourceSha256":unit["sourceSha256"],"text":"Accueil","textSha256":mt.sha_text("Accueil")}]}
        file=receipts/"synthetic.json";mt.write(file,good)
        compiled=compile_packs(corpus,reg,source,receipts)
        assert compiled["packs"]=={"fr":{"Home":"Accueil"}}
        assert compiled["releaseAuthorized"] is False and compiled["status"]=="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY"
        assert compiled["receipts"][0]["receiptSha256"]==digest_file(file)
        for purpose in OTHER_REVIEW_PURPOSES:
            mt.write(receipts/(purpose+".json"),{**good,"purpose":purpose})
        assert compile_packs(corpus,reg,source,receipts)==compiled
        cases=[]
        for key,value in [("locale","tcy"),("locale","hi"),("independentReview",False),("reviewer",""),("corpusSha256","stale"),("purpose","UNKNOWN_RECEIPT_TYPE")]:
            bad=copy.deepcopy(good);bad[key]=value;cases.append(bad)
        for key,value in [("decision","DRAFT"),("sourceSha256","stale"),("textSha256","stale"),("id","dictionary.home")]:
            bad=copy.deepcopy(good);bad["entries"][0][key]=value;cases.append(bad)
        bad=copy.deepcopy(good);bad["entries"]=[{"id":price["id"],"decision":"APPROVED","sourceSha256":price["sourceSha256"],"text":"Prix 50 INR","textSha256":mt.sha_text("Prix 50 INR")}];cases.append(bad)
        bad=copy.deepcopy(good);bad["entries"]+=bad["entries"];cases.append(bad)
        for case in cases:
            mt.write(file,case)
            try:compile_packs(corpus,reg,source,receipts)
            except ValueError:pass
            else:raise AssertionError("Accepted invalid review receipt")
        mt.write(file,good)
        mt.write(source,{"packs":{"hi":{"Home":"गृह"}}})
        try:compile_packs(corpus,reg,source,receipts)
        except ValueError:pass
        else:raise AssertionError("Accepted stale source")
    print("PUBLIC_REVIEW_COMPILER_PASS 18/18 (synthetic receipts; no independent review claimed)")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--corpus");p.add_argument("--registry");p.add_argument("--receipts");p.add_argument("--out")
    p.add_argument("--public-source",default="lib/localization/public-copy.json")
    a=p.parse_args()
    if a.self_test:self_test();return
    if not all([a.corpus,a.registry,a.receipts,a.out]):p.error("Corpus, registry, receipt directory and output required")
    if not Path(a.receipts).is_dir():p.error("Receipt directory not found")
    result=compile_packs(mt.read(a.corpus),mt.read(a.registry),a.public_source,a.receipts)
    mt.write(a.out,result)
    print(json.dumps({"status":result["status"],"locales":len(result["packs"]),"entries":sum(len(p) for p in result["packs"].values()),"releaseAuthorized":False}))

if __name__=="__main__":main()
