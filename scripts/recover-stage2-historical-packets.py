"""Read-only, bounded recovery of already emitted historical ciphertext packets.
No inference, no plaintext target data, no private key, no customer/DB access.
The historical frozen workflow is not modified or re-executed.
"""
import base64, collections, concurrent.futures, hashlib, io, json, os, pathlib, re, shutil, subprocess, urllib.request, urllib.parse, zipfile

REPO = "0sarvagya9-pixel/naksharix"
RUN = 47493902566
HEAD = "05666c4410172b70a476034c2e02d087b565548a"
TREE = "eb59e1065a51c7520a67f8574ba11be909497629"
POLICY_PATH = ".github/localization/source-completion-20261205-v1.json"
POLICY_SHA = "3b8747ec7ecd73b52eac67537707449cf1b4b7a217d484c9e1c95674031328c7"
CORPUS = "0720ac71d4d5d696ddd1ab88adcdc597d00d02723dcc7fc39e4144b32bf9c8ab"
CERT = "65ec3cebcbe5b485840d7264df4cf9cd48c855323b335a12c45f4cc5aada6bed"
BRANCH = "qa/stage2-recover-47493902566"
OUT = pathlib.Path("stage2-recovery")
PREFIX = "NAKSHARIX_CHECKPOINT_PACKET_V1_"
API = "https://api.github.com/repos/" + REPO
MAX_LOG = 5 * 1024 * 1024
MAX_CIPHER = 1024 * 1024
MAX_EXPORT = 100 * 1024 * 1024
def check(x, code):
    if not x:
        raise ValueError(code)
def digest(b): return hashlib.sha256(b).hexdigest()
def dump(p, data):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")
class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check(urllib.parse.urlsplit(newurl).scheme == "https", "NON_TLS_REDIRECT")
        r = super().redirect_request(req, fp, code, msg, headers, newurl)
        if r is not None and urllib.parse.urlsplit(newurl).hostname != "api.github.com":
            r.remove_header("Authorization")
        return r
opener = urllib.request.build_opener(SafeRedirect())
def api(path, bound=MAX_LOG):
    check(path.startswith("/actions/"), "NON_ACTIONS_REQUEST")
    req = urllib.request.Request(API + path, headers={"Authorization": "Bearer " + os.environ["GH_TOKEN"], "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"})
    with opener.open(req, timeout=45) as r:
        data = r.read(bound+1)
    check(len(data) <= bound, "RESPONSE_TOO_LARGE")
    return data
def get(path): return json.loads(api(path))
def exact_b64(s, bound):
    check(len(s) <= 4*((bound+2)//3), "BASE64_SIZE")
    b=base64.b64decode(s, validate=True)
    check(base64.b64encode(b).decode("ascii")==s and len(b)<=bound, "BASE64_NONCANONICAL")
    return b
def decode(log, job, policy, shard):
    # No broad stripping of ciphertext. The GitHub timestamp is the only allowed prefix.
    if log[:4] == b"PK\x03\x04":
        with zipfile.ZipFile(io.BytesIO(log)) as z:
            members = [i for i in z.infolist() if not i.is_dir()]
            check(len(members)==1 and members[0].file_size<=MAX_LOG, "UNEXPECTED_LOG_ZIP")
            log=z.read(members[0])
    records=[]
    for line in log.decode("utf-8", errors="strict").splitlines():
        # Commands printed by the runner may mention the prefix; accept only actual packet records.
        hit=re.fullmatch(r"(?:\d{4}-\d{2}-\d{2}T[0-9:.]+Z )?"+PREFIX+r"(BEGIN|CHUNK|END) ([a-f0-9]{64}) (.+)", line)
        if hit: records.append(hit.groups())
    check(records and records[0][0]=="BEGIN" and records[-1][0]=="END","PACKET_MISSING_OR_INCOMPLETE")
    check(sum(r[0]=="BEGIN" for r in records)==1 and sum(r[0]=="END" for r in records)==1, "PACKET_DUPLICATED")
    _, pid, encoded=records[0]
    raw=exact_b64(encoded,131072);check(digest(raw)==pid, "MANIFEST_DIGEST")
    m=json.loads(raw)
    check(m["schemaVersion"]==1 and m["kind"]=="AUTHENTICATED_ENCRYPTED_DRAFT_LOG_PACKET" and m["repository"]==REPO
      and m["workflowPath"]==".github/workflows/source-completion-20261205-v1.yml" and m["runId"]==RUN and m["runAttempt"]==1
      and m["headCommit"]==HEAD and m["sourceCorpusSha256"]==CORPUS and m["policySha256"]==POLICY_SHA
      and m["scopeSha256"]==policy["scopeSha256"] and m["wave"]==policy["wave"] and m["applicationSourceCommit"]==policy["applicationSourceCommit"]
      and m["applicationSourceTree"]==policy["applicationSourceTree"] and m["recipientCertificateSha256"]==CERT
      and m["shard"]==shard and m["locale"]==policy["grants"][shard]["locale"]
      and m["jobId"]==job["id"] and m["jobName"]==job["name"] and m["jobKey"]=="translate", "NATIVE_PACKET_IDENTITY")
    n=m["chunkCount"];size=m["ciphertextBytes"]
    check(type(n) is int and type(size) is int and 0<=size<=MAX_CIPHER and m["chunkCharacters"]==4096 and n==(4*((size+2)//3)+4095)//4096 and len(records)==n+2, "PACKET_SIZE_OR_COUNT")
    chunks=[]
    for i,(kind,key,content) in enumerate(records[1:-1]):
        check(kind=="CHUNK" and key==pid,"PACKET_CHUNK_ID")
        x=re.fullmatch(r"([0-9]+)/([0-9]+) ([A-Za-z0-9+/=]+)",content)
        check(x and x.group(1)==str(i) and x.group(2)==str(n), "PACKET_CHUNK_ORDER")
        part=x.group(3);check(len(part)==4096 if i<n-1 else 0<len(part)<=4096,"PACKET_CHUNK_LENGTH");chunks.append(part)
    ciphertext=exact_b64("".join(chunks),MAX_CIPHER)
    check(len(ciphertext)==size and digest(ciphertext)==m["ciphertextSha256"] and records[-1]==("END",pid,m["ciphertextSha256"]), "CIPHERTEXT_DIGEST")
    r=m["sanitizedReceipt"];g=policy["grants"][shard]
    check(r["schemaVersion"]==1 and r["wave"]==m["wave"] and r["phase"]==shard and r["locale"]==m["locale"] and r["engine"]==g["engine"]
      and r["policySha256"]==POLICY_SHA and r["sourceCorpusSha256"]==CORPUS and r["sourceCommit"]==HEAD
      and r["applicationSourceCommit"]==policy["applicationSourceCommit"] and r["scopeSha256"]==policy["scopeSha256"]
      and r["recipientCertificateSha256"]==CERT and r["nativeReviewPassed"]==0 and r["runtimeAdmissions"]==0
      and r["paidProviderCalls"]==0 and r["targetTextLogged"] is False and r["releaseAuthorized"] is False, "RECEIPT_IDENTITY")
    parts=[r[k] for k in ("generatedIndexes","rejectedIndexes","pendingIndexes")]
    check(all(isinstance(p,list) and all(type(i) is int for i in p) and p==sorted(set(p)) for p in parts)
      and len(set().union(*map(set,parts)))==sum(map(len,parts)) and sorted(i for part in parts for i in part)==g["indexes"]
      and r["requested"]==len(g["indexes"]) and r["generated"]==len(parts[0]) and r["rejected"]==len(parts[1]), "RECEIPT_PARTITION")
    check(r["encryptedEnvelopeBytes"]==size and (r["encryptedEnvelopeSha256"]==m["ciphertextSha256"] if size else r["encryptedEnvelopeSha256"] is None), "RECEIPT_CIPHERTEXT")
    if not size: check(not r["generated"] and not r["rejected"] and r["status"]=="NO_COMMITTED_TARGET_CHECKPOINT", "INVALID_EMPTY_RECEIPT")
    return raw,ciphertext,r
def main():
    os.umask(0o077)
    e=json.load(open(os.environ["GITHUB_EVENT_PATH"]))["repository"]
    check(e["full_name"]==REPO and e["private"] is False and os.environ["GITHUB_REF_NAME"]==BRANCH and os.environ["GITHUB_RUN_ATTEMPT"]=="1","PUBLIC_RECOVERY_SCOPE")
    check(subprocess.check_output(["git","rev-parse","HEAD^"],text=True).strip()==HEAD,"BASE_COMMIT_CHANGED")
    raw=pathlib.Path(POLICY_PATH).read_bytes();check(digest(raw)==POLICY_SHA,"HISTORICAL_POLICY_CHANGED")
    policy=json.loads(raw);check(policy["sourceCorpusSha256"]==CORPUS and policy["recipient"]["sha256"]==CERT and policy["counts"]=={"requests":250008,"aliasCells":47991,"shards":166}, "FROZEN_SCOPE_CHANGED")
    run=get("/actions/runs/"+str(RUN))
    check(run["id"]==RUN and run["head_sha"]==HEAD and run["run_attempt"]==1 and run["status"]=="completed","HISTORICAL_RUN_CHANGED")
    jobs=[];total=0
    for page in (1,2,3):
        v=get(f"/actions/runs/{RUN}/jobs?filter=latest&per_page=100&page={page}")
        total=v["total_count"];jobs.extend(v["jobs"])
        if len(jobs)>=total:break
    check(total==167 and len(jobs)==total and len({x["id"] for x in jobs})==total,"INCOMPLETE_JOB_READBACK")
    jmap={j["name"].removeprefix("completion-"):j for j in jobs if j["name"].startswith("completion-")}
    check(set(jmap)==set(policy["grants"]) and len(jmap)==166,"SHARD_MATRIX_CHANGED")
    OUT.mkdir(mode=0o700)
    def recover(shard):
        job=jmap[shard]
        try:
            check(job["run_id"]==RUN and job["run_attempt"]==1 and job["head_sha"]==HEAD and job["status"]=="completed","JOB_IDENTITY")
            log=api("/actions/jobs/"+str(job["id"])+"/logs")
            m,c,r=decode(log,job,policy,shard)
            p=OUT/"packets"/shard;p.mkdir(parents=True)
            (p/"manifest.json").write_bytes(m)
            if c:(p/"drafts.cms").write_bytes(c)
            return {"shard":shard,"jobId":job["id"],"jobConclusion":job["conclusion"],"state":"VERIFIED_PACKET","generated":r["generated"],"rejected":r["rejected"],"pending":len(r["pendingIndexes"]),"bytes":len(c),"manifestSha256":digest(m),"ciphertextSha256":digest(c)}
        except Exception as exc:
            reason=str(exc) if isinstance(exc,ValueError) and re.fullmatch("[A-Z0-9_]+",str(exc)) else type(exc).__name__
            return {"shard":shard,"jobId":job["id"],"jobConclusion":job["conclusion"],"state":"PACKET_UNRECOVERED","reason":reason}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        rows=list(pool.map(recover,sorted(jmap)))
    good=[r for r in rows if r["state"]=="VERIFIED_PACKET"]
    check(good,"NO_AUTHENTICATED_PACKETS")
    # Export only already emitted ciphertext and exact PUBLIC policy and validators.
    # Private recipient key and decrypted target text must never enter this runner.
    public=[POLICY_PATH,policy["recipient"]["path"],*sorted(policy["implementationPins"])]
    for name in dict.fromkeys(public):
        p=pathlib.Path(name);check(not p.is_absolute() and ".." not in p.parts,"UNSAFE_PUBLIC_PIN")
        data=p.read_bytes()
        expected=POLICY_SHA if name==POLICY_PATH else CERT if name==policy["recipient"]["path"] else policy["implementationPins"][name]
        check(digest(data)==expected,"PUBLIC_SOURCE_PIN_CHANGED")
        q=OUT/"public"/p;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(data)
    report={"status":"RECOVERED_HISTORICAL_ENCRYPTED_PACKETS_NOT_ADMITTED","sourceRun":RUN,"sourceHead":HEAD,"sourceTree":TREE,"policySha256":POLICY_SHA,"sourceCorpusSha256":CORPUS,"runConclusion":run["conclusion"],"jobCount":len(jobs),"verifiedPackets":len(good),"unrecovered":len(rows)-len(good),"workerGenerated":sum(r["generated"] for r in good),"workerRejected":sum(r["rejected"] for r in good),"workerPending":sum(r["pending"] for r in good),"ciphertextBytes":sum(r["bytes"] for r in good),"nativeApprovals":0,"runtimeAdmissions":0,"releaseAuthorized":False,"newInference":0,"rows":rows}
    dump(OUT/"report.json",report)
    files=[p for p in OUT.rglob("*") if p.is_file()]
    check(sum(p.stat().st_size for p in files)<=MAX_EXPORT,"EXPORT_SIZE_LIMIT")
    dump(OUT/"MANIFEST.json",{"files":[{"path":str(p.relative_to(OUT)),"sha256":digest(p.read_bytes()),"bytes":p.stat().st_size} for p in sorted(files)],"containsPrivateRecipientKey":False,"containsDecryptedTargetText":False})
    print(json.dumps({k:v for k,v in report.items() if k!="rows"}))
if __name__=="__main__":
    try:main()
    except Exception as exc:
        print("RECOVERY_FAILED:"+type(exc).__name__+(":"+str(exc) if isinstance(exc,ValueError) and re.fullmatch("[A-Z0-9_]+",str(exc)) else ""))
        raise SystemExit(1)
