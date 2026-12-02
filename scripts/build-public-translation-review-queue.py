"""Produce a review queue from real public-source drafts, never runtime translations."""
import argparse
import hashlib
import importlib.util
import json
import re
import tempfile
import unicodedata
from pathlib import Path

SPEC=importlib.util.spec_from_file_location("offline",Path(__file__).with_name("localization-offline-mt.py"))
mt=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)

def sha(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()

def compact(value):
    return json.dumps(value,ensure_ascii=False,separators=(",",":"))

def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

TOKENS=re.compile(r"\{\{[^{}]+\}\}|\{[A-Za-z_][A-Za-z0-9_.-]*\}|%[sdif]|https?://[^\s]+|\b(?:NAKSHARIX|Naksharix|Razorpay|OTP|PDF|UPI|INR|GST|UTC)\b|\d+(?:[.,]\d+)?",re.ASCII)
NOISE=re.compile(r"(?:QDialogButtonBox|QCharSelect|QSql|KCharSelect|select-action|<\s*guibutton|&amp;|\bName$|\bkgm\b|\bChina\s*\.)",re.I)
def valid(source,text):
    return isinstance(text,str) and bool(text.strip()) and text!=source and "\ufffd" not in text and not any(unicodedata.category(c)=="Cc" and c not in "\t\n" for c in text) and len(text)<=max(80,len(source)*8) and not NOISE.search(text) and sorted(TOKENS.findall(source))==sorted(TOKENS.findall(text))

def build(corpus,registry,folders):
    if corpus.get("schemaVersion")!=1 or sha(compact(corpus["units"]))!=corpus["corpusSha256"]:
        raise ValueError("Invalid corpus checksum")
    units={}
    for u in corpus["units"]:
        if u["id"] in units or sha(u["source"])!=u["sourceSha256"]:
            raise ValueError("Invalid source unit")
        units[u["id"]]=u
    registry = registry.intersection(set(corpus.get("targetLocales", [])))
    eligible={key:u for key,u in units.items() if key.startswith("public.")}
    candidates={}
    contested=set()
    rejected=0
    stale=0
    files=0
    for folder in folders:
        for file in sorted(Path(folder).rglob("*.json")):
            if file.name=="receipt.json":
                continue
            try: data=load(file)
            except (ValueError,OSError): rejected+=1;continue
            if not isinstance(data,dict):
                rejected+=1;continue
            locale=data.get("locale")
            if locale not in registry or locale in ("en","hi","hinglish") or data.get("releaseAuthorized") is not False or not isinstance(data.get("entries"),dict):
                continue
            files+=1
            for key,row in data["entries"].items():
                if key not in eligible: continue
                u=eligible[key]
                if not isinstance(row,dict) or row.get("sourceSha256")!=u["sourceSha256"]:
                    stale+=1;continue
                value=row.get("text")
                if not valid(u["source"],value):
                    rejected+=1;continue
                candidates.setdefault(locale,{}).setdefault(key,set()).add(value)
            conflicts=data.get("conflicts",{})
            if not isinstance(conflicts,dict):
                rejected+=1;continue
            for key,conflict in conflicts.items():
                if key not in eligible: continue
                u=eligible[key]
                choices=mt.source_bound_alternatives(data,u,conflict,corpus["corpusSha256"])
                if choices is None:
                    stale+=1;continue
                for value in choices:
                    if not valid(u["source"],value) or mt.valid(u,value,locale):
                        rejected+=1;continue
                    candidates.setdefault(locale,{}).setdefault(key,set()).add(value)
                    contested.add((locale,key))
    packs={}
    conflict_packs={}
    for locale,items in sorted(candidates.items()):
        pack={}
        for key,choices in sorted(items.items()):
            unit=eligible[key]
            row={"source":unit["source"],"sourceSha256":unit["sourceSha256"]}
            if len(choices)!=1 or (locale,key) in contested:
                conflict_packs.setdefault(locale,{})[key]={**row,"candidates":sorted(choices),"reviewStatus":"CONFLICT_REVIEW_REQUIRED"}
                continue
            pack[key]={**row,"text":next(iter(choices)),"reviewStatus":"NATIVE_REVIEW_REQUIRED"}
        packs[locale]=pack
    return {"schemaVersion":1,"status":"REVIEW_QUEUE_ONLY","releaseAuthorized":False,"corpusSha256":corpus["corpusSha256"],"publicSourceCount":len(eligible),"filesRead":files,"rejected":rejected,"stale":stale,"conflicts":sum(len(p) for p in conflict_packs.values()),"candidateCount":sum(len(p) for p in packs.values()),"packs":packs,"conflictPacks":conflict_packs}

def self_test():
    units=[{"id":key,"source":source,"sourceSha256":sha(source)} for key,source in [("public.home","Home"),("public.help","Help"),("public.cancel","Cancel")]]
    corpus={"schemaVersion":1,"units":units,"corpusSha256":sha(compact(units)),"targetLocales":["fr"]}
    home,help_,cancel=units
    with tempfile.TemporaryDirectory() as directory:
        drafts={"schemaVersion":1,"locale":"fr","corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,
                "entries":{"public.home":{"sourceSha256":home["sourceSha256"],"text":"Accueil"}, "public.help":{"sourceSha256":help_["sourceSha256"],"text":"Aide"}},
                "conflicts":{"public.home":{"candidates":["Domicile","Home"]},"public.cancel":{"sourceSha256":"stale","candidates":["Annuler"]}}}
        mt.write(Path(directory)/"fr.json",drafts)
        result=build(corpus,{"fr"},[directory])
        assert result["candidateCount"]==1 and result["conflicts"]==1
        assert result["packs"]["fr"]["public.help"]["text"]=="Aide"
        assert result["conflictPacks"]["fr"]["public.home"]["candidates"]==["Accueil","Domicile"]
        assert result["stale"]==1 and result["rejected"]==1 and result["releaseAuthorized"] is False
        drafts["entries"].pop("public.home")
        drafts["corpusSha256"]="stale"
        drafts["conflicts"]["public.home"]["sourceSha256"]=home["sourceSha256"]
        drafts["conflicts"]["public.cancel"]["sourceSha256"]=cancel["sourceSha256"]
        mt.write(Path(directory)/"fr.json",drafts)
        result=build(corpus,{"fr"},[directory])
        assert result["conflictPacks"]["fr"]["public.home"]["candidates"]==["Domicile"]
        assert result["conflictPacks"]["fr"]["public.cancel"]["candidates"]==["Annuler"]
    print("PUBLIC_TRANSLATION_REVIEW_QUEUE_PASS (source-bound, stale and unresolved alternatives)")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--corpus")
    p.add_argument("--registry")
    p.add_argument("--draft-dir",action="append")
    p.add_argument("--out")
    a=p.parse_args()
    if a.self_test: self_test();return
    if not all([a.corpus,a.registry,a.draft_dir,a.out]):p.error("Corpus, registry, draft directory and output required")
    result=build(load(a.corpus),{r["code"] for r in load(a.registry)},a.draft_dir)
    out=Path(a.out);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in result.items() if k not in {"packs","conflictPacks"}}))

if __name__=="__main__":
    main()
