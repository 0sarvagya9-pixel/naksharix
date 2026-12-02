"""Reconcile public source units without activating runtime copy."""
import argparse
import importlib.util
import json
import tempfile
import unicodedata
from pathlib import Path
SPEC=importlib.util.spec_from_file_location("offline",Path(__file__).with_name("localization-offline-mt.py"))
mt=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)
DEFERRED={"tcy","kfa","grt","trp"}
PLACEHOLDER_ORIGIN="CANONICAL_SOURCE_PLACEHOLDER"
OTHER_ORIGIN="TRANSLATION_OR_UNKNOWN"
PLACEHOLDER=1
OTHER=2

def candidate_origin(unit,text,recorded_origins):
    if (unit["source"] not in mt.CANONICAL or text!=unit["source"]
            or not isinstance(recorded_origins,list) or PLACEHOLDER_ORIGIN not in recorded_origins):
        return OTHER
    return PLACEHOLDER if recorded_origins==[PLACEHOLDER_ORIGIN] else PLACEHOLDER|OTHER

def origin_labels(origin):
    return [name for bit,name in ((PLACEHOLDER,PLACEHOLDER_ORIGIN),(OTHER,OTHER_ORIGIN)) if origin&bit]

def add_candidate(pool,uid,text,origin):
    choices=pool.setdefault(uid,{})
    choices[text]=choices.get(text,0)|origin

def canonical_alternate(unit,text,reason):
    return (reason=="CANONICAL_TERM_NOT_PRESERVED"
            and len(text)<=max(80,len(unit["source"])*8)
            and mt.protected(text)==mt.protected(unit["source"]))

PDF_BIRTH_REVIEW = mt.read(Path(__file__).with_name("localization-pdf-birth-labels.json"))["pairs"]


def apply_reviewed_pdf_birth_pair(locale, units, entries, conflicts):
    """Choose a private display form only for the exact researched date/clock pair."""
    review = PDF_BIRTH_REVIEW.get(locale)
    if not review:
        return
    for uid, field in review["fields"].items():
        unit = units.get(uid)
        choice = field["preferred"]
        if not unit or unit["sourceSha256"] != field["sourceSha256"] or mt.valid(unit, choice, locale):
            return
        entry = entries.get(uid, {})
        dispute = conflicts.get(uid)
        if dispute is None and entry.get("text") == choice:
            continue
        if not dispute or dispute.get("existingRetained"):
            return
        if set(dispute["candidates"]) != set(field["observedForms"]):
            return
    for uid, field in review["fields"].items():
        conflicts.pop(uid, None)
        entries[uid] = {
            "sourceSha256": field["sourceSha256"],
            "text": field["preferred"],
            "reviewStatus": "DRAFT_NATIVE_REVIEW_REQUIRED",
            "privateTerminologyRecord": "localization-pdf-birth-labels.json#" + locale,
        }


def quarantine_birth_field_collision(units, entries, conflicts):
    """Date and clock time distinguish two PDF input fields in the same table."""
    date_id = "pdf.kundliServer.dob"
    time_id = "pdf.kundliServer.tob"
    if date_id not in units or time_id not in units:
        return
    if (units[date_id]["source"], units[time_id]["source"]) != ("Date of Birth", "Time of Birth"):
        return

    def current_candidate(uid):
        if uid in entries:
            return entries[uid]["text"]
        candidates = conflicts.get(uid, {}).get("candidates", [])
        return candidates[0] if len(candidates) == 1 else None

    date_text, time_text = current_candidate(date_id), current_candidate(time_id)
    if not date_text or not time_text:
        return
    def comparable(text):
        return " ".join(unicodedata.normalize("NFC", text).casefold().split())
    if comparable(date_text) != comparable(time_text):
        return
    for uid, text in ((date_id, date_text), (time_id, time_text)):
        entries.pop(uid, None)
        row = conflicts.setdefault(uid, {"sourceSha256": units[uid]["sourceSha256"]})
        row["candidates"] = sorted({*row.get("candidates", []), text})
        row["existingRetained"] = False
        row["classification"] = "BIRTH_DATE_TIME_LABEL_COLLISION"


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
    contested={c:set() for c in codes}
    unqualified={c:{} for c in codes}
    rejects=0
    # Research-backed PDF terms are private candidates. The ordinary merge
    # still retains current authored forms and reports unresolved alternatives.
    for code, review in mt.PDF_MOON_SIGN["locales"].items():
        if code not in pools or not review["draft"]:
            continue
        for uid in mt.PDF_MOON_SIGN["ids"]:
            unit = byid.get(uid)
            if (unit and unit["sourceSha256"] == mt.PDF_MOON_SIGN["sourceSha256"]
                    and not mt.valid(unit, review["draft"], code)):
                add_candidate(pools[code], uid, review["draft"], OTHER)
    for folder in folders:
        for file in sorted(Path(folder).rglob("*.json")):
            obj=mt.read(file)
            if not isinstance(obj,dict) or obj.get("locale") not in pools or obj.get("releaseAuthorized") is not False or not isinstance(obj.get("entries"),dict):
                continue
            code=obj["locale"]
            for uid,entry in obj["entries"].items():
                u=byid.get(uid)
                if u is None or not isinstance(entry,dict) or entry.get("sourceSha256")!=u["sourceSha256"]:
                    rejects+=1;continue
                text=entry.get("text")
                reason=mt.valid(u,text,code)
                if reason:
                    if canonical_alternate(u,text,reason):
                        unqualified[code].setdefault(uid,set()).add(text)
                    rejects+=1;continue
                origins=entry.get("origins",[entry.get("origin")])
                add_candidate(pools[code],uid,text,candidate_origin(u,text,origins))
            conflicts=obj.get("conflicts",{})
            if not isinstance(conflicts,dict):
                rejects+=1;continue
            for uid,conflict in conflicts.items():
                u=byid.get(uid)
                choices=mt.source_bound_alternatives(obj,u,conflict,corpus["corpusSha256"]) if u is not None else None
                if choices is None:
                    rejects+=1;continue
                retained=obj["entries"].get(uid)
                observed=list(choices)
                if (isinstance(retained,dict) and isinstance(retained.get("text"),str)
                        and mt.quality_exclusion(u,retained["text"],code)!="UNLOCALIZED_ZODIAC_LABEL"):
                    observed.append(retained["text"])
                fully_identified=mt.known_sign_dispute(code,u,observed)
                if conflict.get("existingRetained") is True:
                    valid_retained=isinstance(retained,dict) and retained.get("sourceSha256")==u["sourceSha256"] and not mt.valid(u,retained.get("text"),code)
                    if not valid_retained and not fully_identified:
                        contested[code].add(uid)
                elif len(choices)==1 and not fully_identified:
                    contested[code].add(uid)
                origins=conflict.get("candidateOrigins",{})
                if not isinstance(origins,dict):
                    origins={}
                for text in choices:
                    reason=mt.valid(u,text,code)
                    if reason:
                        if canonical_alternate(u,text,reason):
                            unqualified[code].setdefault(uid,set()).add(text)
                            pools[code].setdefault(uid,{})
                        if not fully_identified:
                            contested[code].add(uid)
                        rejects+=1;continue
                    add_candidate(pools[code],uid,text,candidate_origin(u,text,origins.get(text)))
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
            if not u or not isinstance(entry,dict) or entry.get("sourceSha256")!=u["sourceSha256"] or not isinstance(entry.get("text"),str) or not entry["text"].strip() or not mt.protected_tokens_match(u,entry["text"]) or mt.quality_exclusion(u,entry["text"],code) or not mt.regional_script_valid(u["source"],entry["text"],code):
                rejects+=1;continue
            entries[uid]={"sourceSha256":u["sourceSha256"],"text":entry["text"],"reviewStatus":"SOURCE" if code=="en" else "DRAFT_NATIVE_REVIEW_REQUIRED"}
        seeded_ids=set(entries)
        conflicts={}
        for uid,choices in pools[code].items():
            unit=byid[uid]
            source_sha=unit["sourceSha256"]
            # Canonically equivalent Unicode spellings are one candidate. Keep
            # an observed form and prefer the NFC form when it was supplied.
            normal_forms={}
            for choice in sorted(choices):
                normal=unicodedata.normalize("NFC",choice)
                if normal not in normal_forms or choice==normal:
                    normal_forms[normal]=choice
            rejected_alternates=unqualified[code].get(uid,set())
            if uid in entries:
                preferred=unicodedata.normalize("NFC",entries[uid]["text"])
                normal_forms.pop(preferred,None)
                rejected_alternates={text for text in rejected_alternates if unicodedata.normalize("NFC",text)!=preferred}
            elif len(normal_forms)==1 and uid not in contested[code] and not rejected_alternates:
                text=next(iter(normal_forms.values()))
                entry={"sourceSha256":source_sha,"text":text,"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED"}
                if choices[text]==PLACEHOLDER:
                    entry["origin"]=PLACEHOLDER_ORIGIN
                elif choices[text]&PLACEHOLDER:
                    entry["origins"]=origin_labels(choices[text])
                entries[uid]=entry
                continue
            if not normal_forms and not rejected_alternates:
                continue
            retained=uid in entries
            candidates=sorted(set(normal_forms.values())|rejected_alternates)
            conflict={"sourceSha256":source_sha,"existingRetained":retained,"candidates":candidates}
            known_origins={text:origin_labels(choices[text]) for text in candidates if choices.get(text,0)&PLACEHOLDER}
            if known_origins:
                conflict["candidateOrigins"]=known_origins
            source=unit["source"]
            if retained and source in mt.CANONICAL and candidates==[source] and preferred!=source:
                # A known literal fallback is not evidence of a competing
                # translation. Keep the raw row and require review whenever
                # any alternate origin or rejected competitor is unresolved.
                if choices[source]==PLACEHOLDER:
                    conflict["classification"]="CANONICAL_PLACEHOLDER_ONLY"
                else:
                    conflict["classification"]="POSSIBLE_CANONICAL_PLACEHOLDER"
            conflicts[uid]=conflict
        apply_reviewed_pdf_birth_pair(code,byid,entries,conflicts)
        quarantine_birth_field_collision(byid,entries,conflicts)
        seed_count=len(seeded_ids.intersection(entries))
        missing=[u["id"] for u in units if u["id"] not in entries]
        confirmed=sum(row.get("classification")=="CANONICAL_PLACEHOLDER_ONLY" for row in conflicts.values())
        possible=sum(row.get("classification")=="POSSIBLE_CANONICAL_PLACEHOLDER" for row in conflicts.values())
        coverage.append({"locale":code,"sourceUnits":len(units),"authoredSeeds":seed_count,"recovered":len(entries)-seed_count,"draftEntries":len(entries),"missing":len(missing),"conflicts":len(conflicts),"conflictsRequiringReview":len(conflicts)-confirmed,"confirmedCanonicalPlaceholderConflicts":confirmed,"possibleCanonicalPlaceholderConflicts":possible,"nativeReviewPassed":0})
        mt.write(out/(code+".json"),{"schemaVersion":1,"locale":code,"corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,"entries":entries,"missingIds":missing,"conflicts":conflicts})
    result={"status":"DRAFT_ONLY","releaseAuthorized":False,"catalogCount":len(codes)+len(DEFERRED),"inScopeCount":len(codes),"deferredLocales":sorted(DEFERRED),"sourceUnits":len(units),"draftEntries":sum(r["draftEntries"] for r in coverage),"missing":sum(r["missing"] for r in coverage),"conflicts":sum(r["conflicts"] for r in coverage),"rejected":rejects,"nativeReviewPassed":0,"coverage":coverage}
    for metric in ("conflictsRequiringReview","confirmedCanonicalPlaceholderConflicts","possibleCanonicalPlaceholderConflicts"):
        result[metric]=sum(row[metric] for row in coverage)
    mt.write(out/"coverage.json",result)
    return result

def self_test():
    moon = mt.PDF_MOON_SIGN
    assert moon["sourceSha256"] == mt.sha_text("Moon Sign")
    assert set(moon["ids"]) == {"pdf.kundliClient.moonSign", "pdf.kundliServer.moonSign"}
    assert moon["nativeReviewPassed"] == 0 and moon["releaseAuthorized"] is False
    for code, review in moon["locales"].items():
        assert review["references"] and all(url.startswith("https://") for url in review["references"])
        for uid in moon["ids"]:
            unit = {"id": uid, "source": moon["source"], "sourceSha256": moon["sourceSha256"]}
            if review["draft"]:
                assert mt.valid(unit, review["draft"], code) is None
            if code == "ko":
                assert mt.quality_exclusion(unit, "달 표시", code) == "SOURCE_BOUND_REJECTED_VARIANT"
                assert mt.quality_exclusion(dict(unit, sourceSha256=mt.sha_text("New label")), "달 표시", code) is None
                assert mt.quality_exclusion(dict(unit, id="other.moon"), "달 표시", code) is None
    for locale, review in PDF_BIRTH_REVIEW.items():
        units = {uid: {"id": uid, "source": "Date of Birth" if uid.endswith(".dob") else "Time of Birth",
                       "sourceSha256": field["sourceSha256"]} for uid, field in review["fields"].items()}
        assert all(mt.sha_text(unit["source"]) == unit["sourceSha256"] for unit in units.values())
        def disputes():
            return {uid: {"existingRetained": False, "candidates": list(field["observedForms"])}
                    for uid, field in review["fields"].items()}
        for changed in ("new_form", "changed_source", "retained", "missing_clock"):
            pending, source, picked = disputes(), {k: dict(v) for k,v in units.items()}, {}
            clock = "pdf.kundliServer.tob"
            if changed == "new_form": pending[clock]["candidates"].append("unknown competing form")
            if changed == "changed_source": source[clock]["sourceSha256"] = mt.sha_text("New clock")
            if changed == "retained": pending[clock]["existingRetained"] = True
            if changed == "missing_clock": del pending[clock]
            before = json.dumps(pending)
            apply_reviewed_pdf_birth_pair(locale, source, picked, pending)
            assert not picked and json.dumps(pending) == before
        pending, picked = disputes(), {}
        apply_reviewed_pdf_birth_pair(locale, units, picked, pending)
        assert not pending and len(picked) == 2
        assert all(picked[uid]["text"] == field["preferred"] for uid, field in review["fields"].items())
        before = json.dumps(picked)
        apply_reviewed_pdf_birth_pair(locale, units, picked, pending)
        assert json.dumps(picked) == before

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
        replay=d/"replay"
        r=merge(corpus,registry,seed,[out],replay)
        assert r["conflicts"]==2 and r["draftEntries"]==1 and r["missing"]==1
        assert [mt.read(replay/(code+".json")) for code in ["fr","de"]]==[mt.read(out/(code+".json")) for code in ["fr","de"]]
        legacy=mt.read(out/"de.json")
        legacy["conflicts"]["public.home"].pop("sourceSha256")
        legacy_dir=d/"legacy"
        mt.write(legacy_dir/"de.json",legacy)
        r=merge(corpus,registry,seed,[legacy_dir],replay)
        assert r["conflicts"]==1 and r["missing"]==1
        assert mt.read(replay/"de.json")["conflicts"]["public.home"]["candidates"]==["Heim","Startseite"]
        legacy["corpusSha256"]="stale"
        legacy["conflicts"]["public.home"]["candidates"]=["Falsch"]
        changed=d/"changed";mt.write(changed/"de.json",legacy)
        r=merge(corpus,registry,seed,[changed],replay)
        assert r["conflicts"]==0 and r["rejected"]==1
        legacy["conflicts"]["public.home"]["sourceSha256"]=h
        legacy["conflicts"]["public.home"]["candidates"]=["Heim","Home"]
        mt.write(changed/"de.json",legacy)
        r=merge(corpus,registry,seed,[changed],replay)
        assert r["conflicts"]==1 and r["rejected"]==1
        replayed=mt.read(replay/"de.json")
        assert not replayed["entries"] and replayed["conflicts"]["public.home"]["candidates"]==["Heim"]
        legacy["conflicts"]["public.home"]["candidates"]=["Zu Hause am Café","Zu Hause am Cafe\u0301"]
        mt.write(changed/"de.json",legacy)
        r=merge(corpus,registry,seed,[changed],replay)
        assert r["conflicts"]==0 and r["missing"]==0
        assert mt.read(replay/"de.json")["entries"]["public.home"]["text"]=="Zu Hause am Café"
    test_placeholder_evidence()
    test_birth_field_collision()
    print("SCOPED_RECONCILIATION_PASS (merge, replay, legacy, stale, Unicode, unresolved and placeholder provenance)")

def test_birth_field_collision():
    date, clock = "pdf.kundliServer.dob", "pdf.kundliServer.tob"
    units = {date:{"source":"Date of Birth"}, clock:{"source":"Time of Birth"}}
    for u in units.values():
        u["sourceSha256"] = mt.sha_text(u["source"])
    entries = {date:{"text":"Fecha de nacimiento"}, clock:{"text":"Fecha de nacimiento"}}
    conflicts = {}
    quarantine_birth_field_collision(units, entries, conflicts)
    assert not entries and set(conflicts) == {date, clock}
    snapshot = json.dumps(conflicts, sort_keys=True)
    quarantine_birth_field_collision(units, entries, conflicts)
    assert json.dumps(conflicts, sort_keys=True) == snapshot
    entries = {date:{"text":"Fecha de nacimiento"}, clock:{"text":"Hora de nacimiento"}}
    conflicts = {}
    quarantine_birth_field_collision(units, entries, conflicts)
    assert len(entries)==2 and not conflicts


def test_placeholder_evidence():
    units=[{"id":"core.puja","source":"Puja","sourceSha256":mt.sha_text("Puja")}]
    corpus={"schemaVersion":1,"corpusSha256":mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(",",":"))),"units":units,"targetLocales":["hi"]}
    scope=[{"code":"hi"}]
    uid=units[0]["id"]
    sha=units[0]["sourceSha256"]
    with tempfile.TemporaryDirectory() as temp:
        root=Path(temp)
        seed,raw,unknown,out,replay=(root/name for name in ("seed","raw","unknown","out","replay"))

        def pack(entry):
            return {"schemaVersion":1,"locale":"hi","corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,"entries":{uid:{"sourceSha256":sha,**entry}}}

        mt.write(seed/"hi.json",pack({"text":"पूजा"}))
        mt.write(raw/"hi.json",pack({"text":"Puja","origin":PLACEHOLDER_ORIGIN}))
        confirmed=merge(corpus,scope,seed,[raw],out)
        assert confirmed["conflicts"]==confirmed["confirmedCanonicalPlaceholderConflicts"]==1
        assert confirmed["conflictsRequiringReview"]==confirmed["possibleCanonicalPlaceholderConflicts"]==0
        row=mt.read(out/"hi.json")["conflicts"][uid]
        assert row["candidates"]==["Puja"] and row["candidateOrigins"]=={"Puja":[PLACEHOLDER_ORIGIN]}
        assert merge(corpus,scope,seed,[out],replay)["confirmedCanonicalPlaceholderConflicts"]==1

        mt.write(unknown/"hi.json",pack({"text":"Puja"}))
        possible=merge(corpus,scope,seed,[unknown],replay)
        assert possible["conflicts"]==possible["conflictsRequiringReview"]==possible["possibleCanonicalPlaceholderConflicts"]==1
        assert possible["confirmedCanonicalPlaceholderConflicts"]==0
        mixed=merge(corpus,scope,seed,[out,unknown],replay)
        assert mixed["conflictsRequiringReview"]==1 and mixed["confirmedCanonicalPlaceholderConflicts"]==0
        row=mt.read(replay/"hi.json")["conflicts"][uid]
        assert row["candidateOrigins"]=={"Puja":[PLACEHOLDER_ORIGIN,OTHER_ORIGIN]}
        assert merge(corpus,scope,seed,[replay],root/"mixed")["conflictsRequiringReview"]==1

        mt.write(unknown/"hi.json",pack({"text":"पूजन","origin":PLACEHOLDER_ORIGIN}))
        disagreement=merge(corpus,scope,seed,[raw,unknown],out)
        assert disagreement["conflictsRequiringReview"]==1 and disagreement["confirmedCanonicalPlaceholderConflicts"]==0
        row=mt.read(out/"hi.json")["conflicts"][uid]
        assert row["candidates"]==["Puja","पूजन"] and row["candidateOrigins"]=={"Puja":[PLACEHOLDER_ORIGIN]}
        assert merge(corpus,scope,seed,[out],replay)["conflictsRequiringReview"]==1
        assert mt.read(replay/"hi.json")["conflicts"][uid]["candidates"]==["Puja","पूजन"]

def main():
    p=argparse.ArgumentParser();p.add_argument("--self-test",action="store_true")
    p.add_argument("--corpus");p.add_argument("--registry");p.add_argument("--seed-dir");p.add_argument("--draft-dir",action="append",default=[]);p.add_argument("--out")
    a=p.parse_args()
    if a.self_test: self_test();return
    if not all([a.corpus,a.registry,a.seed_dir,a.out]):p.error("Corpus, registry, current seeds and output required")
    r=merge(mt.read(a.corpus),mt.read(a.registry),a.seed_dir,a.draft_dir,a.out)
    print(json.dumps({k:v for k,v in r.items() if k!="coverage"}))
if __name__=="__main__": main()
