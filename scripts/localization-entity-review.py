"""Review source-bound model results within their actual astronomical identity groups."""
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import re
import subprocess
import unicodedata


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def key(text):
    return unicodedata.normalize("NFC", text).strip().rstrip(".।۔").strip().casefold()


def entity_groups(units):
    sources = defaultdict(dict)
    for uid, unit in units.items():
        if re.fullmatch(r"zodiac\.[a-z]+", uid):
            sources["zodiac"][unit["source"]] = uid
        if re.fullmatch(r"mobile\.shell\.star[0-9]+", uid):
            sources["lunarMansion"][unit["source"]] = uid
    for label in ("Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"):
        sources["graha"][label] = None
    technical = {"Gana", "Nadi", "Yoni", "Bhakoot", "Tara", "Vashya", "Varna", "Paksha", "Tithi",
                 "Nakshatra", "Mahadasha", "Antardasha", "Lagna", "Ashtakavarga", "Sarvashtakavarga"}
    identities = {}
    for uid, unit in units.items():
        label = unit["source"]
        royal = bool(re.fullmatch(r"royal\.term\.[0-9a-f]{20}", uid))
        if royal and label in technical:
            identities[uid] = ("vedicTechnical", label)
        for group, labels in sources.items():
            if label not in labels:
                continue
            if uid == labels[label] or royal or (uid == "dictionary.moon" and label == "Moon"):
                identities[uid] = (group,label)
    return identities


def territories(codes):
    script = Path(__file__).with_name("localization-region-display-names.mjs")
    result = json.loads(subprocess.check_output(["node", str(script), json.dumps(codes)], text=True))
    return {code:{key(label):iso for label,iso in names.items()} for code,names in result["names"].items()}, result["cldr"]


def decisions(rows, prior, disputed, units, code, identities, names, cldr, explicit, valid):
    claims = defaultdict(lambda:defaultdict(set))
    for uid, row in {**prior, **rows}.items():
        if uid in identities and identities[uid][0] != "vedicTechnical" and uid not in disputed:
            group, source = identities[uid]
            claims[(group,key(row["text"]))][source].add(uid)
    holds, repairs, audit = {}, {}, []
    for uid, row in rows.items():
        unit, target = units[uid], row["text"]
        candidate_sha = sha(target)
        decision = explicit.get((code, uid, unit["sourceSha256"],candidate_sha))
        basis = []
        # These untranslated GUI localization comments have appeared glued to real model text.
        # A literal must be absent from the approved English source to constitute contamination.
        for marker in ("constellation name (optional)", "name of the custom template.", "country name"):
            if marker in target.casefold() and marker not in unit["source"].casefold():
                if marker == "country name" and target.casefold().strip() != marker:
                    continue
                basis.append({"reason":"FOREIGN_TRANSLATION_CATALOGUE_METADATA","literal":marker})
        detached = sorted({f"U+{ord(char):04X}" for i, char in enumerate(target)
                           if unicodedata.category(char).startswith("M") and (i == 0 or target[i-1].isspace())})
        if detached:
            basis.append({"reason":"DETACHED_COMBINING_MARK","codePoints":detached})
        if uid in identities:
            group, source = identities[uid]
            peers = claims[(group,key(target))]
            if group != "vedicTechnical" and len(peers) > 1:
                basis.append({"reason":"COLLIDING_NAMED_ASTRONOMICAL_IDENTITIES","group":group,
                              "sourceIds":sorted(k for values in peers.values() for k in values)})
            if key(target) in names:
                basis.append({"reason":"TERRITORY_NAME_FOR_ASTRONOMICAL_ENTITY","group":group,
                              "territoryCode":names[key(target)],"cldr":cldr})
        if decision:
            if decision["action"] == "CONFIRM":
                if basis:
                    raise ValueError("Manual confirmation contradicts an independent identity hold: " + uid)
            else:
                basis.append({"reason":decision["reason"],"evidence":decision["evidence"]})
        if not basis and not decision:
            continue
        record={"locale":code,"id":uid,"sourceSha256":unit["sourceSha256"],"candidateSha256":candidate_sha,
                "sourceRef":unit["sourceRef"],"observations":basis}
        if decision and decision["action"] == "REPLACE":
            corrected = decision["replacement"]
            invalid_mark = any(unicodedata.category(c).startswith("M") and (i == 0 or corrected[i-1].isspace()) for i,c in enumerate(corrected))
            if valid(unit,corrected) or invalid_mark or not corrected.strip() or key(corrected) == key(target):
                raise ValueError("Invalid independent lexical replacement: " + uid)
            if uid in identities:
                group, source = identities[uid]
                if key(corrected) in names or set(claims[(group,key(corrected))]) - {source}:
                    raise ValueError("Replacement collides with another semantic identity: " + uid)
            origins = {"ATTESTED_MEETEI_CONSONANT_CLUSTER":"SOURCE_BOUND_TYPOGRAPHIC_MODEL_CORRECTION",
                       "SOURCE_BOUND_EDITORIAL_DASHA_CORRECTION":"SOURCE_BOUND_EDITORIAL_MODEL_CORRECTION"}
            repairs[uid] = {"sourceSha256":unit["sourceSha256"],"text":corrected,
                     "origin":origins.get(decision["reason"], "SOURCE_ATTESTED_MODEL_CORRECTION"),"reviewStatus":"DRAFT_NATIVE_REVIEW_REQUIRED",
                     "replacesCandidateSha256":candidate_sha}
            record["correctedSha256"]=sha(corrected)
            record["action"]="REPLACE"
        elif decision and decision["action"] == "CONFIRM":
            record.update({"action":"CONFIRM","observations":[{"reason":decision["reason"],"evidence":decision["evidence"]}]})
        else:
            holds[uid]=basis[0]["reason"]
            record["action"]="HOLD"
        audit.append(record)
    return holds, repairs, audit


def load_decisions(path, source_sha):
    if not path:
        return {}
    payload=json.loads(path.read_bytes())
    if payload["corpusSha256"] != source_sha or payload["releaseAuthorized"] is not False or payload["nativeReviewPassed"] != 0:
        raise ValueError("Invalid semantic review scope")
    out={}
    for row in payload["decisions"]:
        k=tuple(row[f] for f in ["locale","id","sourceSha256","candidateSha256"])
        if (k in out or row["action"] not in {"CONFIRM","HOLD","REPLACE"} or not row.get("evidence") or
                any(not re.fullmatch("[a-f0-9]{64}",v) for v in k[-2:]) or not row["reason"]):
            raise ValueError("Invalid source-bound semantic decision")
        out[k]=row
    return out



def astronomical_catalogues(directory):
    if not directory:
        return {}
    catalogues = []
    for filename, repo in [("kstars-planets.json","KDE/kstars"), ("stellarium-planets.json","Stellarium/stellarium")]:
        catalogue = json.loads((directory / filename).read_bytes())
        if catalogue["repo"] != repo:
            raise ValueError("Unexpected astronomical catalogue publisher")
        catalogues.append((repo,catalogue["locales"]))
    selected = {}
    for code in catalogues[0][1].keys() & catalogues[1][1].keys():
        records = [entry[1][code] for entry in catalogues]
        file_locale = {"zh-Hans":"zh_CN","zh-Hant":"zh_TW"}.get(code, code)
        paths = [f"po/{file_locale}/kstars.po",f"po/stellarium-sky/{file_locale}.po"]
        if any(record["path"] != expected or not re.fullmatch(r"[0-9a-f]{40}",record["blobSha1"])
               for record,expected in zip(records,paths)):
            raise ValueError("Unbound astronomical translation file: " + code)
        planets = {}
        for english in ("Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn"):
            labels = [record["planetLabels"].get(english) for record in records]
            if not all(labels) or labels[0]["text"] != labels[1]["text"]:
                continue
            text = labels[0]["text"]
            if not text.strip() or not all(label["locator"] for label in labels):
                continue
            evidence = [{"repo":repo, "blobSha1":record["blobSha1"], "path":record["path"], "locator":label["locator"]}
                        for (repo,_),record,label in zip(catalogues,records,labels)]
            planets[english] = {"text":text, "evidence":evidence}
        selected[code] = planets
    return selected


def astronomical_additions(code, units, identities, grant, prior, selected, rows, rejected, catalogues, valid):
    planets = catalogues.get(code,{})
    additions = {}
    for uid in sorted(grant - selected.keys()):
        if not uid.startswith("royal.term.") or uid not in identities or identities[uid][0] != "graha":
            continue
        source = units[uid]
        label = planets.get(source["source"])
        if not label:
            continue
        text = label["text"]
        # Both independent astronomy applications explicitly translate this same named body.
        # An unchanged Roman spelling remains a factual display label, distinct from translated text.
        retained = text == source["source"]
        failure = valid(source,text)
        if failure and not (failure == "UNCHANGED_SOURCE" and retained):
            continue
        if uid in rejected and uid in rows and key(rows[uid]["text"]) == key(text):
            continue
        other_identities = {identities[k][1] for k,v in (prior | selected | additions).items()
                            if k in identities and identities[k][0] == "graha" and key(v["text"]) == key(text)}
        if other_identities - {source["source"]}:
            continue
        additions[uid] = {"text":text, "sourceSha256":source["sourceSha256"], "origin":"ATTESTED_ASTRONOMICAL_DISPLAY",
                          "reviewStatus":"RETAINED_DISPLAY_TERM" if retained else "DRAFT_NATIVE_REVIEW_REQUIRED",
                          "lexicalEvidence":label["evidence"]}
    return additions
