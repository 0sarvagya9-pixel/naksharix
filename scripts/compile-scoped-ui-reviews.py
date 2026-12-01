"""Compile actual independent dictionary and checkout review receipts, preview only."""
import argparse
import copy
import hashlib
import importlib.util
import json
import re
import tempfile
from pathlib import Path

SPEC = importlib.util.spec_from_file_location('mt', Path(__file__).with_name('localization-offline-mt.py'))
mt = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(mt)
DEFERRED = {'tcy','kfa','grt','trp'}
LEGACY = {'en','hi','hinglish'}
KINDS = {'NATIVE_DICTIONARY_COPY_REVIEW': 'dictionary', 'NATIVE_CHECKOUT_COPY_REVIEW': 'checkout'}
SOURCES = {'dictionary': ['lib/i18n.ts','lib/i18n-safe-overrides.ts'], 'checkout': ['lib/shop/checkout-copy.ts']}
PROHIBITED_KEYS = {'__proto__','constructor','prototype'}

def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()

def compile_reviews(corpus, registry, root, receipts):
    units=corpus['units']
    if corpus.get('schemaVersion')!=1 or mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(',',':')))!=corpus.get('corpusSha256'):
        raise ValueError('Invalid corpus digest')
    scope={r['code'] for r in registry}-DEFERRED
    if scope!=set(corpus.get('targetLocales',[])):
        raise ValueError('Scope mismatch')
    root=Path(root)
    hashes={path:digest(root/path) for paths in SOURCES.values() for path in paths}
    if any(corpus.get('sourceHashes',{}).get(p)!=h for p,h in hashes.items()):
        raise ValueError('Source files changed; regenerate corpus and review receipts')
    index={}
    for u in units:
        uid=u['id']
        if uid in index or mt.sha_text(u['source'])!=u['sourceSha256']:
            raise ValueError('Duplicate or stale source unit')
        index[uid]=u
    packs={k:{} for k in SOURCES}; provenance={k:[] for k in SOURCES}
    folder=Path(receipts).resolve()
    for file in sorted(folder.glob('*.json')):
        if file.is_symlink() or file.resolve().parent!=folder:
            raise ValueError('Invalid receipt path')
        r=mt.read(file)
        if r.get('purpose') not in KINDS:
            continue
        kind=KINDS[r['purpose']]; code=r.get('locale')
        if r.get('schemaVersion')!=1 or code not in scope-LEGACY or r.get('corpusSha256')!=corpus['corpusSha256'] or r.get('independentReview') is not True or not all(isinstance(r.get(k),str) and r[k].strip() for k in ('reviewer','reviewBasis')):
            raise ValueError('Invalid independent review receipt')
        if not isinstance(r.get('entries'),list) or not r['entries']:
            raise ValueError('Empty review receipt')
        pack=packs[kind].setdefault(code,{})
        for e in r['entries']:
            uid=e.get('id'); u=index.get(uid); value=e.get('text')
            if not u or not uid.startswith(kind+'.') or e.get('decision')!='APPROVED' or e.get('sourceSha256')!=u['sourceSha256'] or not isinstance(value,str) or e.get('textSha256')!=mt.sha_text(value):
                raise ValueError('Unapproved or stale review entry')
            key=uid.split('.',1)[1]
            expected_ref=SOURCES[kind][0]+'#'+key
            if not re.fullmatch(r'[A-Za-z0-9_]+',key) or key in PROHIBITED_KEYS or u.get('sourceRef')!=expected_ref or key in pack:
                raise ValueError('Invalid or duplicate reviewed key '+key)
            reason=mt.valid(u,value,code)
            if reason:
                raise ValueError('Reviewed entry failed '+reason)
            pack[key]={'source':u['source'],'text':value}
        provenance[kind].append({'locale':code,'receiptSha256':digest(file),'entries':len(r['entries'])})
    checkout_keys={uid.split('.',1)[1] for uid in index if uid.startswith('checkout.')}
    outputs={}
    for kind in SOURCES:
        # Never mix incomplete reviewed transaction terms with another language.
        full={code:pack for code,pack in packs[kind].items() if kind!='checkout' or set(pack)==checkout_keys}
        outputs[kind]={'schemaVersion':1,'status':'REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY' if full else 'NO_REVIEW_RECEIPTS','releaseAuthorized':False,'corpusSha256':corpus['corpusSha256'],'sourceHashes':{p:hashes[p] for p in SOURCES[kind]},'packs':full,'receipts':provenance[kind],'withheldIncompleteLocales':sorted(set(packs[kind])-set(full))}
    return outputs

def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp); r=p/'receipts';r.mkdir()
        hashes={}
        for paths in SOURCES.values():
            for name in paths:
                f=p/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_text('fixture',encoding='utf8');hashes[name]=digest(f)
        def unit(kind,key,source):
            return {'id':kind+'.'+key,'source':source,'sourceSha256':mt.sha_text(source),'sourceRef':SOURCES[kind][0]+'#'+key}
        units=[unit('dictionary','navHome','Home'),unit('checkout','total','Total 500 INR'),unit('checkout','shipping','Shipping')]
        c={'schemaVersion':1,'units':units,'corpusSha256':mt.sha_text(json.dumps(units,ensure_ascii=False,separators=(',',':'))),'targetLocales':['fr','en'],'sourceHashes':hashes}
        reg=[{'code':'fr'},{'code':'en'},{'code':'tcy'}]
        assert all(not x['packs'] for x in compile_reviews(c,reg,p,r).values())
        def receipt(kind,rows):
            return {'schemaVersion':1,'purpose':kind,'locale':'fr','corpusSha256':c['corpusSha256'],'independentReview':True,'reviewer':'Synthetic test only','reviewBasis':'Synthetic test only','entries':[{'id':u['id'],'sourceSha256':u['sourceSha256'],'text':text,'textSha256':mt.sha_text(text),'decision':'APPROVED'} for u,text in rows]}
        d=receipt('NATIVE_DICTIONARY_COPY_REVIEW',[(units[0],'Accueil')]); k=receipt('NATIVE_CHECKOUT_COPY_REVIEW',[(units[1],'Total de 500 INR')]);mt.write(r/'d.json',d);mt.write(r/'k.json',k)
        out=compile_reviews(c,reg,p,r);assert out['dictionary']['packs']['fr']['navHome']['text']=='Accueil';assert not out['checkout']['packs'];assert out['checkout']['withheldIncompleteLocales']==['fr']
        k=receipt('NATIVE_CHECKOUT_COPY_REVIEW',[(units[1],'Total de 500 INR'),(units[2],'Livraison')]);mt.write(r/'k.json',k)
        out=compile_reviews(c,reg,p,r);assert len(out['checkout']['packs']['fr'])==2;assert out['checkout']['releaseAuthorized'] is False
        for field,value in [('locale','tcy'),('locale','en'),('independentReview',False),('corpusSha256','stale'),('reviewer','')]:
            bad=copy.deepcopy(d);bad[field]=value;mt.write(r/'d.json',bad)
            try:compile_reviews(c,reg,p,r)
            except ValueError:pass
            else:raise AssertionError('Invalid receipt accepted '+field)
        mt.write(r/'d.json',d)
        bad=copy.deepcopy(k);bad['entries'][0]['text']='Total de 50 INR';bad['entries'][0]['textSha256']=mt.sha_text(bad['entries'][0]['text']);mt.write(r/'k.json',bad)
        try:compile_reviews(c,reg,p,r)
        except ValueError:pass
        else:raise AssertionError('Changed amount accepted')
        mt.write(r/'k.json',k);(p/'lib/i18n.ts').write_text('changed')
        try:compile_reviews(c,reg,p,r)
        except ValueError:pass
        else:raise AssertionError('Stale source accepted')
    print('SCOPED_UI_REVIEW_COMPILER_PASS 13/13 (synthetic evidence only)')

def main():
    p=argparse.ArgumentParser();p.add_argument('--self-test',action='store_true');p.add_argument('--corpus');p.add_argument('--registry');p.add_argument('--receipts');p.add_argument('--root',default='.');p.add_argument('--out-dir')
    a=p.parse_args()
    if a.self_test:self_test();return
    if not all([a.corpus,a.registry,a.receipts,a.out_dir]) or not Path(a.receipts).is_dir():p.error('Corpus, registry, receipt directory and output required')
    out=compile_reviews(mt.read(a.corpus),mt.read(a.registry),a.root,a.receipts)
    for kind,data in out.items():mt.write(Path(a.out_dir)/('reviewed-'+kind+'.json'),data)
    print(json.dumps({k:{'locales':len(v['packs']),'entries':sum(len(x) for x in v['packs'].values()),'releaseAuthorized':False} for k,v in out.items()}))
if __name__=='__main__':main()
