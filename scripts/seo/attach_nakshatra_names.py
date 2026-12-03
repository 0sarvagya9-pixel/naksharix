"""Bind exact, corroborated lunar mansion names to the existing noindex guides in protected search."""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import sqlite3
import unicodedata

from export_preview_answers import digest, render, term_digest
from keyword_inventory import normal_form

DDL = '''CREATE TABLE IF NOT EXISTS nakshatra_search_name (
 inventory_id TEXT NOT NULL, locale TEXT NOT NULL, topic TEXT NOT NULL, normalized TEXT NOT NULL,
 display_text TEXT NOT NULL, english TEXT NOT NULL, path TEXT NOT NULL, entity TEXT NOT NULL,
 evidence TEXT NOT NULL, new_local_observation INTEGER NOT NULL, corpus_sha256 TEXT NOT NULL,
 locale_receipt_sha256 TEXT NOT NULL, external_receipt_sha256 TEXT NOT NULL,
 PRIMARY KEY(inventory_id,locale,normalized),
 FOREIGN KEY(inventory_id,locale) REFERENCES locale(inventory_id,code),
 FOREIGN KEY(inventory_id,topic) REFERENCES topic(inventory_id,id));'''


def load(path):
    return json.loads(path.read_bytes())


def format_ok(text):
    return len(text) <= 100 and sum(c.isalpha() for c in text) >= 2 and not any(ord(c) < 32 for c in text)


def folded_latin(text):
    # Use only for an already attested proper name written in the Latin script.
    # No translation, phonetic substitutions or script conversion are performed.
    if not all('LATIN' in unicodedata.name(c, '') for c in text if c.isalpha()):
        return None
    return normal_form(''.join(c for c in unicodedata.normalize('NFD', text) if not unicodedata.combining(c)))


def attach(db, inventory, corpus_file, packs, editorial_file):
    corpus = load(corpus_file)
    corpus_sha = corpus['corpusSha256']
    sequence = corpus['units']
    if digest(json.dumps(sequence, ensure_ascii=False, separators=(',', ':'))) != corpus_sha:
        raise ValueError('Unverified source unit corpus')
    units = {u['id']:u for u in sequence}
    royal = {u['source']:u['id'] for u in sequence if u['id'].startswith('royal.term.')}
    editorial = load(editorial_file)
    if editorial['corpusSha256'] != corpus_sha or editorial['releaseAuthorized'] or editorial['nativeReviewPassed']:
        raise ValueError('Unverified Bengali reference packet')
    languages = [row[0] for row in db.execute('SELECT code FROM locale WHERE inventory_id=?',(inventory,))]
    topics = {t:(label,json.loads(a)) for t,label,a in db.execute("SELECT id,label,attributes FROM topic WHERE inventory_id=? AND kind='nakshatra'",(inventory,))}
    if len(topics) != 27 or {a['ordinal'] for _,a in topics.values()} != set(range(1,28)):
        raise ValueError('The 27 directory identities must exactly match the canonical order')
    pairs={}
    proper=defaultdict(set)
    for topic,(label,attributes) in topics.items():
        mobile = 'mobile.shell.star' + str(attributes['ordinal']-1)
        r = royal[label]
        if (units[mobile]['source']!=label or units[mobile]['sourceSha256']!=digest(label)
                or units[r]['sourceSha256']!=digest(label) or attributes['robots']!='noindex,follow'):
            raise ValueError('Source identity mismatch for '+topic)
        pairs[topic] = (mobile,r)
        for name in (label,attributes['hindi'],*attributes['names']):
            proper[topic].add(normal_form(name))
    values=list(db.execute('SELECT locale,topic,display_text,kind,external_entity,receipt_sha256 FROM external_entity_label WHERE inventory_id=?',(inventory,)))
    entity_for=defaultdict(set)
    collisions=defaultdict(set)
    for locale,topic,term,kind,entity,receipt in values:
        collisions[locale,term_digest(term)].add(topic)
        if topic in topics:
            entity_for[topic].add(entity)
            if kind=='canonical':proper[topic].add(normal_form(term))
    if any(len(entity_for[t])!=1 for t in topics) or len(set.union(*entity_for.values()))!=27:
        raise ValueError('Wikidata entity/guide mapping must be one to one')
    for locale,topic,term in db.execute('SELECT k.locale,c.topic,k.display_text FROM keyword k JOIN candidate c ON c.keyword_id=k.id AND c.inventory_id=k.inventory_id WHERE k.inventory_id=?',(inventory,)):
        collisions[locale,term_digest(term)].add(topic)
    for locale,topic,term in db.execute('SELECT locale,topic,draft_text FROM localization_draft_keyword WHERE inventory_id=?',(inventory,)):
        collisions[locale,term_digest(term)].add(topic)
    latin={t:{f for p in names if (f:=folded_latin(p))} for t,names in proper.items()}
    compact={t:{name.replace(' ','') for name in names} for t,names in proper.items()}
    qualifiers=defaultdict(set)
    for locale,topic,term,kind,_,_ in values:
        if topic not in topics or kind not in ('canonical','external_sitelink_title'):
            continue
        match=re.fullmatch(r'(.+?)\s*\(([^()]*)\)',term)
        if match:
            qualifiers[locale,normal_form(match.group(2))].add(topic)

    def supported_spelling(topic,term):
        n=normal_form(term)
        return (n in proper[topic] or n.replace(' ','') in compact[topic]
                or (folded_latin(term) is not None and folded_latin(term) in latin[topic]))

    def supported_alias(locale,topic,term):
        if supported_spelling(topic,term):
            return True
        n=normal_form(term)
        for suffix in ('nakshatra','lunar mansion'):
            if n.endswith(' '+suffix) and supported_spelling(topic,n[:-(len(suffix)+1)]):
                return True
        # Preserve a disambiguator that is independently attested for multiple
        # other lunar mansions in this exact language; never manufacture phrases.
        match=re.fullmatch(r'(.+?)\s*\(([^()]*)\)',term)
        return bool(match and len(qualifiers[locale,normal_form(match.group(2))]-{topic})>=2
                    and supported_spelling(topic,match.group(1)))
    corroborated=defaultdict(set)
    terms={}
    new=set()
    local_sha={}
    triage=Counter()
    external_sha={r[-1] for r in values}
    if len(external_sha)!=1:raise ValueError('Expected one retained Wikidata observation receipt')
    for locale,topic,term,kind,entity,receipt in values:
        if topic not in topics or not format_ok(term):continue
        norm=normal_form(term)
        if kind=='external_alias' and not supported_alias(locale,topic,term):
            triage['unconfirmed_alias_only_observations']+=1
            continue
        key=(locale,topic,norm)
        terms.setdefault(key,term)
        corroborated[key].add('wikidata_'+kind)
    for locale in languages:
        raw=(packs/(locale+'.json')).read_bytes();pack=json.loads(raw)
        if pack['locale']!=locale or pack['corpusSha256']!=corpus_sha or pack['releaseAuthorized']:
            raise ValueError('Invalid locale/source binding for '+locale)
        local_sha[locale]=sha256(raw).hexdigest()
        if locale=='en':continue
        for topic,(mobile,r) in pairs.items():
            label,attrs=topics[topic]
            if not any(pack['entries'].get(unit,{}).get('text') for unit in (mobile,r)):
                triage['missing_mobile_and_royal_units']+=1
                continue
            for unit in (mobile,r):
                selected=pack['entries'].get(unit,{})
                if selected.get('sourceSha256')==digest(label) and selected.get('text'):
                    collisions[locale,term_digest(selected['text'])].add(topic)
            if mobile in pack['conflicts'] or r in pack['conflicts']:
                triage['local_pairs_with_disputed_variant']+=1
                continue
            rows=[pack['entries'].get(i,{}) for i in (mobile,r)]
            good=[row.get('sourceSha256')==digest(label) and row.get('reviewStatus')=='DRAFT_NATIVE_REVIEW_REQUIRED' for row in rows]
            norm=[normal_form(row.get('text','')) for row in rows]
            agreement=all(good) and norm[0]==norm[1] and format_ok(rows[0]['text'])
            editorial_entry=editorial['entries'].get(r,{}) if locale=='bn' else {}
            native=bool(editorial_entry and good[1] and editorial_entry.get('sourceSha256')==digest(label)
                        and editorial_entry.get('ordinal')==attrs['ordinal'] and editorial_entry.get('sourceText')==label
                        and editorial_entry.get('text')==rows[1].get('text') and len(set(editorial_entry['references']))>=2
                        and set(editorial_entry['references'])<=set(editorial['references']))
            if not agreement and not native:
                triage['local_pair_unavailable_or_different']+=1
                continue
            term=rows[1]['text'];n=norm[1];key=(locale,topic,n)
            collisions[locale,term_digest(term)].add(topic)
            if n==normal_form(label):
                triage['unchanged_english_spelling_in_drafts']+=1
                continue
            if native:
                evidence='bengali_two_published_name_lists'
            elif supported_spelling(topic,term):
                evidence='mobile_and_royal_with_attested_proper_name'
            else:
                triage['paired_drafts_without_name_corroboration']+=1
                continue
            terms.setdefault(key,term);corroborated[key].add(evidence);new.add(key)
    saved=[]
    for (locale,topic,norm),term in sorted(terms.items()):
        if len(collisions[locale,term_digest(term)]-{topic}):
            triage['ambiguous_across_source_entities']+=1
            continue
        key=(locale,topic,norm);label,attrs=topics[topic]
        saved.append((inventory,locale,topic,norm,term,label,attrs['directoryPath'],next(iter(entity_for[topic])),
                      ','.join(sorted(corroborated[key])),int(key in new),corpus_sha,local_sha[locale],next(iter(external_sha))))
    db.execute(DDL)
    with db:
        db.execute('DELETE FROM nakshatra_search_name WHERE inventory_id=?',(inventory,))
        db.executemany('INSERT INTO nakshatra_search_name VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',saved)
        if db.execute('PRAGMA foreign_key_check').fetchone():raise ValueError('Unbound name evidence')
    return dict(sorted(triage.items()))


def bindings(db,inventory):
    examples=[dict(locale=l,term=v,heading=n,path=p,anchor='',answerSha256='') for l,v,n,p in db.execute(
        'SELECT locale,display_text,english,path FROM nakshatra_search_name WHERE inventory_id=? ORDER BY locale,normalized',(inventory,))]
    rows=sorted({(r['locale'],term_digest(r['term']),digest(r['path']+'\0'+r['heading'])) for r in examples})
    if len(rows)!=len(examples):raise ValueError('Colliding lookup hashes for a single locale')
    return rows,examples


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('database','coverage','corpus','packs','editorial','migration','revision'):p.add_argument(arg,type=Path)
    p.add_argument('--qa-fixtures',type=Path)
    p.add_argument('--previous-db',type=Path)
    p.add_argument('--previous-inventory')
    a=p.parse_args();cov=load(a.coverage);i=cov['inventory']
    with sqlite3.connect(a.database) as db:
        db.execute('PRAGMA foreign_keys=ON');triage=attach(db,i,a.corpus,a.packs,a.editorial);rows,examples=bindings(db,i)
        local,=db.execute('SELECT sum(new_local_observation) FROM nakshatra_search_name WHERE inventory_id=?',(i,)).fetchone()
    previous=None
    if a.previous_db:
        with sqlite3.connect(a.previous_db.resolve().as_uri()+'?mode=ro',uri=True) as previous_db:
            previous,_=bindings(previous_db,a.previous_inventory or i)
    gen,migration=render(rows,previous);a.migration.write_text(migration);a.revision.write_text(f'export const previewNakshatraRevision = "{gen}";\n')
    assessed=(cov['localesInScope']-1)*27-triage.get('missing_mobile_and_royal_units',0)
    cov['nakshatraNameEvidence']=dict(qualifiedProtectedNames=len(rows),locales=len({r[0] for r in rows}),guides=len({r[2] for r in rows}),
                                      nonemptyLocaleNamePairsAssessed=assessed,withheldLocalNamePairs=assessed-local,
                                      corroboratedLocaleNameObservations=local,editorialReceiptSha256=sha256(a.editorial.read_bytes()).hexdigest(),
                                      triage=triage,revision=gen)
    a.coverage.write_text(json.dumps(cov,ensure_ascii=False,indent=2)+'\n');print(json.dumps(cov['nakshatraNameEvidence']))
    if a.qa_fixtures:a.qa_fixtures.write_text(json.dumps({'revision':gen,'rows':examples},ensure_ascii=False))
