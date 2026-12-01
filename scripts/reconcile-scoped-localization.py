"""Reconcile public source units without activating runtime copy."""
import argparse
import importlib.util
import json
import tempfile
from pathlib import Path
SPEC=importlib.util.spec_from_file_location("offline",Path(__file__).with_name("localization-offline-mt.py"))
mt=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)
DEFERRED={"tcy","kfa","grt","trp"}

def merge(corpus,registry,seed_dir,folders,out):
    units=corpus["units"]
    if corpus.get("schemaVersion")!=1 or mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":")))!=corpus["corpusSha256"]:
        raise ValueError("Invalid corpus digest")
    byid={u["id"]:u for u in units}
    if len(byid)!=len(units) or any(mt.sha_text(u["source"])!=u["sourceSha256"] for u in units):
        raise ValueError("Invalid source units")
    codes=[r["code"] for r in registry if r["code"] not in DEFERRED]
    if codes!=corpus.get("targetLocales") or len(set(codes))!=len(codes):
        raise ValueError("Scope mismatch")
    pools={c:{} for c in codes}
    rejects=0
    for folder in folders:
        for file in sorted(Path(folder).rglob("*.json")):
            obj=mt.read(file)
            if not isinstance(obj,dict) or obj.get("locale") not in pools or obj.get("releaseAuthorized") is not False or not isinstance(obj.get("entries"),dict):
                continue
            code=obj["locale"]
            for uid,entry in obj["entries"].items():
                u=byid.get(uid)
                if u is None or not isinstance(entry,dict) or entry.get("sourceSha256")!=u["sourceSha256"] or mt.valid(u,entry.get("text"),code):
                    rejects+=1;continue
                pools[code].setdefault(uid,set()).add(entry["text"])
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
            if not u or not isinstance(entry,dict) or entry.get("sourceSha256")!=u["sourceSha256"] or not isinstance(entry.get("text"),str) or not entry["text"].strip() or mt.protected(entry["text"])!=mt.protected(u["source"]):
                rejects+=1;continue
            entries[uid]={"sourceSha256":u["sourceSha256"],"text":entry["text"],"reviewStatus":"SOURCE" if code=="en" else "DRAFT_NATIVE_REVIEW_REQUIRED"}
        seed_count=len(entries)
        conflicts={}
        for uid,choices in pools[code].items():
            if uid in entries:
                alternate=choices-{entries[uid]["text"]}
                if alternate: conflicts[uid]={"existingRetained":True,"candidates":sorted(alternate)}
            elif len(choices)==1:
                entries[uid]={"sourceSha256":byid[uid]["sourceSha256"],"text":next(iter(choices)),"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}
            else:
                conflicts[uid]={"existingRetained":False,"candidates":sorted(choices)}
        missing=[u["id"] for u in units if u["id"] not in entries]
        coverage.append({"locale":code,"sourceUnits":len(units),"authoredSeeds":seed_count,"recovered":len(entries)-seed_count,"draftEntries":len(entries),"missing":len(missing),"conflicts":len(conflicts),"nativeReviewPassed":0})
        mt.write(out/(code+".json"),{"schemaVersion":1,"locale":code,"corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,"entries":entries,"missingIds":missing,"conflicts":conflicts})
    result={"status":"DRAFT_ONLY","releaseAuthorized":False,"catalogCount":len(codes)+len(DEFERRED),"inScopeCount":len(codes),"deferredLocales":sorted(DEFERRED),"sourceUnits":len(units),"draftEntries":sum(r["draftEntries"] for r in coverage),"missing":sum(r["missing"] for r in coverage),"conflicts":sum(r["conflicts"] for r in coverage),"rejected":rejects,"nativeReviewPassed":0,"coverage":coverage}
    mt.write(out/"coverage.json",result)
    return result

def self_test():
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
    print("SCOPED_RECONCILIATION_PASS 5/5")

def main():
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true")
    p.add_argument("--corpus");p.add_argument("--registry");p.add_argument("--seed-dir");p.add_argument("--draft-dir",action="append",default=[]);p.add_argument("--out")
    a=p.parse_args()
    if a.self_test: self_test();return
    if not all([a.corpus,a.registry,a.seed_dir,a.out]):p.error("Corpus, registry, current seeds and output required")
    r=merge(mt.read(a.corpus),mt.read(a.registry),a.seed_dir,a.draft_dir,a.out)
    print(json.dumps({k:v for k,v in r.items() if k!="coverage"}))
if __name__=="__main__": main()
