"""Distribute public sources and missing IDs; return new development drafts only in authenticated envelopes."""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path


def read(path):
    return json.loads(path.read_bytes())


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")


def source(input_dir):
    corpus = read(input_dir / "corpus.json")
    units = corpus["units"]
    encoded = json.dumps(units, ensure_ascii=False, separators=(",", ":")).encode()
    if hashlib.sha256(encoded).hexdigest() != corpus["corpusSha256"] or corpus["schemaVersion"] != 1:
        raise ValueError("Invalid current corpus digest")
    return corpus, {u["id"]: u["sourceSha256"] for u in units}


def selection_fingerprint(hasher, code, pack):
    # Ignore working provenance annotations. Identity, selected text, missing IDs and alternative ledgers are bound.
    rows = sorted((uid, row["sourceSha256"], row["text"]) for uid,row in pack["entries"].items())
    data = [code, rows, sorted(pack["missingIds"]), pack["conflicts"]]
    hasher.update(json.dumps(data,sort_keys=True,ensure_ascii=False,separators=(",", ":")).encode() + b"\n")


def prepare(input_dir, output_dir):
    corpus, units = source(input_dir)
    policy = read(Path(".github/localization/continue.json"))["protectedDevelopmentRun"]
    cert = Path(".github/localization/implementation-61ec6015.crt.pem")
    if corpus["corpusSha256"] != policy["corpusSha256"] or hashlib.sha256(cert.read_bytes()).hexdigest() != policy["certificateSha256"]:
        raise ValueError("Unpinned development corpus or public recipient")
    selection_hash = hashlib.sha256()
    scope = corpus["targetLocales"]
    summary = read(input_dir / "recovered/coverage.json")
    if (summary["releaseAuthorized"] is not False or summary["nativeReviewPassed"] != 0 or
            len(scope) != len(set(scope)) or len(scope) != summary["inScopeCount"]):
        raise ValueError("Invalid current scope")
    rows = {row["locale"]: row for row in summary["coverage"]}
    if set(rows) != set(scope) or sum(row["draftEntries"] for row in rows.values()) != summary["draftEntries"]:
        raise ValueError("Invalid coverage ledger")
    # Only the source text and its identity are public. Authored and selected target text stay on this runner.
    write(output_dir / "corpus.json", {key: corpus[key] for key in ("schemaVersion","corpusSha256","targetLocales","units")})
    shutil.copyfile(input_dir / "registry.json", output_dir / "registry.json")
    for code in scope:
        pack = read(input_dir / "recovered" / (code + ".json"))
        selection_fingerprint(selection_hash, code, pack)
        selected = set(pack["entries"])
        missing = set(pack["missingIds"])
        if (pack["locale"] != code or pack["releaseAuthorized"] is not False or pack["corpusSha256"] != corpus["corpusSha256"]
                or selected & missing or selected | missing != units.keys() or len(selected) != rows[code]["draftEntries"]
                or any(units[uid] != row["sourceSha256"] for uid,row in pack["entries"].items())):
            raise ValueError("Invalid selected source partition: " + code)
        eligible = sorted(missing - pack["conflicts"].keys())
        if len(eligible) != rows[code]["missingWithoutConflicts"]:
            raise ValueError("Eligible count disagrees with the source ledger")
        write(output_dir / "recovered" / (code + ".json"), {"schemaVersion":1,"locale":code,
              "corpusSha256":corpus["corpusSha256"],"releaseAuthorized":False,"eligibleMissingIds":eligible})
    if selection_hash.hexdigest() != policy["selectionSha256"]:
        raise ValueError("Current selection and dispute ledgers differ from the protected development checkpoint")


def seal(prepared, workers, output_dir, certificate):
    corpus, units = source(prepared)
    if not workers.is_dir():
        raise ValueError("Worker did not produce a draft checkpoint")
    output_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        plaintext = Path(temporary) / "shard.zip"
        with zipfile.ZipFile(plaintext, "w", zipfile.ZIP_DEFLATED) as archive:
            count = 0
            for code in corpus["targetLocales"]:
                path = workers / (code + ".json")
                if not path.exists():
                    continue
                pack = read(path)
                allowed = set(read(prepared / "recovered" / (code + ".json"))["eligibleMissingIds"])
                if (pack.get("locale") != code or pack.get("releaseAuthorized") is not False
                        or not set(pack["entries"]).issubset(allowed)
                        or any(units.get(uid) != row.get("sourceSha256") for uid,row in pack["entries"].items())):
                    raise ValueError("Unrequested or stale draft in worker output")
                pack["corpusSha256"] = corpus["corpusSha256"]
                archive.writestr(code + ".json",json.dumps(pack,ensure_ascii=False))
                count += 1
            if not count:
                raise ValueError("No source-bound locale checkpoint to encrypt")
            if (workers / "receipt.json").is_file():
                archive.write(workers / "receipt.json", "receipt.json")
        envelope = output_dir / "drafts.cms"
        subprocess.run(["openssl","cms","-encrypt","-binary","-aes-256-gcm","-outform","DER",
                        "-in",str(plaintext),"-out",str(envelope),"-recip",str(certificate),
                        "-keyopt","rsa_padding_mode:oaep","-keyopt","rsa_oaep_md:sha256"],check=True)


def unseal(envelope, private_key, output_dir):
    if private_key.stat().st_mode & 0o077:
        raise ValueError("Decryption key must be owner-only")
    with tempfile.TemporaryDirectory() as temporary:
        plaintext = Path(temporary) / "shard.zip"
        subprocess.run(["openssl","cms","-decrypt","-binary","-inform","DER","-in",str(envelope),
                        "-inkey",str(private_key),"-out",str(plaintext)],check=True)
        with zipfile.ZipFile(plaintext) as archive:
            names = archive.namelist()
            if (not names or len(names) != len(set(names)) or archive.testzip() is not None
                    or any(not re.fullmatch(r"[A-Za-z0-9-]+\.json", n) for n in names)):
                raise ValueError("Invalid authenticated shard members")
            output_dir.mkdir(mode=0o700,parents=True,exist_ok=True)
            for name in names:
                with (output_dir / name).open("xb") as out:
                    out.write(archive.read(name))


if __name__ == "__main__":
    actions = argparse.ArgumentParser()
    sub = actions.add_subparsers(dest="action", required=True)
    for action, keys in (("prepare",("input","out")),("seal",("prepared","workers","out","certificate")),
                         ("open",("envelope","key","out"))):
        parser = sub.add_parser(action)
        for key in keys:
            parser.add_argument(key,type=Path)
    args = actions.parse_args()
    if args.action == "prepare":
        prepare(args.input,args.out)
    elif args.action == "seal":
        seal(args.prepared,args.workers,args.out,args.certificate)
    else:
        unseal(args.envelope,args.key,args.out)
