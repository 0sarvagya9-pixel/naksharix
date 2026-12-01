"""Produce a review queue from real public-source drafts, never runtime translations."""
import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path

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
    rejected=0
    stale=0
    files=0
    for folder in folders:
        for file in sorted(Path(folder).rglob("*.json")):
            if file.name=="receipt.json":
                continue
            try: data=load(file)
            except (ValueError,OSError): rejected+=1;continue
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
                current=candidates.setdefault(locale,{}).setdefault(key,{"source":u["source"],"sourceSha256":u["sourceSha256"],"texts":set(),"reviewStatus":"NATIVE_REVIEW_REQUIRED"})
                current["texts"].add(value)
    packs={}
    conflicts=0
    for locale,items in sorted(candidates.items()):
        pack={}
        for key,row in sorted(items.items()):
            if len(row["texts"])!=1:
                conflicts+=1;continue
            pack[key]={"source":row["source"],"sourceSha256":row["sourceSha256"],"text":next(iter(row["texts"])),"reviewStatus":row["reviewStatus"]}
        packs[locale]=pack
    return {"schemaVersion":1,"status":"REVIEW_QUEUE_ONLY","releaseAuthorized":False,"corpusSha256":corpus["corpusSha256"],"publicSourceCount":len(eligible),"filesRead":files,"rejected":rejected,"stale":stale,"conflicts":conflicts,"candidateCount":sum(len(p) for p in packs.values()),"packs":packs}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--corpus",required=True)
    p.add_argument("--registry",required=True)
    p.add_argument("--draft-dir",action="append",required=True)
    p.add_argument("--out",required=True)
    a=p.parse_args()
    result=build(load(a.corpus),{r["code"] for r in load(a.registry)},a.draft_dir)
    out=Path(a.out);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in result.items() if k!="packs"}))

if __name__=="__main__":
    main()
