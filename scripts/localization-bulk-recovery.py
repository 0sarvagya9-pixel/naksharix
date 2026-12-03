"""Source-bound, draft-only recovery after corpus reconciliation.

Every editorial decision is bound to the exact source and known competing
variants. Unexamined competitors remain held. No review receipt or production
eligibility is manufactured. Exact-memory reuse never crosses locales.
"""
import collections
import hashlib
import json
import re
import unicodedata
from pathlib import Path

DATA = Path(__file__).with_name('localization-hinglish-bulk-20261202.json')
SAFE_LABELS = frozenset(('Email','Phone','Name','Payment','Paid','Unpaid','Pending','Refunded','Rejected','Cancelled','Canceled','Completed','In progress','Payment pending','Payment status','Report status','Delivery status','Birth details','Date of Birth','Time of Birth','Status','Total','Amount','Language','User','Admin','Account','Consultations','Panchang','Horoscope','Kundli','Nakshatra','Tithi','Numerology','Tarot','Puja','Kundli Matching','Privacy Policy','Refund Policy','Daily Horoscope','Premium Astrology Reports','Spiritual Catalogue'))
AMBIGUOUS = frozenset(('Cancer','Virgo','Libra','Leo','Aries','Taurus','Gemini','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces','Block','Save','Saving…','Free','Reading','Charge','Lead','Guide','Order','Current','Present','Past','General','Reference'))

def sha(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()

def load_editorial(path=DATA):
    payload=json.loads(Path(path).read_text(encoding='utf-8'))
    if (payload.get('schemaVersion') != 1 or payload.get('locale') != 'hinglish'
            or payload.get('releaseAuthorized') is not False
            or payload.get('independentNativeReview') is not False
            or payload.get('status') != 'EDITORIAL_DRAFT_NOT_NATIVE_CERTIFICATION'):
        raise ValueError('Invalid draft editorial evidence header')
    records=payload.get('records')
    if not isinstance(records,list) or len({r.get('id') for r in records}) != len(records):
        raise ValueError('Invalid or duplicate editorial record')
    for row in records:
        if (not isinstance(row.get('text'),str) or not row['text'].strip()
                or sha(row['text']) != row.get('textSha256')
                or not re.fullmatch(r'[0-9a-f]{64}',row.get('sourceSha256',''))
                or row.get('kind') not in ('EDITORIAL_TRANSLATION','RETAINED_DISPLAY_TERM')
                or not isinstance(row.get('observedVariants'),list)
                or not all(isinstance(v,str) for v in row['observedVariants'])):
            raise ValueError('Invalid editorial record '+str(row.get('id')))
    return payload

def apply_hinglish_editorial(code, units, entries, conflicts, mt, payload):
    counts=collections.Counter()
    if code != 'hinglish':
        return counts
    for row in payload['records']:
        uid=row['id']; unit=units.get(uid); text=row['text']
        if not unit or unit['sourceSha256']!=row['sourceSha256'] or sha(unit['source'])!=row['sourceSha256']:
            counts['staleOrMissingSource']+=1;continue
        if row['kind']=='RETAINED_DISPLAY_TERM':
            # Exact, individually authored Roman-Hindi loanwords, names and
            # product marks are display terms, not newly translated strings.
            if text!=unit['source'] or re.search(r'[\u0900-\u097f]',text):
                raise ValueError('Non-exact or non-Roman display term '+uid)
        elif mt.valid(unit,text,code) is not None:
            raise ValueError('Editorial translation failed source validator '+uid+': '+str(mt.valid(unit,text,code)))
        if not mt.protected_tokens_match(unit,text) or re.search(r'[\u0900-\u097f]',text):
            raise ValueError('Editorial token/script mismatch '+uid)
        old=entries.get(uid); dispute=conflicts.get(uid); allowed=set(row['observedVariants'])|{text}
        if old and (old.get('sourceSha256')!=unit['sourceSha256'] or old.get('text') not in allowed):
            counts['unexaminedVariantsHeld']+=1;continue
        if dispute and (dispute.get('sourceSha256')!=unit['sourceSha256']
                        or not set(dispute.get('candidates',[])).issubset(allowed)):
            counts['unexaminedVariantsHeld']+=1;continue
        if not old:counts['missingFilled']+=1
        elif old.get('text')!=text:counts['existingCorrected']+=1
        if dispute:counts['knownDisputesAdjudicated']+=1
        if old and old.get('reviewStatus')=='IMMUTABLE_SOURCE_LITERAL' and text==unit['source']:
            continue
        entries[uid]={'sourceSha256':unit['sourceSha256'],'text':text,
                      'reviewStatus':'RETAINED_DISPLAY_TERM' if row['kind']=='RETAINED_DISPLAY_TERM' else 'DRAFT_NATIVE_REVIEW_REQUIRED',
                      'editorialEvidence':'artifact-15594978165/source-15589628624'}
        conflicts.pop(uid,None)
        counts['retainedDisplayTerms' if row['kind']=='RETAINED_DISPLAY_TERM' else 'editorialTranslations']+=1
    return counts

def domain(unit):
    return unit['id'].split('.')[0]

def safe_context(target, donor):
    source=target['source']
    if source in AMBIGUOUS or target['id'].startswith('zodiac.') or donor['id'].startswith('zodiac.'):
        return False
    return source in SAFE_LABELS or len(source.split())>=5 or (len(source.split())>=2 and domain(target)==domain(donor))

def recover_exact_memory(code, units, entries, conflicts, mt):
    if code=='en':return 0
    groups=collections.defaultdict(list)
    for unit in units.values():groups[unit['sourceSha256']].append(unit)
    recovered=0
    for group in groups.values():
        if len(group)<2 or any(u['id'] in conflicts for u in group):continue
        donors=[]
        for unit in group:
            row=entries.get(unit['id'])
            if not row:continue
            if row.get('sourceSha256')!=unit['sourceSha256'] or mt.valid(unit,row.get('text'),code) is not None:
                # An uncertain donor must not be propagated, even when another
                # entry for the same text happens to validate.
                donors=[];break
            donors.append((unit,row['text']))
        if not donors or len({t for _,t in donors})!=1:continue
        text=donors[0][1]
        for target in group:
            uid=target['id']
            if uid in entries or not any(safe_context(target,u) for u,_ in donors) or mt.valid(target,text,code):continue
            entries[uid]={'sourceSha256':target['sourceSha256'],'text':text,'reviewStatus':'DRAFT_NATIVE_REVIEW_REQUIRED','exactMemoryDonor':next(u['id'] for u,_ in donors if safe_context(target,u))}
            recovered+=1
    return recovered

def recover_royal_named_terms(code, units, entries, conflicts, mt):
    """Share named zodiac and lunar-mansion terms only with the Royal term dictionary."""
    if code == "en":
        return 0
    donors = collections.defaultdict(list)
    for uid, unit in units.items():
        if re.fullmatch(r"zodiac\.[a-z]+|mobile\.shell\.star[0-9]+", uid):
            donors[unit["sourceSha256"]].append(unit)
    filled = 0
    for uid, target in units.items():
        if not uid.startswith("royal.term.") or uid in entries or uid in conflicts:
            continue
        sources = donors.get(target["sourceSha256"], [])
        if len(sources) != 1:
            continue
        source = sources[0]
        donor_id = source["id"]
        row = entries.get(donor_id)
        if (donor_id in conflicts or not row or source["source"] != target["source"]
                or row.get("sourceSha256") != target["sourceSha256"] or row.get("origin") == "CANONICAL_SOURCE_PLACEHOLDER"):
            continue
        value = row.get("text")
        if mt.valid(source, value, code):
            continue
        status = mt.valid(target, value, code)
        shared_sign = (status == "UNCHANGED_SOURCE" and value == source["source"] and donor_id.startswith("zodiac."))
        if status and not shared_sign:
            continue
        entries[uid] = {"sourceSha256": target["sourceSha256"], "text": value, "exactMemoryDonor": donor_id,
                        "reviewStatus": "RETAINED_DISPLAY_TERM" if shared_sign else "DRAFT_NATIVE_REVIEW_REQUIRED"}
        filled += 1
    return filled


def recover_historical_exact(code, units, entries, conflicts, historical_packs, mt):
    # Old sources are admissible only on identical stable unit ID and digest.
    # No old alternative can overwrite a current entry or resolve a dispute.
    candidates=collections.defaultdict(set);blocked=set(conflicts)
    for pack in historical_packs:
        if pack.get('locale')!=code or pack.get('releaseAuthorized') is not False:raise ValueError('Historical pack scope mismatch')
        for uid,dispute in pack.get('conflicts',{}).items():
            unit=units.get(uid)
            if unit and isinstance(dispute,dict) and dispute.get('sourceSha256')==unit['sourceSha256']:blocked.add(uid)
        for uid,row in pack.get('entries',{}).items():
            unit=units.get(uid)
            if uid in entries or not unit or not isinstance(row,dict) or row.get('sourceSha256')!=unit['sourceSha256']:continue
            if mt.valid(unit,row.get('text'),code) is None:candidates[uid].add(row['text'])
            else:blocked.add(uid)
    filled=0
    for uid,values in candidates.items():
        if uid in blocked or len(values)!=1:continue
        entries[uid]={'sourceSha256':units[uid]['sourceSha256'],'text':next(iter(values)),'reviewStatus':'DRAFT_NATIVE_REVIEW_REQUIRED','historicalRecovery':'EXACT_ID_AND_SOURCE_SHA256'};filled+=1
    return filled

def self_test(mt,payload):
    def unit(uid,source):return {'id':uid,'source':source,'sourceSha256':sha(source)}
    # Exact-source binding and unknown competing text fail closed.
    sample=unit('account.sample','Payment pending')
    row={'id':sample['id'],'sourceSha256':sample['sourceSha256'],'text':'Payment abhi baaki hai','textSha256':sha('Payment abhi baaki hai'),'kind':'EDITORIAL_TRANSLATION','observedVariants':['Bhugtan baaki hai']}
    p={'records':[row]};u={sample['id']:sample};e={};c={}
    assert apply_hinglish_editorial('hinglish',u,e,c,mt,p)['missingFilled']==1
    assert apply_hinglish_editorial('hinglish',u,e,c,mt,p)['missingFilled']==0
    unknown={sample['id']:{'sourceSha256':sample['sourceSha256'],'text':'Unknown competing text'}}
    assert apply_hinglish_editorial('hinglish',u,unknown,{},mt,p)['unexaminedVariantsHeld']==1
    assert unknown[sample['id']]['text']=='Unknown competing text'
    stale=unit(sample['id'],'Payment completed');assert apply_hinglish_editorial('hinglish',{sample['id']:stale},{},{},mt,p)['staleOrMissingSource']==1
    bad={sample['id']:{'sourceSha256':sample['sourceSha256'],'candidates':['Unexamined competitor']}};e={}
    assert apply_hinglish_editorial('hinglish',u,e,bad,mt,p)['unexaminedVariantsHeld']==1 and not e and bad
    assert not apply_hinglish_editorial('fr',u,{}, {},mt,p)
    a=unit('admin.a','Payment pending');b=unit('account.b','Payment pending');units={x['id']:x for x in (a,b)}
    e={a['id']:{'text':'Paiement en attente','sourceSha256':a['sourceSha256']}}
    assert recover_exact_memory('fr',units,e,{},mt)==1 and b['id'] in e
    e.pop(b['id']); assert recover_exact_memory('fr',units,e,{b['id']:{}},mt)==0
    old={'locale':'fr','releaseAuthorized':False,'entries':{b['id']:{'text':'Paiement en attente','sourceSha256':b['sourceSha256']}}}
    assert recover_historical_exact('fr',units,e,{},[old],mt)==1
    e.pop(b['id']); old2={'locale':'fr','releaseAuthorized':False,'entries':{b['id']:{'text':'Paiement à effectuer','sourceSha256':b['sourceSha256']}}}
    assert recover_historical_exact('fr',units,e,{},[old,old2],mt)==0
    assert len(payload['records'])==806
    print('BULK_EDITORIAL_RECOVERY_PASS: exact binding, unknown competitors, retained literals, safe memory, replay')


# This second editorial batch binds decisions to the actual 3890-unit corpus
# and the completed 21-job archive. Never certify a locale or authorize release.
CURRENT_EDITORIAL_DATA = Path(__file__).with_name('localization-editorial-3890-20261202.json')
CURRENT_EDITORIAL_CORPUS = 'fde7cbe0aa87a9840a7e3b2b1b0f60a011e524a266573522045e1f7a3ecf6f2d'

def load_current_editorial(path=CURRENT_EDITORIAL_DATA):
    payload=json.loads(Path(path).read_text(encoding='utf-8'))
    if (payload.get('schemaVersion')!=1 or payload.get('status')!='PROJECT_EDITORIAL_DRAFT_NOT_NATIVE_CERTIFICATION'
            or payload.get('corpusSha256')!=CURRENT_EDITORIAL_CORPUS
            or payload.get('independentNativeReview') is not False or payload.get('releaseAuthorized') is not False):
        raise ValueError('Invalid current editorial evidence header')
    rows=payload.get('records')
    if not isinstance(rows,list) or len(rows)!=147 or len({(r.get('locale'),r.get('id')) for r in rows})!=len(rows):
        raise ValueError('Invalid current editorial records')
    for row in rows:
        if (row.get('locale') not in ('hi','hinglish') or row.get('kind') not in ('EDITORIAL_DRAFT','IMMUTABLE_SOURCE_LITERAL')
                or not isinstance(row.get('source'),str) or sha(row['source'])!=row.get('sourceSha256')
                or not isinstance(row.get('text'),str) or not row['text'].strip() or sha(row['text'])!=row.get('textSha256')
                or not isinstance(row.get('observedVariants'),list) or not all(isinstance(v,str) for v in row['observedVariants'])):
            raise ValueError('Invalid current editorial row '+str(row.get('id')))
    return payload

def apply_current_editorial(code, units, entries, conflicts, mt, payload, corpus_sha, prior=None):
    counts=collections.Counter()
    if corpus_sha!=payload['corpusSha256'] and prior is None:
        counts['staleCorpusHeld']+=1
        return counts
    for row in payload['records']:
        if code!=row['locale']:continue
        uid=row['id'];unit=units.get(uid);text=row['text']
        if corpus_sha != payload['corpusSha256']:
            selected = prior.get(uid, {})
            if (selected.get('sourceSha256') != row['sourceSha256'] or selected.get('text') != text
                    or selected.get('editorialEvidence') != 'artifact-15600388533/source-15596175925'):
                counts['staleCorpusHeld'] += 1
                continue
        if not unit or unit['sourceSha256']!=row['sourceSha256'] or unit['source']!=row['source']:
            counts['staleOrMissingSource']+=1;continue
        if not mt.protected_tokens_match(unit,text) or mt.quality_exclusion(unit,text,code):
            raise ValueError('Current editorial quality failure '+uid)
        err=mt.valid(unit,text,code)
        literal=row['kind']=='IMMUTABLE_SOURCE_LITERAL' and text==unit['source'] and text in ('Naksharix','Naksharix.')
        canonical=code=='hi' and (unit['source'],text) in (('Puja','पूजा'),('Panchang','पंचांग'))
        retained=code=='hinglish' and err=='UNCHANGED_SOURCE' and text.casefold()==unit['source'].casefold()
        if err and not (literal or canonical or retained):raise ValueError('Current editorial validation failure '+uid+': '+err)
        if code=='hinglish' and re.search(r'[\u0900-\u097f]',text):raise ValueError('Non-Roman current decision '+uid)
        old=entries.get(uid);dispute=conflicts.get(uid);allowed=set(row['observedVariants'])|{text}
        if old and (old.get('sourceSha256')!=unit['sourceSha256'] or old.get('text') not in allowed):
            counts['unexaminedVariantsHeld']+=1;continue
        if dispute and (dispute.get('sourceSha256')!=unit['sourceSha256'] or not set(dispute.get('candidates',[])).issubset(allowed)):
            counts['unexaminedVariantsHeld']+=1;continue
        if not old:counts['missingFilled']+=1
        elif old['text']!=text:counts['existingCorrected']+=1
        if dispute:counts['knownDisputesAdjudicated']+=1
        entries[uid]={'sourceSha256':unit['sourceSha256'],'text':text,
                      'reviewStatus':'IMMUTABLE_SOURCE_LITERAL' if literal else 'RETAINED_DISPLAY_TERM' if retained else 'DRAFT_NATIVE_REVIEW_REQUIRED',
                      'editorialEvidence':'artifact-15600388533/source-15596175925'}
        conflicts.pop(uid,None)
    return counts

def self_test_current_editorial(mt,payload):
    assert len(payload['records'])==147
    row=next(r for r in payload['records'] if r['locale']=='hi' and r['id']=='chat.customer.clear')
    unit={'id':row['id'],'source':row['source'],'sourceSha256':row['sourceSha256']}
    units={unit['id']:unit};p={**payload,'records':[row]};e={};c={}
    assert apply_current_editorial('hi',units,e,c,mt,p,CURRENT_EDITORIAL_CORPUS)['missingFilled']==1
    assert e[unit['id']]['text']==row['text']
    assert apply_current_editorial('hi',units,e,c,mt,p,CURRENT_EDITORIAL_CORPUS)['missingFilled']==0
    assert apply_current_editorial('hi',units,{},{},mt,p,'wrong')['staleCorpusHeld']==1
    prior={unit['id']:{'text':row['text'],'sourceSha256':unit['sourceSha256'],'editorialEvidence':'artifact-15600388533/source-15596175925'}}
    assert apply_current_editorial('hi',units,{},{},mt,p,'new-corpus',prior)['missingFilled']==1
    prior[unit['id']]['text']='a different selection'
    assert apply_current_editorial('hi',units,{},{},mt,p,'new-corpus',prior)['staleCorpusHeld']==1
    e={};c={unit['id']:{'sourceSha256':unit['sourceSha256'],'candidates':['Unexamined']}}
    assert apply_current_editorial('hi',units,e,c,mt,p,CURRENT_EDITORIAL_CORPUS)['unexaminedVariantsHeld']==1 and not e and c
    print('CURRENT_EDITORIAL_RECOVERY_PASS: exact corpus binding, source and variant guards, replay')
