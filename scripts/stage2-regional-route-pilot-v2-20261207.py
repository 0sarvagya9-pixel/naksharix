"""Isolated qualification of previously held translation routes. No promotion."""
import argparse,base64,collections,hashlib,json,os,pathlib,runpy,subprocess,tempfile,unicodedata,zipfile,io,warnings
from pathlib import Path
P=Path('.github/localization/stage2-regional-pilot-v2-20261207.json')
POLICY_HASH='39d078414f1c65cd74cf3f73ad92dca4f74d9e6abdc37c17530bde21a97378ae'
CERT=Path('.github/localization/stage12-20261205.crt.pem')
ROOT=Path('scripts/localization-offline-mt.py')
BASE='92b867acbaa396302053fd294b824cc6baf1d38e'
TREE='53a3c77fc73abcd3b945ab9a071535fb87c5f92d'
ROUTES={'bfy':('vak','bfy_Deva'),'bgc':('vak','bgc_Deva'),'bns':('vak','bns_Deva'),'bra':('vak','bra_Deva'),'kfy':('vak','kfy_Deva'),'mwr':('vak','mwr_Deva'),}
H=lambda x:hashlib.sha256(x).hexdigest()
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
def F(p):
 with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def require(x,reason):
 if not x:raise ValueError(reason)
def load(policy,corpus,registry,cert,locale,engine):
 require(F(policy)==POLICY_HASH,'POLICY_HASH');p=json.loads(policy.read_bytes());c=json.loads(corpus.read_bytes());r=json.loads(registry.read_bytes());u=c['units'];g=p['routes'][locale];ix=g['pilotIndexes']
 require(p['baseCommit']==BASE and p['baseTree']==TREE and p['mode']=='PILOT_ONLY_NO_AUTOMATIC_BULK_OR_ADMISSION' and not p['releaseAuthorized'] and p['runtimeAdmissions']==p['nativeApprovals']==p['paidProviderCalls']==0,'POLICY_SCOPE')
 require(set(p['routes'])==set(ROUTES) and (g['engine'],g['tag'])==ROUTES[locale],'ROUTE')
 require(len(u)==p['sourceUnitCount']==7507 and H(J(u))==c['corpusSha256']==p['sourceCorpusSha256'] and len({x['id'] for x in u})==len(u) and all(H(x['source'].encode())==x['sourceSha256'] for x in u),'CORPUS')
 require(len(r)==140 and H(J(r))==p['registrySha256'] and F(cert)==p['recipientCertificateSha256'],'REGISTRY_OR_CERT')
 require(len(ix)==len(set(ix))==48 and all(type(i)==int and 0<=i<len(u) for i in ix),'PILOT_INDEXES')
 if engine=='opus':
  require(g['alternate']=={'engine':'opus','tag':locale},'ALTERNATE_ROUTE');g={**g,**g['alternate']}
 else:require(engine=='vak','UNKNOWN_ENGINE')
 return p,g,[u[i] for i in ix]
def assess(mt,unit,text,locale,hindi=None):
 reason=mt['valid'](unit,text,locale)
 if reason:return reason
 letters=[ch for ch in mt['PROTECTED'].sub('',text) if unicodedata.category(ch).startswith('L')]
 if not letters:return 'NO_LETTERS'
 script='LATIN ' if locale=='ku' else 'DEVANAGARI '
 if sum(unicodedata.name(ch,'').startswith(script) for ch in letters)/len(letters)<.90:return 'SCRIPT_RATIO'
 if hindi and locale!='ku' and unicodedata.normalize('NFC',text).strip()==unicodedata.normalize('NFC',hindi).strip():return 'IDENTICAL_TO_HINDI_CONTROL'
 if len(unit['source'].split())>=5 and len(text.split())<2:return 'TRUNCATED_PROSE'
 return None
def fetch_verified(spec,engine,folder):
 from huggingface_hub import HfApi,hf_hub_download
 info=HfApi().model_info(spec['repo'],revision=spec['revision'],files_metadata=True,token=False)
 require(info.sha==spec['revision'],'MODEL_REVISION')
 license_id=str(getattr(info.card_data,'license',None)).lower();require(license_id==spec['license'],'MODEL_LICENSE_METADATA')
 files={x.rfilename:x for x in info.siblings}
 needed=['config.json','model.bin','sentencepiece.bpe.model','shared_vocabulary.json','tokenizer_config.json','tokenizer.json'] if engine=='vak' else ['config.json','model.safetensors','source.spm','target.spm','vocab.json','tokenizer_config.json']
 optional=['tokenizer.json','special_tokens_map.json','generation_config.json','added_tokens.json']
 require(all(x in files for x in needed),'PINNED_REQUIRED_MODEL_FILES_UNAVAILABLE')
 hashes={}
 for name in needed+[x for x in optional if x in files and x not in needed]:
  f=files[name];require(f.size is not None and 0<f.size<5_000_000_000,'MODEL_FILE_SIZE')
  path=Path(hf_hub_download(spec['repo'],name,revision=spec['revision'],local_dir=folder,token=False));require(path.stat().st_size==f.size,'MODEL_FILE_SIZE_MISMATCH')
  h=F(path);lfs=getattr(f,'lfs',None)
  if lfs:require(h==lfs.sha256,'MODEL_LFS_CHECKSUM')
  else:
   with path.open('rb') as fh:
    git=hashlib.sha1(f'blob {f.size}\0'.encode());
    for block in iter(lambda:fh.read(1024*1024),b''):git.update(block)
   require(git.hexdigest()==f.blob_id,'MODEL_GIT_CHECKSUM')
  hashes[name]=h
 return hashes
def ct2_vocab(path):
 data=json.loads(path.read_text())
 if isinstance(data,list):
  require(all(isinstance(x,str) for x in data) and len(data)==len(set(data)),'INVALID_CT2_VOCAB');return set(data)
 if isinstance(data,dict):
  require(all(isinstance(k,str) and type(v)==int for k,v in data.items()),'INVALID_CT2_VOCAB');return set(data)
 raise ValueError('INVALID_CT2_VOCAB')
def resolve_exact_tag(tag,raw,shared):
 # Do not manufacture special tokens or infer aliases from similar names.
 require(tag in shared and raw.token_to_id(tag) is not None,'EXACT_TARGET_NOT_IN_PINNED_VOCAB')
 require(raw.id_to_token(raw.token_to_id(tag))==tag,'NONREVERSIBLE_TARGET_TOKEN');return tag
def route_selftest():
 class T:
  vocab={'eng_Latn':1,'hin_Deva':2,'bfy_Deva':3,'<unk>':0}
  def token_to_id(self,t):return self.vocab.get(t)
  def id_to_token(self,i):return next((k for k,v in self.vocab.items() if v==i),None)
 t=T();assert resolve_exact_tag('bfy_Deva',t,set(t.vocab))=='bfy_Deva'
 for tag,shared in [('bgc_Deva',set(t.vocab)),('bfy_Deva',{'eng_Latn','hin_Deva'})]:
  try:resolve_exact_tag(tag,t,shared)
  except ValueError:pass
  else:raise AssertionError('UNKNOWN_OR_UNSHARED_TOKEN_ADMITTED')
 print('RAW_TOKENIZER_CONTRACT_PASS')
def generate(engine,folder,tag,units):
 if engine=='vak':
  import ctranslate2
  from transformers import NllbTokenizer
  from tokenizers import Tokenizer
  raw=Tokenizer.from_file(str(Path(folder)/'tokenizer.json'));shared=ct2_vocab(Path(folder)/'shared_vocabulary.json')
  t=NllbTokenizer.from_pretrained(folder,local_files_only=True,src_lang='eng_Latn')
  # Brajbhasha's provider example uses brj_Deva, but other registries label
  # that token differently. Never alias it to Braj for an accepted route.
  # An exact tag must exist in both shipped vocabularies; unknowns cannot pass.
  target=resolve_exact_tag(tag,raw,shared);resolve_exact_tag('hin_Deva',raw,shared);resolve_exact_tag('eng_Latn',raw,shared)
  v=ctranslate2.Translator(str(folder),device='cpu',compute_type='int8',inter_threads=1,intra_threads=2)
  def one(target,batch):
   src=[t.convert_ids_to_tokens(t(x['source'],truncation=False)['input_ids']) for x in batch]
   require(all(len(z)<512 and all(k in shared and raw.token_to_id(k) is not None for k in z) for z in src),'SOURCE_TOKEN_MISMATCH')
   rr=v.translate_batch(src,target_prefix=[[target]]*len(batch),beam_size=4,max_decoding_length=512,disable_unk=True)
   out=[]
   for y in rr:
    seq=y.hypotheses[0];require(bool(seq) and seq[0]==target,'TARGET_PREFIX_MISMATCH');seq=seq[1:]
    ids=[raw.token_to_id(k) for k in seq];require(all(i is not None and k in shared and k!='<unk>' for i,k in zip(ids,seq)),'UNKNOWN_OUTPUT_TOKEN');out.append(raw.decode(ids,skip_special_tokens=True).strip())
   return out
  return [(a,b) for i in range(0,len(units),8) for a,b in zip(one(target,units[i:i+8]),one('hin_Deva',units[i:i+8]))]
 import torch
 from transformers import MarianTokenizer,MarianMTModel
 t=MarianTokenizer.from_pretrained(folder,local_files_only=True);target='>>'+tag+'<<';require(target in t.supported_language_codes and t.convert_tokens_to_ids(target)!=t.unk_token_id,'EXACT_TARGET_TAG_UNAVAILABLE');torch.set_num_threads(2);model=MarianMTModel.from_pretrained(folder,local_files_only=True,use_safetensors=True).eval();out=[]
 for i in range(0,len(units),8):
  b=units[i:i+8];inputs=t([target+' '+u['source'] for u in b],padding=True,truncation=False,return_tensors='pt');require(inputs['input_ids'].shape[1]<512,'SOURCE_LENGTH')
  with torch.inference_mode(): y=model.generate(**inputs,num_beams=3,max_new_tokens=384)
  out.extend((s.strip(),None) for s in t.batch_decode(y,skip_special_tokens=True))
 return out
def seal(receipt,rows,cert):
 with tempfile.TemporaryDirectory() as d:
  path=Path(d)/'evidence.zip';cipher=Path(d)/'evidence.cms'
  with zipfile.ZipFile(path,'w',compression=zipfile.ZIP_DEFLATED) as z:z.writestr('receipt.json',J(receipt));z.writestr('pilot.json',J(rows))
  subprocess.run(['openssl','cms','-encrypt','-binary','-aes-256-gcm','-outform','DER','-in',str(path),'-out',str(cipher),'-recip',str(cert),'-keyopt','rsa_padding_mode:oaep','-keyopt','rsa_oaep_md:sha256'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  data=cipher.read_bytes();require(len(data)<1024*1024,'ENCRYPTED_PACKET_TOO_LARGE');return data

def main():
 a=argparse.ArgumentParser();a.add_argument('--corpus',type=Path,required=True);a.add_argument('--registry',type=Path,required=True);a.add_argument('--locale',choices=ROUTES,required=True);a.add_argument('--policy',type=Path,default=P);a.add_argument('--cert',type=Path,default=CERT);a.add_argument('--validator',type=Path,default=ROOT);a.add_argument('--engine',choices=['vak','opus'],required=True);a.add_argument('--self-test',action='store_true');v=a.parse_args();p,g,units=load(v.policy,v.corpus,v.registry,v.cert,v.locale,v.engine);mt=runpy.run_path(str(v.validator));mt['self_test']()
 if v.self_test:
  route_selftest()
  require(assess(mt,units[0],units[0]['source'],v.locale) is not None,'UNCHANGED_TEST');require(assess(mt,units[0],'',v.locale)=='EMPTY','EMPTY_TEST');ct=seal({'test':True},[],v.cert);require(len(ct)>0,'SEAL_TEST');print('REGIONAL_PILOT_CONTRACT_PASS',v.locale,len(units),POLICY_HASH);return
 require(os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('GITHUB_REPOSITORY')=='0sarvagya9-pixel/naksharix' and os.environ.get('GITHUB_RUN_ATTEMPT')=='1','AUTHORIZED_RUN_ONLY')
 spec=p['models'][g['engine']];rows=[];hashes={};status='PILOT_INCOMPLETE';failure=None
 try:
  with tempfile.TemporaryDirectory() as d:
   hashes=fetch_verified(spec,g['engine'],Path(d));rr=generate(g['engine'],Path(d),g['tag'],units);require(len(rr)==len(units),'OUTPUT_CARDINALITY')
   for u,(t,h) in zip(units,rr):rows.append({'id':u['id'],'sourceSha256':u['sourceSha256'],'text':t,'hindiControl':h,'technicalRejection':assess(mt,u,t,v.locale,h)})
   status='PILOT_EXECUTED_REVIEW_REQUIRED'
 except Exception as e:
  # No exception text containing translations, private paths, or provider tokens.
  failure=str(e) if type(e)==ValueError and str(e).isupper() and str(e).replace('_','').isalnum() and len(str(e))<100 else type(e).__name__
 receipt={'schemaVersion':1,'status':status,'failure':failure,'locale':v.locale,'engine':v.engine,'tag':g['tag'],'model':spec,'modelFileSha256':hashes,'policySha256':POLICY_HASH,'sourceCorpusSha256':p['sourceCorpusSha256'],'runId':os.environ['GITHUB_RUN_ID'],'headCommit':os.environ['GITHUB_SHA'],'requested':len(units),'generated':len(rows),'technicalPass':sum(x['technicalRejection'] is None for x in rows),'rejections':dict(collections.Counter(x['technicalRejection'] for x in rows if x['technicalRejection'])),'nativeApprovals':0,'runtimeAdmissions':0,'releaseAuthorized':False,'commercialQualification':False,'paidProviderCalls':0,'targetTextLogged':False}
 data=seal(receipt,rows,v.cert);enc=base64.b64encode(data).decode();print('REGIONAL_PILOT_RECEIPT',J(receipt).decode());print('REGIONAL_PILOT_ENCRYPTED_BEGIN',v.locale,H(data),len(data));chunks=[enc[i:i+4096] for i in range(0,len(enc),4096)]
 for i,s in enumerate(chunks):print('REGIONAL_PILOT_ENCRYPTED_CHUNK',v.locale,f'{i}/{len(chunks)}',s)
 print('REGIONAL_PILOT_ENCRYPTED_END',v.locale,H(data));raise SystemExit(0 if status=='PILOT_EXECUTED_REVIEW_REQUIRED' else 1)
if __name__=='__main__':main()
