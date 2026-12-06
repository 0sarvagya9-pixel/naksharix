"""Source-bound contextual inference for private drafts only.
The pinned worker still validates every original source and all protected tokens.
Context is an inference input, never part of the returned localized title.
"""
import argparse, base64, hashlib, importlib.util, json, re, sys, unicodedata, zlib
from pathlib import Path
ROOT=Path.cwd().resolve()

def require(value,code):
    if not value: raise ValueError(code)

def load_module(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    return mod

def unwrap(text):
    if not isinstance(text,str): return None
    # Only an exact, single bracketed result is allowed; no inferred stripping of prose.
    text=unicodedata.normalize('NFC',text).translate(str.maketrans({'［':'[','］':']','【':'[','】':']'}))
    if text.count('[')!=1 or text.count(']')!=1:return None
    match=re.search(r'\[([^\[\]\n\r]+)\]',text)
    if not match:return None
    out=match[1].strip()
    if not out or not any(c.isalpha() for c in out):return None
    return out

def contextual_prompt(raw,descriptor):
    require(isinstance(raw,str) and '[' not in raw and ']' not in raw and descriptor.isascii(), 'CONTEXT_INPUT_INVALID')
    return descriptor+': ['+raw+']'

def identity_guard(unit,value,context,code,zodiac_packs):
    if not value:return False
    if context!='zodiac':return True
    # Exact public zodiac packs are stronger than a generic model inference.
    # If a locale has a public sign label, do not accept a different one.
    sign=unit['source'].lower()
    pack=zodiac_packs.get(code,{})
    expected=pack.get(sign)
    if expected:
        return value.strip().casefold()==expected.strip().casefold()
    # Without an attested label, do not admit a model answer that is another English sign.
    signs={'aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'}
    return value.strip().casefold() not in signs-{sign}

def prepare_mappings(policy,phase,corpus,base):
    row=policy['grantMasks'][phase];mask=zlib.decompress(base64.b64decode(row['maskZlibB64'],validate=True))
    require(hashlib.sha256(mask).hexdigest()==row['maskSha256'] and len(mask)==(len(corpus['units'])+7)//8,'MASK_CHANGED')
    indexes=[i for i in range(len(corpus['units'])) if mask[i//8]&(1<<(i%8))];require(len(indexes)==row['count'],'MASK_COUNT')
    mapping={}; units={};masked_groups={}
    for i in indexes:
        u=corpus['units'][i];kind=policy['contextByIndex'][str(i)];desc=policy['contextLabels'][kind];raw=u['source'];require(raw not in mapping,'DUPLICATE_SOURCE_CONTEXT');units[u['id']]=(u,kind)
        mapping[raw]=(u,kind,desc)
        masked=base.mask_protected(raw)
        if masked and masked[0]!=raw:
            masked_groups.setdefault(masked[0],[]).append((u,kind,desc))
    for raw,group in masked_groups.items():
        # A number-shielded template can be shared by 2/3/4 Mukhi items only
        # within the same contextual category. Original token restoration and
        # source validation remain mandatory in the pinned adapter.
        if raw not in mapping and len({v[1] for v in group})==1 and group[0][1]!='zodiac':mapping[raw]=group[0]
    return mapping,units

def run(argv):
    p=argparse.ArgumentParser();p.add_argument('--policy',required=True);p.add_argument('--phase',required=True);p.add_argument('--locale',required=True);p.add_argument('--engine',choices=('madlad','indic'),required=True);p.add_argument('args',nargs=argparse.REMAINDER);a=p.parse_args(argv)
    args=a.args[1:] if a.args and a.args[0]=='--' else a.args
    policy=json.loads(Path(a.policy).read_text());row=policy['grantMasks'][a.phase]
    require(row['locale']==a.locale and row['engine']==a.engine and policy['releaseAuthorized'] is False,'GRANT_IDENTITY')
    corpus=json.loads(Path(args[args.index('--corpus')+1]).read_text()); require(corpus['corpusSha256']==policy['sourceCorpusSha256'],'CORPUS_CHANGED')
    mod=load_module('contextual_worker',ROOT/('scripts/localization-offline-mt.py' if a.engine=='madlad' else 'scripts/localization-indic-recovery.py'));base=mod if a.engine=='madlad' else mod.base
    mapping,units=prepare_mappings(policy,a.phase,corpus,base)
    zodiac=json.loads((ROOT/'lib/localization/zodiac-language-packs.json').read_text())['packs']
    # Treat context/marker failures as actual rejection, not unmodified fallback.
    def extract(raw,translated):
        u,kind,_=mapping[raw];value=unwrap(translated)
        if value is None or not identity_guard(u,value,kind,a.locale,zodiac):return None
        return value
    if a.engine=='madlad':
        original=mod.infer_texts
        def contextual_infer(prompts,tok,translator):
            parsed=[s.split(' ',1) for s in prompts];require(all(len(x)==2 for x in parsed),'UNGRANTED_CONTEXT_PROMPT')
            eligible=[(i,tag,raw) for i,(tag,raw) in enumerate(parsed) if raw in mapping]
            values=original([tag+' '+contextual_prompt(raw,mapping[raw][2]) for _,tag,raw in eligible],tok,translator) if eligible else []
            require(len(values)==len(eligible),'MODEL_COUNT_CHANGED')
            result=[(None,'CONTEXT_BOUNDARY_OR_IDENTITY_REJECTED')]*len(parsed)
            for (i,_,raw),(value,error) in zip(eligible,values):
                v=extract(raw,value) if not error else None
                result[i]=(v,error or (None if v is not None else 'CONTEXT_BOUNDARY_OR_IDENTITY_REJECTED'))
            return result
        mod.infer_texts=contextual_infer
    else:
        original=mod.recover_batch
        def contextual_recover(translate,pending,code,tag,deadline):
            def guarded(texts,*,tgt):
                eligible=[(i,raw) for i,raw in enumerate(texts) if raw in mapping]
                values=translate([contextual_prompt(raw,mapping[raw][2]) for _,raw in eligible],tgt=tgt) if eligible else []
                require(isinstance(values,(list,tuple)) and len(values)==len(eligible),'MODEL_COUNT_CHANGED')
                result=[None]*len(texts)
                for (i,raw),val in zip(eligible,values):result[i]=extract(raw,val)
                return result
            return original(guarded,pending,code,tag,deadline)
        mod.recover_batch=contextual_recover
    sys.argv=[str(mod.__file__),*args]
    mod.main()

def self_test():
    for s,v in [('Product: [Bracelet en améthyste]','Bracelet en améthyste'),('商品：［紫水晶手链］','紫水晶手链'),('पर्व: 【होली】','होली'),('no markers',None),('[one] [two]',None),('[[one]]',None),('[123]',None),('[one\ntwo]',None),('[]',None),('] [one]',None)]:assert unwrap(s)==v,(s,unwrap(s))
    assert contextual_prompt('Cancer','Zodiac sign in astrology')=='Zodiac sign in astrology: [Cancer]'
    assert identity_guard({'source':'Cancer'},'Cancer','zodiac','fr',{'fr':{'cancer':'Cancer'}})
    assert not identity_guard({'source':'Cancer'},'Gémeaux','zodiac','fr',{'fr':{'cancer':'Cancer'}})
    assert not identity_guard({'source':'Cancer'},'Gemini','zodiac','xx',{})
    assert identity_guard({'source':'Amethyst Bracelet'},'Bracelet en améthyste','product','fr',{})
    print('CONTEXT_ADAPTER_CONTRACT_PASS: marker, identity and exact scope controls; no model or native acceptance claimed')

if __name__=='__main__':
    if sys.argv[1:]==['--self-test']:self_test()
    else:run(sys.argv[1:])
