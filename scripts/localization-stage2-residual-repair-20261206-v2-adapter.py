"""Source-bound residual inference adapter; no validation relaxation or runtime admission.
Uses beam search, strict marker restoration and exact sentence-boundary recovery.
Only source text from a frozen public grant is processed. All outputs remain drafts.
"""
import argparse, base64, hashlib, importlib.util, json, re, sys, unicodedata, zlib
from pathlib import Path
ROOT=Path.cwd().resolve()

def require(x,msg):
    if not x: raise ValueError(msg)

def load_module(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod

def unwrap(s):
    if not isinstance(s,str):return None
    s=unicodedata.normalize('NFC',s).translate(str.maketrans({'［':'[','］':']','【':'[','】':']'}))
    if s.count('[')!=1 or s.count(']')!=1:return None
    m=re.search(r'\[([^\[\]\n\r]+)\]',s)
    if not m:return None
    out=m[1].strip()
    return out if out and any(c.isalpha() for c in out) else None

# Distinct opaque numeric markers, each checked exactly once and in original order.
# No guessing of a token, a number, or a missing source segment.
def shield(source,protected):
    if any(c.isdigit() and ord(c)>127 for c in source):return None
    tokens=[];markers=[]
    def replace(m):
        tokens.append(m.group()); marker=str(987650000+len(tokens)*101)
        if marker in source:raise ValueError('marker collision')
        markers.append(marker);return marker
    try:raw=protected.sub(replace,source)
    except ValueError:return None
    return (raw,tokens,markers) if tokens else None

def unshield(value,tokens,markers):
    if not isinstance(value,str):return None
    spans=list(re.finditer(r'\d+',value));selected=[]
    for span in spans:
        try:digits=''.join(str(unicodedata.decimal(c)) for c in span.group())
        except ValueError:return None
        if digits in markers:selected.append((span,digits))
    if [m for _,m in selected]!=markers:return None
    for (span,_),token in reversed(list(zip(selected,tokens))):
        value=value[:span.start()]+token+value[span.end():]
    return value

# Limit segmentation to complete plain English sentence boundaries, never decimal,
# abbreviation, markup, protected placeholder, URLs, emails or a truncated fragment.
ABBREVIATION=re.compile(r'\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|No|Fig|vs|etc|e\.g|i\.e)\.$',re.I)
def segments(raw,protected):
    cuts=[];last=0
    spans=[m.span() for m in protected.finditer(raw)]
    for m in re.finditer(r'(?<=[.!?])\s+(?=[A-Z])',raw):
        if any(a<m.start()<b for a,b in spans) or ABBREVIATION.search(raw[:m.start()]):continue
        if raw[max(0,m.start()-3):m.start()].count('.')>1:continue
        part=raw[last:m.start()].strip()
        if len(part.split())<4:return None
        cuts.append(part);last=m.end()
    if not cuts:return None
    end=raw[last:].strip()
    if len(end.split())<4 or not re.search(r'[.!?]$',end):return None
    cuts.append(end)
    if len(cuts)>10:return None
    return cuts

def exact_repair(unit,raw,context,validate,translate,base):
    """Run a different bounded inference method, then require original source validation."""
    def valid(text):return isinstance(text,str) and validate(unit,text) is None
    def model(raw):
        result=translate(raw)
        return result if isinstance(result,str) and result.strip() else None
    def contextual(text):
        if '[' in text or ']' in text:return None
        a=unwrap(model(context+': ['+text+']'))
        if a is None:return None
        # A different wording supplies a second independent context check. An
        # unambiguous match is required; never accept a generic bare-name guess.
        b=unwrap(model('Name used for '+context.lower()+': ['+text+']'))
        return a if b is not None and a.strip()==b.strip() else None
    first=contextual(raw) if context else model(raw)
    if valid(first):return first
    mask=shield(raw,base.PROTECTED)
    if mask:
        s,tokens,markers=mask;v=contextual(s) if context else model(s)
        restored=unshield(v,tokens,markers)
        if valid(restored):return restored
    if context:return None
    parts=segments(raw,base.PROTECTED)
    if parts:
        out=[]
        for part in parts:
            u={'id':unit['id'],'source':part,'sourceSha256':hashlib.sha256(part.encode()).hexdigest()}
            text=model(part)
            # Segment validator uses source-specific protected-token equality;
            # complete result still passes unchanged original row validator.
            if not text or not base.protected_tokens_match(u,text) or base.ARTIFACT_NOISE.search(text):
                mask=shield(part,base.PROTECTED)
                if not mask:return None
                s,tokens,markers=mask;text=unshield(model(s),tokens,markers)
                if not text or not base.protected_tokens_match(u,text) or base.ARTIFACT_NOISE.search(text):return None
            if not any(c.isalpha() for c in text) or text.casefold()==part.casefold():return None
            out.append(text.strip())
        value=' '.join(out)
        if valid(value):return value
    return None

def prepare_mappings(policy,phase,corpus,base):
    row=policy['grantMasks'][phase];mask=zlib.decompress(base64.b64decode(row['maskZlibB64'],validate=True));require(len(mask)==(len(corpus['units'])+7)//8 and hashlib.sha256(mask).hexdigest()==row['maskSha256'],'MASK_CHANGED')
    indexes=[i for i in range(len(corpus['units'])) if mask[i//8]&(1<<(i%8))];require(len(indexes)==row['count'],'MASK_COUNT')
    mapping={};masked={}
    for i in indexes:
        u=corpus['units'][i];key=u['source'];cls=policy['contextByIndex'].get(str(i));desc=policy['contextLabels'].get(cls) if cls else None
        require(key not in mapping and (not cls or desc),'DUPLICATE_OR_UNKNOWN_CONTEXT')
        mapping[key]=(u,desc)
        m=base.mask_protected(key)
        if m:masked.setdefault(m[0],[]).append((u,desc))
    # Pinned original worker may call its legacy mask retry; process only an
    # exact, unambiguous original binding. Returning no result is fail closed.
    for key,rs in masked.items():
        if key not in mapping and len(rs)==1:mapping[key]=rs[0]
    return mapping

def run(argv):
    p=argparse.ArgumentParser();p.add_argument('--policy',required=True);p.add_argument('--phase',required=True);p.add_argument('--locale',required=True);p.add_argument('--engine',choices=('madlad','indic'),required=True);p.add_argument('args',nargs=argparse.REMAINDER);a=p.parse_args(argv)
    args=a.args[1:] if a.args and a.args[0]=='--' else a.args
    policy=json.loads(Path(a.policy).read_text());row=policy['grantMasks'][a.phase];require(row['locale']==a.locale and row['engine']==a.engine and policy['releaseAuthorized'] is False,'GRANT_IDENTITY')
    corpus=json.loads(Path(args[args.index('--corpus')+1]).read_text());require(corpus['corpusSha256']==policy['sourceCorpusSha256'],'CORPUS_CHANGED')
    mod=load_module('residual_worker',ROOT/('scripts/localization-offline-mt.py' if a.engine=='madlad' else 'scripts/localization-indic-recovery.py'));base=mod if a.engine=='madlad' else mod.base
    mapping=prepare_mappings(policy,a.phase,corpus,base)
    validator=mod.valid if a.engine=='madlad' else mod.validated
    if a.engine=='madlad':
        def stronger(prompts,tok,translator):
            results=[]
            for prompt in prompts:
                tag,raw=prompt.split(' ',1)
                if raw not in mapping:results.append((None,'UNGRANTED_REPAIR_PROMPT'));continue
                u,context=mapping[raw]
                # Legacy mask retry must never count a new raw source. The
                # original raw source was already tried with strict markers.
                if raw!=u['source']:results.append((None,'ORIGINAL_REPAIR_EXHAUSTED'));continue
                def translate(s):
                    tokens=tok.encode(tag+' '+s).tokens
                    if len(tokens)>384:return None
                    try:res=translator.translate_batch([tokens],beam_size=4,max_input_length=384,max_decoding_length=384,disable_unk=True)
                    except (ValueError,RuntimeError):return None
                    if len(res)!=1 or not res[0].hypotheses:return None
                    ids=[tok.token_to_id(t) for t in res[0].hypotheses[0]]
                    return None if None in ids else tok.decode(ids,skip_special_tokens=True).strip()
                result=exact_repair(u,raw,context,lambda unit,v:validator(unit,v,a.locale),translate,base)
                results.append((result,None if result is not None else 'RESIDUAL_REPAIR_REJECTED'))
            return results
        mod.infer_texts=stronger
    else:
        def stronger(translate,pending,code,tag,deadline):
            import time
            successes,failures={},{}
            for u in pending:
                if time.monotonic()>=deadline:failures[u['id']]='INFERENCE_BUDGET_EXHAUSTED';continue
                raw=u['source'];require(raw in mapping and mapping[raw][0]['id']==u['id'],'UNGRANTED_REPAIR_PROMPT');context=mapping[raw][1]
                def tr(s):
                    if time.monotonic()>=deadline:return None
                    try:v=translate([s],tgt=tag)
                    except (ValueError,RuntimeError):return None
                    return v[0] if isinstance(v,(list,tuple)) and len(v)==1 else None
                result=exact_repair(u,raw,context,lambda unit,v:validator(unit,v,code),tr,base)
                if result is None:failures[u['id']]='RESIDUAL_REPAIR_REJECTED'
                else:successes[u['id']]=result
            return successes,failures,0,0
        mod.recover_batch=stronger
    sys.argv=[str(mod.__file__),*args];mod.main()

def self_test():
    import types
    assert unwrap('Term: ［Titre］')=='Titre' and unwrap('[one] [two]') is None and unwrap('[]') is None
    protected=re.compile(r'\{[a-z]+\}|\bPDF\b|\d+')
    x=shield('Pay {amount} for 5 PDF',protected);assert len(x[1])==3 and unshield(x[0],x[1],x[2])=='Pay {amount} for 5 PDF'
    assert unshield(x[2][1]+' '+x[2][0]+' '+x[2][2],x[1],x[2]) is None
    assert unshield(x[0]+' '+x[2][0],x[1],x[2]) is None
    assert unshield(x[0].replace(x[2][1],''),x[1],x[2]) is None
    assert segments('The first complete sentence ends. The second full sentence ends.',protected)==['The first complete sentence ends.','The second full sentence ends.']
    assert segments('Dr. Smith has come here.',protected) is None
    assert segments('One two three.',protected) is None
    base=types.SimpleNamespace(PROTECTED=protected,ARTIFACT_NOISE=re.compile('BAD'),protected_tokens_match=lambda u,v:sorted(protected.findall(u['source']))==sorted(protected.findall(v)))
    u={'id':'sample','source':'Pay {amount} for 5 PDF'}
    def translate(s):return s.replace('Pay','Payer').replace(' for ',' pour ') if '987650' in s else 'bad'
    valid=lambda u,v:None if v and v.startswith('Payer') and base.protected_tokens_match(u,v) else 'invalid'
    assert exact_repair(u,u['source'],None,valid,translate,base)=='Payer {amount} pour 5 PDF'
    u={'id':'sample','source':'Report'};good=lambda u,v:None if v=='Rapport' else 'bad'
    assert exact_repair(u,'Report','Report title',good,lambda s:'[Rapport]',base)=='Rapport'
    assert exact_repair(u,'Report','Report title',good,lambda s:'[Rapport]' if s.startswith('Report title') else '[Rapports]',base) is None
    print('RESIDUAL_REPAIR_CONTRACT_PASS: marker, sentence, context consensus, fail-closed validation; no model or native acceptance asserted')

if __name__=='__main__':
    if sys.argv[1:]==['--self-test']:self_test()
    else:run(sys.argv[1:])
