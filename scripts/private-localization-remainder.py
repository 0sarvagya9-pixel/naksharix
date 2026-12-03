"""Accept only a run-bound, source-hash-committed shard of unattempted public source IDs."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import quote
import zipfile
import importlib.util

spec = importlib.util.spec_from_file_location("existing_exchange", Path(__file__).with_name("private-localization-continuation.py"))
exchange = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exchange)

BRANCH = "development/stage1-locale-remainder-20261203"
SCOPE = Path(".github/localization/remainder-id-commitments.json")
LIMIT = 160

def matrix(scope):
    shards = scope["shards"]
    if not 1 <= len(shards) <= 80 or not 1 <= scope["remaining"] <= 10514:
        raise ValueError("Invalid remaining inference scope")
    rows = []
    for slug, shard in sorted(shards.items()):
        code = shard["locale"]
        if re.fullmatch(r"[a-z]{2,3}-[0-9]{2}",slug) is None or slug.split("-")[0] != code:
            raise ValueError("Invalid shard identity")
        if not 1 <= shard["count"] <= LIMIT or re.fullmatch(r"[0-9a-f]{64}",shard["commitment"]) is None:
            raise ValueError("Invalid shard commitment")
        rows.append({"slug":slug,"locale":code})
    if sum(v["count"] for v in shards.values()) != scope["remaining"]:
        raise ValueError("Shard totals differ from verified input")
    return {"include":rows}

def validate(payload, scope, slug, run, attempt, head, eligible):
    job = scope["shards"][slug]
    if (payload["run"],payload["attempt"],payload["head"],payload["shard"]) != (run,attempt,head,slug):
        raise ValueError("Incorrect run or target shard")
    grant=payload["grant"]
    if grant["code"] != job["locale"] or grant["shard"] != slug or exchange.digest(exchange.encode(grant)) != job["commitment"]:
        raise ValueError("Wrong source-hash-bound grant")
    ids=grant["ids"]
    if len(ids) != job["count"] or ids != sorted(set(ids)) or not set(ids)<=eligible:
        raise ValueError("Source outside verified unattempted grant")
    return ids

def receive(work,scope,slug):
    run=int(os.environ["GITHUB_RUN_ID"])
    attempt=int(os.environ["GITHUB_RUN_ATTEMPT"])
    head=os.environ["GITHUB_SHA"]
    code=scope["shards"][slug]["locale"]
    meta=json.loads(exchange.api("actions/artifacts/"+str(exchange.BASE_ARTIFACT)))
    original=meta["workflow_run"]
    if (meta["id"],original["id"],original["head_sha"],meta["digest"],meta["expired"]) != (
        exchange.BASE_ARTIFACT,scope["sourceRun"],scope["sourceHead"],"sha256:"+exchange.BASE_ARTIFACT_SHA256,False):
        raise ValueError("Frozen public source grant changed")
    source=exchange.api(f"actions/artifacts/{exchange.BASE_ARTIFACT}/zip")
    if exchange.digest(source)!=exchange.BASE_ARTIFACT_SHA256:
        raise ValueError("Corrupt public source grant")
    prepared=work/"prepared"
    (prepared/"recovered").mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(source)) as archive:
        for name in ("registry.json","corpus.json"):
            (prepared/name).write_bytes(archive.read(name))
        seed=json.loads(archive.read(f"recovered/{code}.json"))
    if (seed["locale"],seed["corpusSha256"],seed["releaseAuthorized"]) != (code,scope["corpusSha256"],False):
        raise ValueError("Source corpus or target changed")
    eligible=set(seed["eligibleMissingIds"])
    route=f"contents/.github/localization/routing/{run}-{attempt}-{slug}.json?ref="+quote(BRANCH,safe="")
    for _ in range(180):
        try:
            entry=json.loads(exchange.api(route))
        except subprocess.CalledProcessError:
            time.sleep(10)
            continue
        pointer=json.loads(base64.b64decode(entry["content"]))
        if (pointer["run"],pointer["attempt"],pointer["head"],pointer["shard"],pointer["locale"]) != (run,attempt,head,slug,code):
            raise ValueError("Pointer belongs to a different job")
        blob=pointer["blob"]
        if not re.fullmatch("[0-9a-f]{40}",blob):
            raise ValueError("Invalid sealed input reference")
        record=json.loads(exchange.api("git/blobs/"+blob))
        if record["sha"]!=blob or not 100<=record["size"]<=55000:
            raise ValueError("Wrong or oversized sealed input")
        ciphertext=base64.b64decode(record["content"])
        if exchange.digest(ciphertext)!=pointer["sha256"]:
            raise ValueError("Sealed input has changed")
        raw=work/"grant.cms";raw.write_bytes(ciphertext)
        plain=exchange.run(["openssl","cms","-decrypt","-binary","-inform","DER","-in",str(raw),"-inkey",str(work/"job.key")])
        ids=validate(json.loads(plain),scope,slug,run,attempt,head,eligible)
        seed["eligibleMissingIds"]=ids
        (prepared/"recovered"/(code+".json")).write_bytes(exchange.encode(seed))
        print("Source groups verified for this shard:",len(ids))
        return
    raise TimeoutError("No authenticated private routing pointer arrived")

if __name__=="__main__":
    p=argparse.ArgumentParser(__doc__)
    p.add_argument("action",choices=["matrix","receive"])
    p.add_argument("--work",type=Path)
    p.add_argument("--slug")
    a=p.parse_args()
    scope=json.loads(SCOPE.read_bytes())
    result=matrix(scope)
    if a.action=="matrix":
        with open(os.environ["GITHUB_OUTPUT"],"a",encoding="utf8") as output:
            output.write("matrix="+json.dumps(result,separators=(",",":"))+"\n")
    else:
        if not a.work or not a.work.is_absolute() or a.slug not in scope["shards"]:
            p.error("An existing shard and private absolute work directory are required")
        receive(a.work,scope,a.slug)
