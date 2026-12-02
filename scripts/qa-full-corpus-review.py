import copy, hashlib, json, subprocess, tempfile
from pathlib import Path
# Synthetic evidence-contract fixtures only; never real native approvals.
root=Path(__file__).resolve().parents[1]
script=root/'scripts/qualify-global-language.mjs'
scope=json.loads(subprocess.check_output(['node','--input-type=module','-e','import {inScopeLanguageRegistry} from "./lib/global-languages.mjs"; console.log(JSON.stringify(inScopeLanguageRegistry.map(x=>x.code)))'],cwd=root,text=True))
def sha(x): return hashlib.sha256(x.encode('utf-8') if isinstance(x,str) else x).hexdigest()
def js(x): return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def write(p,x): p.write_text(js(x),encoding='utf-8')
source='lib/global-languages.mjs'; source_hash=sha((root/source).read_bytes()); manifest=[{'path':source,'sha256':source_hash}]; md=sha(js(manifest))
inv={'schemaVersion':1,'sourceManifest':manifest,'sourceManifestSha256':md,'contentModules':[{'path':source}],'routes':[{'route':'/synthetic-fixture'}]}
units=[{'id':'fixture.home','source':'Home','sourceSha256':sha('Home')},{'id':'fixture.price','source':'Total 500 INR','sourceSha256':sha('Total 500 INR')}]
corpus={'schemaVersion':1,'units':units,'corpusSha256':sha(js(units)),'targetLocales':scope,'sourceHashes':{source:source_hash}}
pack={'schemaVersion':1,'locale':'fr','corpusSha256':corpus['corpusSha256'],'releaseAuthorized':False,'entries':{u['id']:{'sourceSha256':u['sourceSha256'],'text':v} for u,v in zip(units,['Accueil','Total de 500 INR'])},'missingIds':[],'conflicts':{}}
reviewer='SYNTHETIC QA FIXTURE ONLY — NOT REAL APPROVAL'
ids=['native-language-review','complete-ui-and-authored-content','dynamic-content-and-cms','kundli-horoscope-panchang-calculation-regression','forms-auth-account-admin','commerce-puja-consultation-payments','pdf-font-shaping-layout-render','report-content-and-delivery','transactional-email-notifications','ai-response-safety-language','seo-canonical-hreflang','mobile-accessibility-rtl','privacy-security-regression']
with tempfile.TemporaryDirectory() as t:
 d=Path(t);packs=d/'packs';receipts=d/'evidence';packs.mkdir();receipts.mkdir();write(d/'inventory.json',inv);write(d/'corpus.json',corpus)
 def fixture(p=pack, mutate=None, mutate_outer=None):
  pf=packs/'fr.json';write(pf,p)
  rev={'schemaVersion':1,'purpose':'NATIVE_FULL_CORPUS_REVIEW','locale':'fr','corpusSha256':corpus['corpusSha256'],'sourceManifestSha256':md,'packSha256':sha(pf.read_bytes()),'independentReview':True,'reviewer':reviewer,'reviewBasis':'Synthetic test only','entries':[{'id':u['id'],'sourceSha256':u['sourceSha256'],'textSha256':sha(pack['entries'][u['id']]['text']),'decision':'APPROVED'} for u in units]}
  if mutate: mutate(rev)
  checks=[]
  for id in ids:
   f=receipts/(id+'.json');write(f,rev if id==ids[0] else {'synthetic':True,'id':id})
   checks.append({'id':id,'status':'pass','reviewer':reviewer,'file':f.name,'sha256':sha(f.read_bytes())})
  outer={'locale':'fr','sourceManifestSha256':md,'modules':[{'path':source,'sha256':source_hash,'status':'reviewed'}],'routes':[{'route':'/synthetic-fixture','status':'reviewed'}],'checks':checks}
  if mutate_outer:mutate_outer(outer)
  write(receipts/'fr.json',outer)
 def run(name,passed=False,omit=False,candidate='fr'):
  cmd=['node',str(script),'--inventory',str(d/'inventory.json'),'--out',str(d/'out.json'),'--evidence',str(receipts),'--candidate',candidate]
  if not omit:cmd+=['--corpus',str(d/'corpus.json'),'--draft-dir',str(packs)]
  r=subprocess.run(cmd,capture_output=True,text=True);assert (r.returncode==0)==passed,(name,r.returncode,r.stderr)
  x=json.loads((d/'out.json').read_text()); row=next(a for a in x['languages'] if a['code']==candidate);assert row['eligible']==passed,(name,row)
  print('PASS',name)
 fixture();run('full synthetic evidence only',True)
 run('missing full corpus input',omit=True)
 fixture(mutate=lambda r:r['entries'].pop());run('partial review')
 fixture(mutate=lambda r:r['entries'].append(copy.deepcopy(r['entries'][0])));run('duplicate approval')
 fixture(mutate=lambda r:r.update(independentReview=False));run('nonindependent review')
 fixture(mutate=lambda r:r.update(locale='de'));run('wrong language')
 fixture(mutate=lambda r:r.update(packSha256='0'*64));run('stale pack hash')
 fixture(mutate=lambda r:r['entries'][0].update(sourceSha256='0'*64));run('stale source hash')
 fixture(mutate=lambda r:r['entries'][0].update(textSha256='0'*64));run('stale translation hash')
 fixture(mutate=lambda r:r['entries'][0].update(decision='DRAFT'));run('unapproved entry')
 fixture(mutate=lambda r:r.update(reviewer='Other'));run('reviewer mismatch')
 p=copy.deepcopy(pack);p['entries'].pop(units[0]['id']);p['missingIds']=[units[0]['id']];fixture(p);run('incomplete pack')
 p=copy.deepcopy(pack);p['conflicts']={units[0]['id']:{'candidates':['Accueil','Domicile']}};fixture(p);run('unresolved dispute')
 p=copy.deepcopy(pack);p['missingIds']=[units[0]['id']];fixture(p);run('false coverage ledger')
 fixture(mutate_outer=lambda r:r['checks'].pop());run('missing original functional gate')
 fixture(mutate_outer=lambda r:r['modules'].clear());run('missing original module gate')
 fixture();(receipts/'native-language-review.json').write_text('{}');run('tampered approval evidence')
 fixture();run('owner deferred language',candidate='tcy')
 fixture();bad=copy.deepcopy(corpus);bad['sourceHashes'][source]='0'*64;write(d/'corpus.json',bad);run('stale checkout')
 print('19/19 synthetic evidence-contract tests PASS; no actual approval generated')
