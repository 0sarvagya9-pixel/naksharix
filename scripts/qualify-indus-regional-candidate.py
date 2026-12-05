"""S1-10 isolated alternate model experiment, not a locale release route.
No customer data, no provider billing, no remote model code, no plaintext outputs in public logs.
Pinned publisher: makers-lab/Indus-1.1B-IT; OSL-3.0 offline evaluation only.
No production deployment or licensing acceptance is asserted.
"""
import argparse, base64, collections, hashlib, json, os, pathlib, re, subprocess, sys, time, unicodedata
MODEL="makers-lab/Indus-1.1B-IT"
REV="7474839a8fc280812c7d26448bbf947eee2273e0"
WEIGHT_SHA="cd185ece86c4ba4473b848e504c57534d00e43ba8e550c1a33e2bbb72c5ead59"
WEIGHT_BYTES=2352295464
CERT_SHA="65ec3cebcbe5b485840d7264df4cf9cd48c855323b335a12c45f4cc5aada6bed"
FILES=("README.md","config.json","generation_config.json","tokenizer.json","tokenizer_config.json","special_tokens_map.json","model.safetensors")
LANGS={"hi":"मानक हिंदी","anp":"अंगिका","bfy":"बघेली","bgc":"हरियाणवी","bns":"बुंदेली","bra":"ब्रजभाषा","kfy":"कुमाऊँनी","mwr":"मारवाड़ी"}
CASES=(
 ("payment.yes","The bank confirmed order {order_id} for 725 INR.","payment.no"),
 ("payment.no","The bank did not confirm order {order_id} for 725 INR.","payment.yes"),
 ("security","Never send OTP {code} to support@example.org.",None),
 ("astrology","No major yoga was detected from the currently available data.",None),
 ("verification","Enter the 6-digit code sent to your email address.",None),
 ("navigation","Choose your language.",None),
)
PROTECTED=re.compile(r"\{[A-Za-z_][A-Za-z0-9_]*\}|support@example\.org|\b(?:INR|OTP|Naksharix)\b|[0-9]+")
def sha_bytes(v):return hashlib.sha256(v).hexdigest()
def file_sha(p):
 h=hashlib.sha256()
 with p.open("rb") as f:
  for block in iter(lambda:f.read(1024*1024),b""):h.update(block)
 return h.hexdigest()
def lex(v):
 return "".join(c for c in unicodedata.normalize("NFC",v).casefold() if c.isalnum() or unicodedata.category(c).startswith("M"))
def checks(source,text,cutoff=False):
 errors=[]
 if not isinstance(text,str) or not text.strip():return ["EMPTY"]
 if cutoff:errors.append("DECODING_LIMIT")
 if PROTECTED.findall(source)!=PROTECTED.findall(text):errors.append("PROTECTED_FIELDS_CHANGED")
 if lex(text)==lex(source):errors.append("SOURCE_ECHO")
 cleaned=PROTECTED.sub(" ",text)
 letters=[c for c in cleaned if c.isalpha()]
 if not letters or any(not unicodedata.name(c,"").startswith("DEVANAGARI ") for c in letters):errors.append("NON_TARGET_SCRIPT_OR_NO_LEXICAL_CONTENT")
 if "\ufffd" in text or "\x00" in text or "<|" in text or "\n" in text:errors.append("UNSAFE_OR_MULTILINE_GENERATION")
 words=cleaned.split()
 if any(max(collections.Counter(tuple(words[i:i+n]) for i in range(len(words)-n+1)).values(),default=0)>=3 for n in (2,3,4)):errors.append("REPETITIVE_GENERATION")
 if len(text)>max(280,len(source)*5):errors.append("EXCESSIVE_GENERATION")
 return errors
def compare(rows):
 index={(r["locale"],r["id"]):r for r in rows}
 for r in rows:
  if r["locale"]=="hi":continue
  control=index.get(("hi",r["id"]))
  if not control or not control["output"] or control["errors"]:r["errors"].append("HINDI_CONTROL_NOT_QUALIFIED")
  elif lex(r["output"])==lex(control["output"]):r["errors"].append("HINDI_CONTROL_EQUIVALENT")
  opposite=next(c[2] for c in CASES if c[0]==r["id"])
  if opposite:
   peer=index.get((r["locale"],opposite))
   if not peer or not peer["output"]:r["errors"].append("OPPOSITE_CONTROL_MISSING")
   elif lex(r["output"])==lex(peer["output"]):r["errors"].append("OPPOSITE_POLARITY_COLLISION")
  r["status"]="REJECT" if r["errors"] else "STRUCTURAL_ONLY_NATIVE_AND_SEMANTIC_REVIEW_REQUIRED"
def selftest():
 s="The bank confirmed order {order_id} for 725 INR."
 good="बैंक ने आदेश {order_id} की 725 INR में पुष्टि की।"
 assert checks(s,good)==[]
 bad=[("",False),("हिंदी",False),(good.replace("725","724"),False),(good.replace("{order_id}","{code}"),False),(s,False),(good+" abc",False),(good,True),(good+"\nअधिक",False),(good+"\ufffd",False)]
 assert all(checks(s,v,c) for v,c in bad)
 rows=[{"locale":"hi","id":"payment.yes","output":good,"errors":[]},{"locale":"anp","id":"payment.yes","output":good,"errors":[]},{"locale":"anp","id":"payment.no","output":good,"errors":[]}]
 compare(rows)
 assert "HINDI_CONTROL_EQUIVALENT" in rows[1]["errors"]
 assert "OPPOSITE_POLARITY_COLLISION" in rows[1]["errors"]
 assert "HINDI_CONTROL_NOT_QUALIFIED" in rows[2]["errors"]
 print("INDUS_PROBE_SYNTHETIC_GUARDS=PASS;CASES=13;NOT_MODEL_ACCEPTANCE")
def run(out):
 import torch, transformers, huggingface_hub
 from huggingface_hub import HfApi,snapshot_download
 from transformers import AutoTokenizer,AutoModelForCausalLM
 assert os.environ.get("GITHUB_REPOSITORY")=="0sarvagya9-pixel/naksharix"
 assert os.environ.get("GITHUB_RUN_ATTEMPT")=="1"
 info=HfApi().model_info(MODEL,revision=REV,files_metadata=True,token=False)
 assert info.sha==REV
 directory=pathlib.Path(snapshot_download(repo_id=MODEL,revision=REV,allow_patterns=list(FILES),token=False))
 actual={}
 siblings={x.rfilename:x for x in info.siblings}
 for name in FILES:
  p=directory/name
  assert p.is_file() and name in siblings
  actual[name]={"sha256":file_sha(p),"bytes":p.stat().st_size}
  if name!="model.safetensors":
   data=p.read_bytes()
   blob=hashlib.sha1(("blob "+str(len(data))+"\0").encode()+data).hexdigest()
   assert siblings[name].blob_id==blob
 assert actual["model.safetensors"]=={"sha256":WEIGHT_SHA,"bytes":WEIGHT_BYTES}
 assert re.search(r"(?mi)^license:\s*osl-3\.0\s*$",(directory/"README.md").read_text(encoding="utf8"))
 torch.set_num_threads(min(4,os.cpu_count() or 1));torch.set_num_interop_threads(1)
 tokenizer=AutoTokenizer.from_pretrained(directory,local_files_only=True,trust_remote_code=False)
 assert tokenizer.chat_template and tokenizer.eos_token_id is not None
 tokenizer.pad_token=tokenizer.eos_token
 tokenizer.padding_side="left"
 model=AutoModelForCausalLM.from_pretrained(directory,local_files_only=True,trust_remote_code=False,use_safetensors=True,torch_dtype=torch.float32).eval()
 assert model.config.model_type=="gpt2"
 report={"schemaVersion":1,"model":MODEL,"revision":REV,"license":"OSL-3.0; offline bounded test only; no deployment acceptance","modelFiles":actual,"sourceCommit":os.environ["GITHUB_SHA"],"runId":int(os.environ["GITHUB_RUN_ID"]),"runAttempt":1,"promptMethod":"Publisher chat template; Hindi instruction names exact target; never substitute fallback","torch":torch.__version__,"transformers":transformers.__version__,"huggingfaceHub":huggingface_hub.__version__,"rows":[],"nativeApprovalsAdded":0,"runtimeAdmissions":0,"releaseAuthorized":False,"paidProviderCalls":0}
 deadline=time.monotonic()+720
 all_pairs=[(code,c) for code in LANGS for c in CASES]
 for offset in range(0,len(all_pairs),4):
  if time.monotonic()>=deadline:break
  pairs=all_pairs[offset:offset+4]
  prompts=[]
  for code,(uid,src,opp) in pairs:
   prompt="निम्न अंग्रेजी वाक्य का केवल "+LANGS[code]+" भाषा में अनुवाद लिखें। संख्या, कोड, चिह्न और नाम ज्यों के त्यों रखें। स्पष्टीकरण नहीं।\n"+src
   prompts.append(tokenizer.apply_chat_template([{"role":"user","content":prompt}],tokenize=False,add_generation_prompt=True))
  inputs=tokenizer(prompts,return_tensors="pt",padding=True,add_special_tokens=False)
  if inputs.input_ids.shape[-1]>512:raise ValueError("INPUT_LIMIT")
  with torch.inference_mode():
   outputs=model.generate(**inputs,max_new_tokens=72,do_sample=False,pad_token_id=tokenizer.eos_token_id,eos_token_id=tokenizer.eos_token_id)
  for (code,(uid,src,opp)),output in zip(pairs,outputs):
   tail=output[inputs.input_ids.shape[-1]:].tolist()
   eos=tokenizer.eos_token_id
   ended=eos in tail
   if ended:tail=tail[:tail.index(eos)]
   value=tokenizer.decode(tail,skip_special_tokens=True).strip()
   report["rows"].append({"locale":code,"id":uid,"source":src,"sourceSha256":sha_bytes(src.encode()),"output":value,"outputSha256":sha_bytes(value.encode()),"errors":checks(src,value,not ended),"nativeApproval":None,"semanticApproval":None})
  # Save only to runner-private temporary files; never write to repository.
  temp=out.with_suffix(".tmp")
  temp.write_text(json.dumps(report,ensure_ascii=False),encoding="utf8");temp.replace(out)
 compare(report["rows"])
 report["requested"]=len(all_pairs)
 report["observed"]=len(report["rows"])
 report["status"]="BOUNDED_INFERENCE_COMPLETE" if report["observed"]==report["requested"] else "BOUNDED_INFERENCE_PARTIAL"
 out.write_text(json.dumps(report,ensure_ascii=False),encoding="utf8")
def seal(out,cert):
 assert file_sha(cert)==CERT_SHA
 assert out.is_file() and out.stat().st_size<524288
 report=json.loads(out.read_text(encoding="utf8"))
 assert report["nativeApprovalsAdded"]==0 and report["runtimeAdmissions"]==0 and report["releaseAuthorized"] is False
 assert report["sourceCommit"]==os.environ["GITHUB_SHA"] and report["runId"]==int(os.environ["GITHUB_RUN_ID"])
 # Re-run cross-controls only if not already finalized; interrupted rows stay pending.
 if "status" not in report:
  compare(report["rows"]);report["status"]="INTERRUPTED_PARTIAL_NOT_QUALIFIED";out.write_text(json.dumps(report,ensure_ascii=False),encoding="utf8")
 encrypted=out.with_suffix(".cms")
 subprocess.run(["openssl","cms","-encrypt","-binary","-aes-256-gcm","-outform","DER","-in",str(out),"-out",str(encrypted),str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 raw=encrypted.read_bytes();assert len(raw)<524288
 b64=base64.b64encode(raw).decode("ascii");digest=sha_bytes(raw)
 print(json.dumps({"scope":"S1-10_ALTERNATE_MODEL_TECHNICAL_ONLY","runId":report["runId"],"sourceCommit":report["sourceCommit"],"status":report["status"],"observed":len(report["rows"]),"byLocale":{c:{"observed":sum(r["locale"]==c for r in report["rows"]),"structuralOnly":sum(r["locale"]==c and not r["errors"] for r in report["rows"])} for c in LANGS},"ciphertextSHA256":digest,"ciphertextBytes":len(raw),"nativeApprovals":0,"runtimeAdmissions":0,"releaseAuthorized":False},separators=(",",":")))
 chunks=[b64[i:i+4096] for i in range(0,len(b64),4096)]
 for i,chunk in enumerate(chunks):print("NX_INDUS_SEALED_V1",digest,str(i)+"/"+str(len(chunks)),chunk)
 print("NX_INDUS_SEALED_END",digest,len(chunks))
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("mode",choices=["selftest","run","seal"]);p.add_argument("--out",type=pathlib.Path);p.add_argument("--cert",type=pathlib.Path);a=p.parse_args()
 if a.mode=="selftest":selftest()
 elif a.mode=="run":run(a.out)
 else:seal(a.out,a.cert)
