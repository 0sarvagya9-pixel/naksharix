"""Compile source-bound undisputed display copy for an explicitly enabled local app preview."""
import argparse
import hashlib
import json
import os
import runpy
from pathlib import Path
import tempfile
import zipfile

punctuation_replaces_prose = runpy.run_path(
    str(Path(__file__).with_name("localization_text_quality.py"))
)["punctuation_replaces_prose"]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compile_preview(source, target, free_chat_drafts=None):
    # Exactly these consumer-owned namespaces are eligible for this local display surface.
    allowed = {"public", "dictionary", "package.customer", "package.description", "package.item", "report.delivery", "email.reportDelivery", "mobile.shell", "mobile.accountExplore"}
    free_chat_status = {"ai.chatStatus." + key for key in
                        ("consentRequired", "invalid", "limited", "unavailable", "unconfirmed",
                         "consentAccepted", "consentNeeded")}
    target.mkdir(parents=True, exist_ok=True, mode=0o700)
    editorial_locales = {}
    editorial_digests = {}
    if free_chat_drafts is not None:
        editorial = json.loads(free_chat_drafts.read_text(encoding="utf-8"))
        if editorial["status"] != "LOCAL_UNREVIEWED_DISPLAY" or editorial["releaseAuthorized"] is not False:
            raise ValueError("Invalid local free-chat draft status")
        editorial_locales = editorial["locales"]
        editorial_digests = editorial["sourceSha256"]
    count = 0
    added = replaced = 0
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
                if punctuation_replaces_prose(unit["source"], row["text"]):
                    continue
                rows[uid] = [unit["source"], row["text"]]
            # These independently authored alternatives belong only to this local preview.
            # A changed English notice invalidates the editorial draft for that key.
            for key, draft in editorial_locales.get(code, {}).items():
                uid = "ai.chatStatus." + key
                unit = eligible.get(uid)
                if uid not in free_chat_status or unit is None or editorial_digests.get(key) != unit["sourceSha256"]:
                    continue
                if (not isinstance(draft, str) or not draft.strip()
                        or draft.strip().casefold() == unit["source"].strip().casefold()
                        or punctuation_replaces_prose(unit["source"], draft)):
                    raise ValueError("Invalid local free-chat draft: " + code + "/" + key)
                if uid in rows:
                    replaced += 1
                else:
                    added += 1
                rows[uid] = [unit["source"], draft]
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
            "authoredFreeChatAdded":added, "authoredFreeChatReplaced":replaced,
            "nativeReviewPassed":0, "releaseAuthorized":False}


if __name__ == "__main__":
    cli = argparse.ArgumentParser(__doc__)
    cli.add_argument("selection_zip", type=Path)
    cli.add_argument("directory", type=Path)
    cli.add_argument("--free-chat-drafts", type=Path, help="Optional source-bound free-chat copy for the local review preview")
    args = cli.parse_args()
    print(json.dumps(compile_preview(args.selection_zip, args.directory, args.free_chat_drafts)))
