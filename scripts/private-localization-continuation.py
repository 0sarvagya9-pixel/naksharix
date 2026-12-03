"""Run only source groups committed by the offline custodian, with ephemeral inbound keys."""
import argparse
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import quote
import zipfile

SCOPE = Path(".github/localization/fresh-id-commitments.json")
BASE_ARTIFACT = 15710215345
BASE_ARTIFACT_SHA256 = "ba540d61aec35e4469bfc0c9cfca0df36318e4ea131f8d772864e83279cbbdc3"
REPOSITORY = "0sarvagya9-pixel/naksharix"
BRANCH = "development/stage1-fresh-locale-inference-20261203"

def digest(data):
    return hashlib.sha256(data).hexdigest()

def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()

def run(command):
    return subprocess.run(command, capture_output=True, check=True).stdout

def api(resource):
    return run(["gh", "api", "repos/" + REPOSITORY + "/" + resource])

def validate(payload, grant, scope, code, run_id, attempt, head, original_ids):
    expected = scope["locales"][code]
    if (payload.get("run"), payload.get("attempt"), payload.get("head")) != (run_id, attempt, head):
        raise ValueError("Grant addressed to a different job")
    if grant["code"] != code or digest(encode(grant)) != expected["commitment"]:
        raise ValueError("Grant commitment mismatch")
    ids = grant["ids"]
    if len(ids) != expected["count"] or ids != sorted(set(ids)) or not set(ids).issubset(original_ids):
        raise ValueError("Invalid source selection")
    return ids

def receive(work, code, run_id, attempt, head):
    scope = json.loads(SCOPE.read_text())
    meta = json.loads(api("actions/artifacts/" + str(BASE_ARTIFACT)))
    if (meta["id"], meta["workflow_run"]["id"], meta["workflow_run"]["head_sha"], meta["digest"]) != (
        BASE_ARTIFACT, scope["completedRun"], scope["completedHead"], "sha256:" + BASE_ARTIFACT_SHA256
    ) or meta["expired"]:
        raise ValueError("Original public source changed")
    raw = api(f"actions/artifacts/{BASE_ARTIFACT}/zip")
    if digest(raw) != BASE_ARTIFACT_SHA256:
        raise ValueError("Source grant bytes changed")
    prepared = work / "prepared"
    (prepared / "recovered").mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        for name in ["registry.json", "corpus.json"]:
            (prepared / name).write_bytes(archive.read(name))
        seed = json.loads(archive.read("recovered/" + code + ".json"))
    if seed["locale"] != code or seed["corpusSha256"] != scope["corpusSha256"] or seed["releaseAuthorized"] is not False:
        raise ValueError("Wrong source language pack")
    route = f"contents/.github/localization/routing/{run_id}-{attempt}-{code}.json?ref=" + quote(BRANCH, safe="")
    for _ in range(180):
        try:
            entry = json.loads(api(route))
        except subprocess.CalledProcessError:
            time.sleep(10)
            continue
        pointer = json.loads(base64.b64decode(entry["content"]))
        if (pointer.get("run"), pointer.get("attempt"), pointer.get("head"), pointer.get("locale")) != (run_id, attempt, head, code):
            raise ValueError("Routing pointer belongs to a different run")
        blob_id = pointer["blob"]
        if not re.fullmatch("[a-f0-9]{40}", blob_id):
            raise ValueError("Invalid envelope reference")
        data = json.loads(api("git/blobs/" + blob_id))
        if data["sha"] != blob_id or data["size"] > 450000:
            raise ValueError("Unexpected envelope")
        ciphertext = base64.b64decode(data["content"])
        if digest(ciphertext) != pointer["sha256"]:
            raise ValueError("Corrupt envelope")
        cms = work / "grant.cms"
        cms.write_bytes(ciphertext)
        payload = json.loads(run(["openssl","cms","-decrypt","-binary","-inform","DER","-in",str(cms),"-inkey",str(work / "job.key")]))
        ids = validate(payload, payload["grant"], scope, code, run_id, attempt, head, set(seed["eligibleMissingIds"]))
        seed["eligibleMissingIds"] = ids
        (prepared/"recovered"/(code+".json")).write_bytes(encode(seed))
        (work/"prior-scope.json").write_bytes(encode(seed))
        print("Validated modern grant against the original public source and committed selection.", len(ids))
        return
    raise TimeoutError("No authenticated routing pointer arrived for this job")

def next_seed(work, code):
    seed = json.loads((work/"prior-scope.json").read_text())
    first = json.loads((work/"early"/(code+".json")).read_text())
    attempted = set(first["entries"]) | {item["id"] for item in first["rejected"]}
    remain = [uid for uid in seed["eligibleMissingIds"] if uid not in attempted]
    if not remain:
        return False
    seed["eligibleMissingIds"] = remain
    (work/"prepared"/"recovered"/(code+".json")).write_bytes(encode(seed))
    return True

if __name__ == "__main__":
    parser=argparse.ArgumentParser(__doc__)
    parser.add_argument("action",choices=["receive","next-seed"])
    parser.add_argument("--work",type=Path,required=True)
    parser.add_argument("--locale",required=True)
    args=parser.parse_args()
    if not args.work.is_absolute() or args.locale not in json.loads(SCOPE.read_text())["locales"]:
        parser.error("A supported job context is required")
    if args.action == "receive":
        receive(args.work,args.locale,int(os.environ["GITHUB_RUN_ID"]),int(os.environ["GITHUB_RUN_ATTEMPT"]),os.environ["GITHUB_SHA"])
    else:
        next_seed(args.work,args.locale)
