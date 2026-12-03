"""Full-corpus review preparation. Explicitly not an independent approval.
Each exact source/locale pair appears once; conflicts and selected drafts can
overlap, while missing and selected entries are disjoint. No production writes.
"""
import argparse
from collections import Counter
import hashlib
import importlib.util
import json
import tempfile
from pathlib import Path
SPEC=importlib.util.spec_from_file_location("offline",Path(__file__).with_name("localization-offline-mt.py"))
mt=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)

def sha(value):
    return hashlib.sha256(value.encode("utf-8") if isinstance(value,str) else value).hexdigest()

def canonical(value):
    return json.dumps(value,ensure_ascii=False,separators=(",",":"))

def domain(unit):
    ref=(unit["id"]+" "+unit.get("sourceRef","")).casefold()
    if any(x in ref for x in ("payment","checkout","commerce","razorpay","cart","shipping","auth","otp","security","billing","refund","consent","privacy")):
        return "FINANCIAL_SECURITY"
    if any(x in ref for x in ("kundli","horoscope","panchang","astrology","numerology","nakshatra","zodiac","dasha","dosha","glossary","varga","tarot")):
        return "ASTROLOGY_CALCULATIONS_TERMINOLOGY"
    if any(x in ref for x in ("report","pdf","email","notification","delivery")):
        return "REPORT_DELIVERY"
    if any(x in ref for x in ("admin","business","specialist","account","workspace","support")):
        return "AUTHENTICATED_WORKSPACE"
    if "mobile" in ref:return "MOBILE"
    if any(x in ref for x in ("ai.","astro","chat")):return "AI_ASTRO"
    return "PUBLIC_GENERAL"

def build(corpus_file,packs_dir,out):
    corpus=json.loads(corpus_file.read_text("utf-8"))
    coverage=json.loads((packs_dir/"coverage.json").read_text("utf-8"))
    units=corpus["units"];codes=corpus["targetLocales"];digest=corpus["corpusSha256"]
    assert corpus["schemaVersion"]==1 and sha(canonical(units))==digest
    byid={u["id"]:u for u in units}
    assert len(byid)==len(units) and len(codes)==len(set(codes))
    assert all(sha(u["source"])==u["sourceSha256"] for u in units)
    assert coverage["status"]=="DRAFT_ONLY" and coverage["releaseAuthorized"] is False
    assert coverage["nativeReviewPassed"]==0 and coverage["inScopeCount"]==len(codes)
    assert coverage["sourceUnits"]==len(units)
    rows={r["locale"]:r for r in coverage["coverage"]}
    assert len(rows)==len(coverage["coverage"]) and set(rows)==set(codes)
    out.mkdir(parents=True,exist_ok=True)
    sources=[{**u,"reviewDomain":domain(u)} for u in units]
    mt.write(out/"source-units.json",{"schemaVersion":1,"corpusSha256":digest,"units":sources,
                                      "releaseAuthorized":False})
    totals=Counter();summaries=[]
    for code in codes:
        path=packs_dir/(code+".json")
        raw=path.read_bytes();pack=json.loads(raw)
        assert pack["schemaVersion"]==1 and pack["locale"]==code and pack["corpusSha256"]==digest
        assert pack["releaseAuthorized"] is False
        entries=pack["entries"];conflicts=pack["conflicts"];missing=pack["missingIds"]
        assert isinstance(entries,dict) and isinstance(conflicts,dict) and isinstance(missing,list)
        assert set(entries).isdisjoint(missing) and set(entries)|set(missing)==set(byid)
        assert len(set(missing))==len(missing) and set(conflicts)<=set(byid)
        assert (len(entries),len(missing),len(conflicts))==(rows[code]["draftEntries"],rows[code]["missing"],rows[code]["conflicts"])
        counts=Counter();domains={}
        dst=out/(code+".jsonl")
        with dst.open("w",encoding="utf-8",newline="\n") as stream:
            for u in sources:
                uid=u["id"];source_sha=u["sourceSha256"];entry=entries.get(uid);conflict=conflicts.get(uid)
                if entry is not None:
                    assert entry["sourceSha256"]==source_sha and isinstance(entry["text"],str) and entry["text"].strip()
                    status=entry["reviewStatus"]
                    assert status in {"SOURCE","DRAFT_NATIVE_REVIEW_REQUIRED","MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED",
                                      "IMMUTABLE_SOURCE_LITERAL","RETAINED_DISPLAY_TERM"}, (code,uid,status)
                    if status=="SOURCE":assert code=="en" and entry["text"]==u["source"]
                    if status=="IMMUTABLE_SOURCE_LITERAL":assert entry["text"]==u["source"]
                    if status=="RETAINED_DISPLAY_TERM":assert code=="hinglish" and entry["text"].casefold()==u["source"].casefold()
                if conflict is not None:
                    assert conflict["sourceSha256"]==source_sha
                    assert isinstance(conflict["candidates"],list) and conflict["candidates"]
                    assert all(isinstance(x,str) and x.strip() for x in conflict["candidates"])
                if conflict is not None:
                    state="SELECTED_WITH_CONFLICT" if entry else "MISSING_WITH_CONFLICT"
                elif entry:
                    state=("SOURCE_REFERENCE_ONLY" if code=="en" else "IMMUTABLE_LITERAL_REVIEW" if entry["reviewStatus"]=="IMMUTABLE_SOURCE_LITERAL" else "RETAINED_DISPLAY_TERM_REVIEW" if entry["reviewStatus"]=="RETAINED_DISPLAY_TERM" else "DRAFT_NATIVE_REVIEW_REQUIRED")
                else:state="MISSING_NO_CANDIDATE"
                row={"id":uid,"sourceSha256":source_sha,"domain":u["reviewDomain"],"state":state,
                     "decision":"PENDING","independentReview":False}
                if entry:row.update(text=entry["text"],textSha256=sha(entry["text"]),origin=entry.get("origin"),reviewStatus=entry["reviewStatus"])
                if conflict:row.update(conflict=conflict,candidateSha256=[sha(x) for x in conflict["candidates"]])
                stream.write(canonical(row)+"\n")
                counts[state]+=1
                domains.setdefault(u["reviewDomain"],Counter())[state]+=1
        # Independently read back every row and check exact id/source and candidate hashes.
        seen=set();checked=Counter()
        with dst.open(encoding="utf-8") as stream:
            for line in stream:
                row=json.loads(line);uid=row["id"]
                assert uid in byid and uid not in seen and row["sourceSha256"]==byid[uid]["sourceSha256"]
                assert row["decision"]=="PENDING" and row["independentReview"] is False
                if uid in entries:assert row["text"]==entries[uid]["text"] and row["textSha256"]==sha(entries[uid]["text"])
                else:assert "text" not in row
                if uid in conflicts:assert row["conflict"]==conflicts[uid] and row["candidateSha256"]==[sha(x) for x in conflicts[uid]["candidates"]]
                else:assert "conflict" not in row
                seen.add(uid);checked[row["state"]]+=1
        assert seen==set(byid) and checked==counts
        totals.update(counts)
        summaries.append({"locale":code,"sourceUnits":len(units),"packSha256":sha(raw),
                          "queueFile":dst.name,"queueSha256":mt.sha_file(dst),"counts":dict(counts),
                          "domainCounts":{k:dict(v) for k,v in domains.items()},
                          "nativeReviewPassed":0,"releaseAuthorized":False})
    selected=sum(totals[k] for k in ("SOURCE_REFERENCE_ONLY","DRAFT_NATIVE_REVIEW_REQUIRED","SELECTED_WITH_CONFLICT","IMMUTABLE_LITERAL_REVIEW","RETAINED_DISPLAY_TERM_REVIEW"))
    missing=totals["MISSING_NO_CANDIDATE"]+totals["MISSING_WITH_CONFLICT"]
    conflicts=totals["SELECTED_WITH_CONFLICT"]+totals["MISSING_WITH_CONFLICT"]
    assert sum(totals.values())==len(units)*len(codes)
    assert (selected,missing,conflicts)==(coverage["draftEntries"],coverage["missing"],coverage["conflicts"])
    receipt={"schemaVersion":1,"purpose":"FULL_CORPUS_REVIEW_QUEUE_ONLY","corpusSha256":digest,
             "sourceUnits":len(units),"localeCount":len(codes),"rows":sum(totals.values()),
             "sourceAndDraftSelections":selected,"missing":missing,"conflicts":conflicts,"counts":dict(totals),
             "nativeReviewPassed":0,"releaseAuthorized":False,"locales":summaries}
    mt.write(out/"review-index.json",receipt)
    print(json.dumps({k:v for k,v in receipt.items() if k!="locales"},ensure_ascii=False))
    return receipt

def self_test():
    with tempfile.TemporaryDirectory() as d:
        root=Path(d);packs=root/"packs";packs.mkdir()
        units=[{"id":"payment.pending","source":"Payment pending","sourceSha256":sha("Payment pending"),"sourceRef":"lib/payments/copy.ts"},
               {"id":"core.help","source":"Help","sourceSha256":sha("Help"),"sourceRef":"lib/i18n.ts"}]
        digest=sha(canonical(units));corpus={"schemaVersion":1,"corpusSha256":digest,"units":units,"targetLocales":["fr"]}
        mt.write(root/"corpus.json",corpus)
        pack={"schemaVersion":1,"locale":"fr","corpusSha256":digest,"releaseAuthorized":False,
              "entries":{"payment.pending":{"sourceSha256":units[0]["sourceSha256"],"text":"Paiement en attente","reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}},
              "missingIds":["core.help"],"conflicts":{"payment.pending":{"sourceSha256":units[0]["sourceSha256"],"existingRetained":True,"candidates":["Paiement en attente","Paiement suspendu"]}}}
        coverage={"status":"DRAFT_ONLY","releaseAuthorized":False,"nativeReviewPassed":0,"inScopeCount":1,"sourceUnits":2,
                  "draftEntries":1,"missing":1,"conflicts":1,"coverage":[{"locale":"fr","draftEntries":1,"missing":1,"conflicts":1}]}
        mt.write(packs/"fr.json",pack);mt.write(packs/"coverage.json",coverage)
        result=build(root/"corpus.json",packs,root/"queue")
        assert result["rows"]==2 and result["counts"]=={"SELECTED_WITH_CONFLICT":1,"MISSING_NO_CANDIDATE":1}
        # Exact known immutable literals are kept distinct from translated drafts.
        pack["entries"]["core.help"]={"sourceSha256":units[1]["sourceSha256"],"text":"Help","reviewStatus":"IMMUTABLE_SOURCE_LITERAL"}
        pack["missingIds"]=[];coverage["draftEntries"]=2;coverage["missing"]=0
        coverage["coverage"][0].update(draftEntries=2,missing=0)
        mt.write(packs/"fr.json",pack);mt.write(packs/"coverage.json",coverage)
        assert build(root/"corpus.json",packs,root/"literal")["counts"]["IMMUTABLE_LITERAL_REVIEW"]==1
        pack["entries"]["core.help"]["reviewStatus"]="APPROVED";mt.write(packs/"fr.json",pack)
        try:build(root/"corpus.json",packs,root/"fake-approval")
        except AssertionError:pass
        else:raise AssertionError("Fabricated review was accepted")
        pack["entries"]["core.help"]["reviewStatus"]="IMMUTABLE_SOURCE_LITERAL"
        pack["conflicts"]["payment.pending"]["sourceSha256"]="bad";mt.write(packs/"fr.json",pack)
        try:build(root/"corpus.json",packs,root/"bad")
        except AssertionError:pass
        else:raise AssertionError("Stale conflict was accepted")
    print("FULL_CORPUS_REVIEW_QUEUE_CONTRACT_PASS synthetic source binding and conflict checks")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--self-test",action="store_true")
    p.add_argument("--corpus",type=Path);p.add_argument("--packs",type=Path);p.add_argument("--out",type=Path)
    a=p.parse_args()
    if a.self_test:self_test()
    elif a.corpus and a.packs and a.out:build(a.corpus,a.packs,a.out)
    else:p.error("Corpus, packs and out required")
