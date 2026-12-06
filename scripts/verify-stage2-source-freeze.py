#!/usr/bin/env python3
"""S2-17: exact frozen authored-source contract and fail-closed source delta.
No network, provider calls, native approval, production changes or draft overwrite.
Only the explicitly captured public authored corpus is frozen. This is not
a claim that every runtime string is translated or independently qualified.
"""
import argparse
import hashlib
import json
from pathlib import Path
from collections import Counter
import copy
import re

def raw(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")

def sha(data):
    return hashlib.sha256(data).hexdigest()

def need(condition, message):
    if not condition:
        raise ValueError(message)

def read(path):
    return json.loads(Path(path).read_bytes())

def write(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(raw(value) + b"\n")

def file_ref(unit):
    return re.split(r"[#:]", unit["sourceRef"], maxsplit=1)[0]

def validate_corpus(corpus):
    need(corpus.get("schemaVersion") == 1, "CORPUS_SCHEMA")
    units = corpus["units"]
    pins = corpus["sourceHashes"]
    need(sha(raw(units)) == corpus["corpusSha256"], "CORPUS_DIGEST")
    need(sha(raw(corpus["seedTranslations"])) == corpus["seedSha256"], "SEED_DIGEST")
    need(sha(raw(corpus["extractionEvidence"])) == corpus["extractionEvidenceSha256"], "EXTRACTION_DIGEST")
    need(isinstance(pins, dict) and pins, "MISSING_FILE_PINS")
    for p,h in pins.items():
        path=Path(p)
        need(not path.is_absolute() and ".." not in path.parts and str(path)==p, "UNSAFE_SOURCE_PATH")
        need(re.fullmatch(r"[0-9a-f]{64}", h) is not None, "FILE_DIGEST")
    indexed={}
    for u in units:
        need(set(u)=={"id","source","sourceSha256","sourceRef"}, "UNIT_SCHEMA")
        need(isinstance(u["id"],str) and bool(u["id"]) and u["id"] not in indexed, "DUPLICATE_UNIT")
        need(isinstance(u["source"],str) and bool(u["source"].strip()), "EMPTY_SOURCE")
        need(sha(u["source"].encode("utf-8"))==u["sourceSha256"], "UNIT_SOURCE_DIGEST")
        need(file_ref(u) in pins, "UNPINNED_SOURCE_REF")
        indexed[u["id"]]=u
    locales=corpus["targetLocales"]
    deferred=corpus["deferredLocales"]
    need(len(locales)==len(set(locales)) and len(deferred)==len(set(deferred)), "DUPLICATE_LOCALE")
    need(not set(locales)&set(deferred), "DEFERRED_LOCALE_ADMITTED")
    need("en" in locales, "MISSING_ENGLISH")
    for code,rows in corpus["seedTranslations"].items():
        need(code in locales, "SEED_LOCALE_OUTSIDE_SCOPE")
        for uid,row in rows.items():
            need(uid in indexed and indexed[uid]["sourceSha256"]==row["sourceSha256"], "STALE_SEED")
            need(isinstance(row["text"],str) and bool(row["text"].strip()), "EMPTY_SEED")
    for key,row in corpus["royalEditorial"]["bindings"].items():
        need(row["id"] in indexed and indexed[row["id"]]["sourceSha256"]==row["sourceSha256"],"STALE_ROYAL_BINDING")
    return indexed

def contract(corpus, source_commit, source_tree, evidence):
    indexed=validate_corpus(corpus)
    file_counts=Counter(file_ref(u) for u in indexed.values())
    modules=Counter(k.split(".")[0] for k in indexed)
    return {
        "schemaVersion":1,
        "scope":"Frozen authored public corpus; complete-site extraction and native release remain separate gates.",
        "sourceCommit":source_commit, "sourceTree":source_tree,
        "evidence":evidence,
        "corpusSha256":corpus["corpusSha256"],
        "seedSha256":corpus["seedSha256"],
        "extractionEvidenceSha256":corpus["extractionEvidenceSha256"],
        "royalBindingSha256":sha(raw(corpus["royalEditorial"])),
        "royalFingerprint":corpus["royalEditorial"]["fingerprint"],
        "sourceUnitCount":len(indexed),
        "sourceFileCount":len(corpus["sourceHashes"]),
        "seedCount":sum(len(x) for x in corpus["seedTranslations"].values()),
        "royalBindings":len(corpus["royalEditorial"]["bindings"]),
        "targetLocales":corpus["targetLocales"],
        "deferredLocales":corpus["deferredLocales"],
        "sourceFiles":[{"path":p,"sha256":h,"units":file_counts[p]} for p,h in sorted(corpus["sourceHashes"].items())],
        "unitNamespaces":dict(sorted(modules.items())),
        "contextHolds":corpus["extractionEvidence"]["unresolvedJsx"],
        "unusedFieldEvidence":corpus["extractionEvidence"]["unusedCustomerFields"],
        "nativeApprovals":0,"runtimeAdmissions":0,"releaseAuthorized":False,
    }

def verify(corpus, frozen, source_root=None):
    actual=contract(corpus,frozen["sourceCommit"],frozen["sourceTree"],frozen["evidence"])
    need(actual==frozen,"FROZEN_SOURCE_CONTRACT_MISMATCH")
    if source_root is not None:
        root=Path(source_root).resolve()
        for row in frozen["sourceFiles"]:
            p=(root/row["path"]).resolve()
            need(p.is_relative_to(root),"SOURCE_OUTSIDE_ROOT")
            need(sha(p.read_bytes())==row["sha256"],"ACTUAL_SOURCE_FILE_MISMATCH:"+row["path"])
    return actual

def delta(old,new,frozen):
    verify(old,frozen)
    a=validate_corpus(old);b=validate_corpus(new)
    need(old["targetLocales"]==new["targetLocales"] and old["deferredLocales"]==new["deferredLocales"],"LOCALE_SCOPE_CHANGE_REQUIRES_APPROVAL")
    oldfiles=old["sourceHashes"]; newfiles=new["sourceHashes"]
    file_changes={p for p in set(oldfiles)|set(newfiles) if oldfiles.get(p)!=newfiles.get(p)}
    rows={k:[] for k in ("exactUnchanged","contextReview","changedSource","newSource","retiredSource")}
    for key in sorted(set(a)|set(b)):
        oldrow=a.get(key);newrow=b.get(key)
        if oldrow is None:rows["newSource"].append(key)
        elif newrow is None:rows["retiredSource"].append(key)
        elif oldrow["sourceSha256"]!=newrow["sourceSha256"]:rows["changedSource"].append(key)
        elif oldrow["sourceRef"]!=newrow["sourceRef"] or file_ref(newrow) in file_changes:rows["contextReview"].append(key)
        else:rows["exactUnchanged"].append(key)
    seed_changes=[]
    for locale in old["targetLocales"]:
        aa=old["seedTranslations"].get(locale,{})
        bb=new["seedTranslations"].get(locale,{})
        for key in sorted(set(aa)|set(bb)):
            if aa.get(key)!=bb.get(key):
                seed_changes.append({"locale":locale,"id":key,"oldSha256":sha(raw(aa[key])) if key in aa else None,"newSha256":sha(raw(bb[key])) if key in bb else None})
    return {"schemaVersion":1,"fromCorpus":old["corpusSha256"],"toCorpus":new["corpusSha256"],
        "changedFiles":sorted(file_changes),"counts":{k:len(v) for k,v in rows.items()},"units":rows,
        "seedReview":seed_changes,
        "newSourceCells":len(rows["newSource"])*len(new["targetLocales"]),
        "changedSourceCells":len(rows["changedSource"])*len(new["targetLocales"]),
        "contextReviewCells":len(rows["contextReview"])*len(new["targetLocales"]),
        "policy":"Retain exact unchanged selections and conflicts. Changed/moved contexts require explicit reanchor or review. Archive retired rows. Seed changes never overwrite selected drafts. Do not enqueue or release any already completed or held row automatically.",
        "nativeApprovals":0,"runtimeAdmissions":0,"releaseAuthorized":False}

def self_test(corpus,frozen):
    def refreshed(c):
        c["corpusSha256"]=sha(raw(c["units"]))
        c["seedSha256"]=sha(raw(c["seedTranslations"]))
        c["extractionEvidenceSha256"]=sha(raw(c["extractionEvidence"]))
        return c
    def fails(fn):
        try:fn()
        except (ValueError,KeyError):return
        raise AssertionError("A negative fixture was accepted")
    test=copy.deepcopy(corpus)
    baseline=delta(corpus,test,frozen)
    assert baseline["counts"]["exactUnchanged"]==len(corpus["units"])
    assert all(v==0 for k,v in baseline["counts"].items() if k!="exactUnchanged")
    # Synthetic non-product-only fixtures, preserving the actual corpus.
    synthetic={"id":"__freeze_test_new","source":"Fixture text","sourceSha256":sha(b"Fixture text"),"sourceRef":corpus["units"][0]["sourceRef"]}
    test["units"].append(synthetic)
    out=delta(corpus,refreshed(test),frozen)
    assert out["units"]["newSource"]==["__freeze_test_new"]
    assert out["newSourceCells"]==len(corpus["targetLocales"])
    test=copy.deepcopy(corpus)
    # Pick a unit without dependent seed or Royal bindings for change/removal.
    dependent={r["id"] for r in corpus["royalEditorial"]["bindings"].values()}
    dependent|={u for rows in corpus["seedTranslations"].values() for u in rows}
    unit=next(u for u in test["units"] if u["id"] not in dependent)
    key=unit["id"];unit["source"]="Changed fixture";unit["sourceSha256"]=sha(b"Changed fixture")
    assert delta(corpus,refreshed(test),frozen)["units"]["changedSource"]==[key]
    test=copy.deepcopy(corpus);test["units"]=[u for u in test["units"] if u["id"]!=key]
    assert delta(corpus,refreshed(test),frozen)["units"]["retiredSource"]==[key]
    test=copy.deepcopy(corpus);unit=next(u for u in test["units"] if u["id"]==key)
    unit["sourceRef"]=unit["sourceRef"]+":fixture"
    assert delta(corpus,refreshed(test),frozen)["units"]["contextReview"]==[key]
    test=copy.deepcopy(corpus);p=file_ref(corpus["units"][0]);test["sourceHashes"][p]="f"*64
    assert delta(corpus,test,frozen)["counts"]["contextReview"]==sum(file_ref(u)==p for u in corpus["units"])
    test=copy.deepcopy(corpus);lc=next(iter(test["seedTranslations"]));k=next(iter(test["seedTranslations"][lc]));test["seedTranslations"][lc][k]["text"]+=" fixture"
    assert len(delta(corpus,refreshed(test),frozen)["seedReview"])==1
    test=copy.deepcopy(corpus);test["targetLocales"].append("__unapproved")
    fails(lambda:delta(corpus,test,frozen))
    test=copy.deepcopy(corpus);test["units"].append(copy.deepcopy(test["units"][0]))
    fails(lambda:validate_corpus(refreshed(test)))
    test=copy.deepcopy(corpus);test["units"][0]["source"]="Tampered"
    fails(lambda:validate_corpus(refreshed(test)))
    test=copy.deepcopy(corpus);test["units"][0]["sourceRef"]="missing-file.ts#x"
    fails(lambda:validate_corpus(refreshed(test)))
    test=copy.deepcopy(corpus);test["seedSha256"]="0"*64
    fails(lambda:verify(test,frozen))
    test=copy.deepcopy(corpus);test["extractionEvidenceSha256"]="0"*64
    fails(lambda:verify(test,frozen))
    test=copy.deepcopy(frozen);test["royalBindings"]+=1
    fails(lambda:verify(corpus,test))
    return {"status":"PASS","cases":14,"frozenUnits":len(corpus["units"]),"unchanged":baseline["counts"]["exactUnchanged"],"newOrChangedCells":0,"nativeApprovals":0}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action",choices=("verify","delta","self-test"))
    parser.add_argument("--corpus",required=True,type=Path)
    parser.add_argument("--manifest",required=True,type=Path)
    parser.add_argument("--next-corpus",type=Path)
    parser.add_argument("--source-root",type=Path)
    parser.add_argument("--out",type=Path)
    a=parser.parse_args()
    c=read(a.corpus);f=read(a.manifest)
    if a.action=="verify":
        verify(c,f,a.source_root)
        report={"status":"PASS_EXACT_SOURCE_FREEZE","sourceCommit":f["sourceCommit"],"sourceTree":f["sourceTree"],"sourceUnits":f["sourceUnitCount"],"sourceFiles":f["sourceFileCount"],"royalBindings":f["royalBindings"],"seedCount":f["seedCount"],"nativeApprovals":0}
    elif a.action=="self-test":report=self_test(c,f)
    else:
        need(a.next_corpus is not None,"NEXT_CORPUS_REQUIRED")
        report=delta(c,read(a.next_corpus),f)
    if a.out:write(a.out,report)
    print(json.dumps({k:v for k,v in report.items() if k not in {"units","seedReview"}},ensure_ascii=False))
if __name__=="__main__":
    main()
