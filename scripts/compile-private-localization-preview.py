"""Compile source-bound undisputed display copy for an explicitly enabled local app preview."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile
import zipfile


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compile_preview(source, target):
    # Exactly these consumer-owned namespaces are eligible for this local display surface.
    allowed = {"public", "dictionary", "package.customer", "package.description", "package.item", "report.delivery", "mobile.shell", "mobile.accountExplore"}
    free_chat_status = {"ai.chatStatus." + key for key in
                        ("consentRequired", "invalid", "limited", "unavailable", "unconfirmed",
                         "consentAccepted", "consentNeeded")}
    target.mkdir(parents=True, exist_ok=True, mode=0o700)
    count = 0
    with zipfile.ZipFile(source) as archive:
        expected = {name:sha for sha,name in (line.split("  ", 1) for line in archive.read("SHA256SUMS.txt").decode().splitlines())}
        def load(name):
            raw = archive.read(name)
            if digest(raw) != expected[name]:
                raise ValueError("Archive checksum mismatch: " + name)
            return json.loads(raw)
        corpus = load("source/corpus.json")
        coverage = load("evidence/coverage.json")
        units = corpus["units"]
        if (corpus["schemaVersion"] != 1 or coverage["releaseAuthorized"] is not False
                or digest(json.dumps(units, ensure_ascii=False, separators=(",", ":")).encode()) != corpus["corpusSha256"]):
            raise ValueError("Invalid source or release state")
        eligible = {}
        for unit in units:
            uid, source = unit["id"], unit["source"]
            namespace = uid.rsplit(".",1)[0]
            if (namespace in allowed or uid in free_chat_status) and digest(source.encode()) == unit["sourceSha256"]:
                eligible[uid] = unit
        emitted = {}
        for code in corpus["targetLocales"]:
            if code in {"en", "hi", "hinglish"}:
                continue
            if code in {"tcy", "kfa", "grt", "trp"}:
                raise ValueError("Deferred target in corpus")
            pack = load(f"locales/{code}.json")
            if pack["corpusSha256"] != corpus["corpusSha256"] or pack["locale"] != code or pack["releaseAuthorized"] is not False:
                raise ValueError("Invalid locale source: " + code)
            rows = {}
            for uid in sorted(eligible.keys() & pack["entries"].keys() - pack["conflicts"].keys()):
                row, unit = pack["entries"][uid], eligible[uid]
                if row["sourceSha256"] != unit["sourceSha256"]:
                    raise ValueError("Source changed: " + uid)
                if row["text"].strip() == unit["source"].strip() or not row["text"].strip():
                    continue
                rows[uid] = [unit["source"], row["text"]]
            data = json.dumps({"schemaVersion":1, "locale":code, "corpusSha256":corpus["corpusSha256"],
                            "releaseAuthorized":False, "status":"LOCAL_UNREVIEWED_DISPLAY", "entries":rows},
                            ensure_ascii=False, separators=(",", ":")).encode()
            with tempfile.NamedTemporaryFile(dir=target, delete=False) as temp:
                temp.write(data)
                name = temp.name
            os.replace(name, target / (code + ".json"))
            count += len(rows)
            emitted[code] = len(rows)
    return {"sourceSha256": corpus["corpusSha256"], "locales":len(emitted), "displayRows":count,
            "nativeReviewPassed":0, "releaseAuthorized":False}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(__doc__)
    cli.add_argument("selection_zip", type=Path)
    cli.add_argument("directory", type=Path)
    args = cli.parse_args()
    print(json.dumps(compile_preview(args.selection_zip, args.directory)))
