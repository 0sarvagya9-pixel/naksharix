"""Read authenticated private inference shards and append source-bound, previously missing drafts."""
import argparse
from collections import Counter
import hashlib
import fcntl
import importlib.util
import json
import os
from pathlib import Path
import re
import tempfile
import zipfile


def module(filename):
    spec = importlib.util.spec_from_file_location(filename, Path(__file__).with_name(filename + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


private = module("localization-private-shards")
indic = module("localization-indic-recovery")
mt = indic.base
semantic = module("localization-entity-review")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def signed_zip(meta, wave, head, run):
    aid = meta["id"]
    require(type(aid) is int and aid > 0 and meta["head"] == head and meta["run"] == run,
            "Wrong artifact run or head")
    path = wave / "zips" / f"{aid}.zip"
    require(path.stat().st_size == meta["bytes"] and "sha256:" + mt.sha_file(path) == meta["digest"],
            "GitHub artifact bytes differ from the verified digest")
    return zipfile.ZipFile(path)


def read_grant(wave, meta, head, run, corpus):
    require(meta["name"] == f"scoped-source-input-{head}", "Unexpected grant artifact")
    with signed_zip(meta, wave, head, run) as archive:
        require(archive.testzip() is None, "Damaged source grant ZIP")
        source = json.loads(archive.read("corpus.json"))
        require(source == {k: corpus[k] for k in ("schemaVersion", "corpusSha256", "targetLocales", "units")},
                "Source grant differs from the private baseline")
        expected = {"corpus.json", "registry.json"} | {f"recovered/{code}.json" for code in corpus["targetLocales"]}
        require(len(archive.namelist()) == len(expected) and set(archive.namelist()) == expected,
                "Unexpected source grant files")
        grants = {}
        for code in corpus["targetLocales"]:
            grant = json.loads(archive.read(f"recovered/{code}.json"))
            require(set(grant) == {"schemaVersion", "locale", "corpusSha256", "releaseAuthorized", "eligibleMissingIds"}
                    and grant["locale"] == code and grant["schemaVersion"] == 1
                    and grant["corpusSha256"] == corpus["corpusSha256"] and grant["releaseAuthorized"] is False,
                    "Invalid missing-ID grant: " + code)
            ids = grant["eligibleMissingIds"]
            require(ids == sorted(set(ids)), "Duplicate/unsorted grant for " + code)
            grants[code] = set(ids)
    return grants


def decode(wave, meta, head, run, private_key):
    with signed_zip(meta, wave, head, run) as archive:
        require(archive.namelist() == ["drafts.cms"] and archive.testzip() is None, "Unexpected encrypted shard layout")
        with tempfile.TemporaryDirectory(dir=wave) as temporary:
            temp = Path(temporary)
            envelope = temp / "drafts.cms"
            envelope.write_bytes(archive.read("drafts.cms"))
            extracted = temp / "opened"
            private.unseal(envelope, private_key, extracted)
            return {f.stem: json.loads(f.read_bytes()) for f in extracted.iterdir()}


def append_entries(pack, eligible, entries):
    require(set(entries) <= eligible and not (pack["entries"].keys() & entries.keys())
            and not (pack["conflicts"].keys() & entries.keys()), "Attempted to displace existing or disputed drafts")
    pack["entries"].update(entries)
    pack["missingIds"] = [uid for uid in pack["missingIds"] if uid not in entries]


def select_worker(data, code, engine, source_sha, worker_sha, grant, units, prior):
    require(set(data) == {"receipt", code}, "Unanticipated language or worker files")
    output, receipt = data[code], data["receipt"]
    model, revision = (indic.MODEL, indic.REV) if engine == "indic" else (mt.REPO, mt.REVISION)
    for item in (output, receipt):
        require(item["schemaVersion"] == 1 and item["model"] == model and item["revision"] == revision
                and item["sourceSha256"] == worker_sha and item["releaseAuthorized"] is False,
                "Unpinned worker, source or release state")
    require(output["locale"] == code and output["corpusSha256"] == source_sha
            and receipt["nativeReviewPassed"] == 0 and receipt["providerCalls"] == 0, "Invalid target or review state")
    if engine == "indic":
        require(output["targetTag"] == indic.TARGETS[code][0] and receipt["adapter"] == "BHASHANTAR",
                "Invalid Indic model target")
    else:
        require(receipt["requested"] == [code], "Unanticipated standard target")
    require(set(output["entries"]) <= grant, "Worker returned an ID outside the source grant")
    selected, held = {}, {}
    # Reject collisions with untouched baseline signs, even when a shard contains only one new sign.
    signs = {}
    for uid, row in (prior | output["entries"]).items():
        if uid.startswith("zodiac."):
            signs.setdefault(row["text"].strip().casefold(), []).append(uid)
    for uid, row in output["entries"].items():
        unit = units[uid]
        require(row["sourceSha256"] == unit["sourceSha256"]
                and row.get("reviewStatus") in {"DRAFT_NATIVE_REVIEW_REQUIRED", "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"},
                "Unbound or unexpectedly qualified row " + uid)
        text = row["text"]
        reason = (indic.validated(unit, text, code) if engine == "indic" else mt.valid(unit, text, code))
        if uid.startswith("zodiac.") and len(signs[text.strip().casefold()]) > 1:
            reason = "DUPLICATE_ZODIAC_LABEL"
        if reason:
            held[uid] = reason
        else:
            selected[uid] = {**row, "reviewStatus": "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED",
                             "origin": row.get("origin", "PROTECTED_MISSING_ONLY_MODEL_DRAFT")}
    rejections = {}
    for row in output["rejected"]:
        uid = row["id"]
        require(uid in grant and row.get("sourceSha256", units[uid]["sourceSha256"]) == units[uid]["sourceSha256"],
                "Unbound worker rejection")
        if uid not in selected:
            rejections[uid] = row["reason"]
    return selected, {**rejections, **held}, {"model": model, "revision": revision, "status": receipt["status"],
            "returned": len(output["entries"]), "additionalValidationHolds": held, "worker": receipt.get("results", [])}


def read_hinglish(directory, source_sha, grant, units):
    packet = mt.read(directory / "hinglish.json")
    proof = mt.read(directory / "attested-terms.json")
    require(packet["locale"] == "hinglish" and packet["corpusSha256"] == source_sha and set(packet["entries"]) <= grant,
            "Invalid separate Hinglish source grant")
    for value in [packet, proof]:
        require(value["releaseAuthorized"] is False and value["nativeReviewPassed"] == 0, "Invalid Hinglish review")
    for uid, item in proof["entries"].items():
        require(uid in packet["entries"] and all(packet["entries"][uid][k] == item[k] for k in ["text","sourceSha256"])
                and item["text"] == units[uid]["source"] and item["reference"], "Missing exact Roman label evidence")
    allowed = mt.HINGLISH_SHARED_LABELS.copy()
    try:
        mt.HINGLISH_SHARED_LABELS.update(proof["entries"])
        for uid, row in packet["entries"].items():
            require(row["sourceSha256"] == units[uid]["sourceSha256"] and mt.valid(units[uid], row["text"], "hinglish") is None,
                    "Invalid Hinglish draft " + uid)
    finally:
        mt.HINGLISH_SHARED_LABELS = allowed
    return packet["entries"], proof



def read_regional(directory, code, source_sha, grant, units):
    packet = mt.read(directory / (code + ".json"))
    require(packet.get("schemaVersion") == 1 and packet.get("locale") == code
            and packet.get("corpusSha256") == source_sha and packet.get("releaseAuthorized") is False
            and packet.get("nativeReviewPassed") == 0, "Invalid regional lexical evidence")
    entries = {}
    for uid, row in packet["entries"].items():
        require(uid in grant and units[uid]["sourceSha256"] == row["sourceSha256"]
                and row.get("reviewStatus") == "DRAFT_NATIVE_REVIEW_REQUIRED" and row.get("sourceEvidence")
                and mt.valid(units[uid], row["text"], code) is None, "Invalid lexical entry: " + code + "/" + uid)
        entries[uid] = {**row, "origin":"SOURCE_ATTESTED_REGIONAL_LEXICAL_DRAFT"}
    return entries, packet

def editorial_additions(directory, code, source_sha, grant, units, covered):
    packet = mt.read(directory / (code + ".json"))
    require(packet.get("schemaVersion") == 1 and packet.get("locale") == code
            and packet.get("corpusSha256") == source_sha and packet.get("releaseAuthorized") is False
            and packet.get("nativeReviewPassed") == 0 and packet.get("provenance"), "Invalid editorial evidence")
    entries = packet["entries"]
    require(set(entries) <= grant and not (entries.keys() & covered), "Editor would replace a selected draft")
    for uid, row in entries.items():
        unit = units[uid]
        evidence = row.get("sourceEvidence", {})
        require(row.get("sourceSha256") == unit["sourceSha256"] and evidence.get("english") == unit["source"]
                and evidence.get("sourceRef") in [unit["sourceRef"], *unit.get("sourceRefs", [])]
                and row.get("reviewStatus") == "DRAFT_NATIVE_REVIEW_REQUIRED"
                and row.get("origin") == "SOURCE_BOUND_EDITORIAL_DRAFT"
                and mt.valid(unit, row["text"], code) is None, "Invalid source-bound editorial entry " + uid)
    return entries, packet


def export(args):
    wave, baseline = args.wave, args.baseline
    plan = mt.read(args.plan)
    policy = mt.read(".github/localization/continue.json")["protectedDevelopmentRun"]
    head, run = args.head, args.run
    require(bool(re.fullmatch("[a-f0-9]{40}", head)) and run > 0, "Invalid remote run identity")
    planned = {f"scoped-corpus-drafts-{r['shard']}-{head}": ("standard",r["locales"])
               for r in plan["standardMatrix"]["include"]}
    planned.update({f"scoped-indic-drafts-{r['locale']}-{head}": ("indic",r["locale"])
                    for r in plan["indicMatrix"]["include"]})
    require(len(planned) == len(set(code for _,code in planned.values())), "Overlapping worker scopes")
    metas = [mt.read(path) for path in sorted((wave / "meta").glob("*.json"))]
    require(len(metas) == len({m["id"] for m in metas}) == len({m["name"] for m in metas}),
            "Duplicate authenticated artifacts")
    by_name = {m["name"]:m for m in metas}
    grant_meta = by_name.pop(f"scoped-source-input-{head}")
    require(set(by_name) <= planned.keys(), "Unexpected worker artifact names")
    require(args.partial or set(by_name) == planned.keys(), "Incomplete worker artifacts")
    by_code = {planned[name][1]:(planned[name][0], meta) for name, meta in by_name.items()}
    regional = {p.stem for p in args.regional.glob("*.json")} if args.regional else set()
    editorial = {p.stem for p in args.editorial_missing.glob("*.json")} if args.editorial_missing else set()
    require(editorial <= by_code.keys(), "Editorial result must follow its scoped worker")
    blocked = {item["code"] for item in plan["modelSupportBlocked"]}
    require(regional <= blocked and regional.isdisjoint(by_code), "Unexpected independent lexical target")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(baseline) as before, tempfile.NamedTemporaryFile(dir=args.output.parent, delete=False) as temp:
        path = Path(temp.name)
        try:
            hashes = {}
            ledger = hashlib.sha256()
            original_corpus = before.read("source/corpus.json")
            corpus = json.loads(original_corpus)
            source_sha = corpus["corpusSha256"]
            expected = {name:sha for sha,name in [line.split("  ",1) for line in before.read("SHA256SUMS.txt").decode().splitlines()]}
            require(expected["source/corpus.json"] == digest(original_corpus) and policy["corpusSha256"] == source_sha
                    and plan["corpusSha256"] == source_sha and len(corpus["targetLocales"]) == plan["inScope"],
                    "Unverified source baseline")
            units = {u["id"]:u for u in corpus["units"]}
            identities = semantic.entity_groups(units)
            country_names, cldr = semantic.territories(corpus["targetLocales"])
            explicit = semantic.load_decisions(args.semantic, source_sha)
            astronomy = semantic.astronomical_catalogues(args.astronomical_catalogues)
            worker_sha = mt.sha_text(json.dumps(sorted(corpus["units"], key=mt.priority), ensure_ascii=False, separators=(",",":")))
            grants = read_grant(wave, grant_meta, head, run, corpus)
            summary_bytes = before.read("evidence/coverage.json")
            require(digest(summary_bytes) == expected["evidence/coverage.json"], "Invalid baseline coverage")
            summary = json.loads(summary_bytes)
            rows = {r["locale"]:r for r in summary["coverage"]}
            reviews = {"run":run, "head":head, "sourceArtifact":grant_meta, "corpusSha256":source_sha,
                       "selectionBaseline":policy["selectionSha256"], "nativeReviewPassed":0, "releaseAuthorized":False,
                       "scheduledShards":len(planned), "returnedShards":len(by_name),
                       "outstandingShards":sorted(set(planned)-by_name.keys()), "workers":[]}
            total_model = total_authored = total_lexical = total_semantic_repairs = total_semantic_holds = 0
            total_editorial = 0
            correction_origins=Counter()
            astronomical_rows = astronomical_retained = 0
            with zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as result:
                def put(name, data):
                    hashes[name] = digest(data)
                    result.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=5)
                put("source/corpus.json", original_corpus)
                for code in corpus["targetLocales"]:
                    filename = f"locales/{code}.json"
                    content = before.read(filename)
                    require(digest(content) == expected[filename], "Invalid baseline locale bytes: " + code)
                    pack = json.loads(content)
                    private.selection_fingerprint(ledger, code, pack)
                    before_count = len(pack["entries"])
                    require(pack["corpusSha256"] == source_sha and pack["locale"] == code and pack["releaseAuthorized"] is False
                            and set(pack["missingIds"]) - pack["conflicts"].keys() == grants[code]
                            and before_count == rows[code]["draftEntries"], "Baseline/grant mismatch: " + code)
                    additions = {}
                    if code in by_code:
                        engine, meta = by_code[code]
                        returned = decode(wave, meta, head, run, args.key)
                        additions, rejected, evidence = select_worker(returned, code, engine, source_sha, worker_sha,
                                                                      grants[code], units, pack["entries"])
                        validate = lambda unit,text: (indic.validated(unit,text,code) if engine == "indic" else mt.valid(unit,text,code))
                        held, corrected, audit = semantic.decisions(additions, pack["entries"], pack["conflicts"], units, code,
                                                              identities, country_names[code], cldr, explicit, validate)
                        rejected.update(held)
                        for uid in held: del additions[uid]
                        additions.update(corrected)
                        correction_origins.update(row["origin"] for row in corrected.values())
                        if audit: put(f"evidence/semantic-review/{code}.json", encode(audit))
                        total_semantic_holds += len(held)
                        total_semantic_repairs += len(corrected)
                        reviews["workers"].append({"locale":code, "artifact":meta, "accepted":len(additions), **evidence,
                                                   "semanticHolds":len(held), "semanticRepairs":len(corrected),
                                                   "correctionOrigins":dict(Counter(row["origin"] for row in corrected.values())),
                                                   "rejectionReasons":dict(Counter(rejected.values()))})
                        if rejected:
                            put(f"evidence/worker-rejections/{code}.json", encode(rejected))
                        total_model += len(additions) - len(corrected)
                        rows[code]["protectedModelDraftsAdded"] = len(additions) - len(corrected)
                        rows[code]["semanticHolds"] = len(held)
                        rows[code]["sourceBoundModelRepairs"] = len(corrected)
                        rows[code]["sourceAttestedModelRepairs"] = sum(row["origin"] == "SOURCE_ATTESTED_MODEL_CORRECTION" for row in corrected.values())
                        attested = semantic.astronomical_additions(code, units, identities, grants[code], pack["entries"],
                                                                  additions, returned[code]["entries"], rejected, astronomy, validate)
                        additions.update(attested)
                        retained = sum(row["reviewStatus"] == "RETAINED_DISPLAY_TERM" for row in attested.values())
                        astronomical_rows += len(attested)
                        astronomical_retained += retained
                        rows[code]["astronomicalDisplayAdded"] = len(attested)
                        rows[code]["astronomicalRetainedAdded"] = retained
                    if code in editorial:
                        authored, proof = editorial_additions(args.editorial_missing, code, source_sha, grants[code], units, additions.keys())
                        additions.update(authored)
                        put(f"evidence/editorial-missing/{code}.json", encode(proof))
                        rows[code]["sourceBoundEditorialMissingAdded"] = len(authored)
                        total_editorial += len(authored)
                    if code == "hinglish" and args.hinglish:
                        additions, proof = read_hinglish(args.hinglish, source_sha, grants[code], units)
                        put("evidence/hinglish-retained-terms.json", encode(proof))
                        total_authored = len(additions)
                        rows[code]["sourceBoundHinglishAdded"] = total_authored
                        reviews["hinglish"] = {"sourceBound":total_authored, "attestedRetainedLabels":len(proof["entries"])}
                    if code in regional:
                        additions, evidence = read_regional(args.regional, code, source_sha, grants[code], units)
                        put(f"evidence/regional-lexical/{code}.json", encode(evidence))
                        total_lexical += len(additions)
                        rows[code]["sourceAttestedRegionalAdded"] = len(additions)
                    if additions:
                        append_entries(pack, grants[code], additions)
                        for field in ("draftEntries", "recovered", "unconflictedDraftEntries"):
                            rows[code][field] += len(additions)
                        for field in ("missing", "missingWithoutConflicts"):
                            rows[code][field] -= len(additions)
                    require(len(pack["entries"]) == rows[code]["draftEntries"] and len(pack["missingIds"]) == rows[code]["missing"]
                            and len(pack["conflicts"]) == rows[code]["conflicts"], "Post-run coverage mismatch: " + code)
                    put(filename, encode(pack) if additions else content)
                require(ledger.hexdigest() == policy["selectionSha256"], "Private baseline selection fingerprint mismatch")
                for field in ["draftEntries","missing","unconflictedDraftEntries","missingWithoutConflicts"]:
                    summary[field] = sum(row[field] for row in rows.values())
                summary.update({"protectedModelDraftsAdded":total_model, "sourceBoundHinglishAdded":total_authored, "sourceAttestedRegionalAdded":total_lexical})
                reviews.update({"modelDraftsAdded":total_model, "authoredHinglishAdded":total_authored, "sourceAttestedRegionalAdded":total_lexical})
                for record in [summary, reviews]:
                    record.update({"sourceBoundEditorialMissingAdded":total_editorial, "sourceBoundModelRepairs":total_semantic_repairs, "sourceAttestedModelRepairs":correction_origins["SOURCE_ATTESTED_MODEL_CORRECTION"],
                                   "modelCorrectionOrigins":dict(correction_origins), "semanticHolds":total_semantic_holds,
                                   "astronomicalDisplayAdded":astronomical_rows, "astronomicalRetainedAdded":astronomical_retained})
                if args.semantic: put("evidence/semantic-decisions.json", args.semantic.read_bytes())
                if args.astronomical_catalogues:
                    for name in ["kstars-planets.json","stellarium-planets.json"]:
                        put("evidence/astronomy/"+name, (args.astronomical_catalogues / name).read_bytes())
                put("evidence/protected-wave.json", encode(reviews))
                put("evidence/coverage.json", encode(summary))
                result.writestr(zipfile.ZipInfo("SHA256SUMS.txt"), "".join(f"{sha}  {name}\n" for name,sha in hashes.items()), compress_type=zipfile.ZIP_DEFLATED, compresslevel=5)
            temp.flush()
            with zipfile.ZipFile(path) as check:
                require(check.testzip() is None and all(digest(check.read(name)) == sha for name,sha in hashes.items()),
                        "Final archive failed readback")
            os.replace(path, args.output)
        finally:
            path.unlink(missing_ok=True)
    print(json.dumps({"archive":str(args.output), "sha256":mt.sha_file(args.output), "returnedShards":len(by_name),
                      "scheduledShards":len(planned), "modelAdditions":total_model, "authoredHinglish":total_authored, "regionalLexical":total_lexical, "semanticHolds":total_semantic_holds, "sourceBoundModelRepairs":total_semantic_repairs, "correctionOrigins":dict(correction_origins),
                      "astronomicalDisplayAdded":astronomical_rows,"astronomicalRetainedAdded":astronomical_retained,
                      "sourceBoundEditorialMissingAdded":total_editorial, "selected":summary["draftEntries"], "missing":summary["missing"], "conflicts":summary["conflicts"]}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(__doc__)
    for opt in ["wave","baseline","plan","key","output"]:
        parser.add_argument("--" + opt, type=Path, required=True)
    parser.add_argument("--head", required=True)
    parser.add_argument("--run", type=int, required=True)
    parser.add_argument("--hinglish", type=Path)
    parser.add_argument("--astronomical-catalogues", type=Path, help="Independent, blob-bound astronomical translation references.")
    parser.add_argument("--editorial-missing", type=Path, help="Source-bound editorial drafts for still-missing IDs after their worker returned.")
    parser.add_argument("--semantic", type=Path, help="Exact source and candidate-hash-bound editor decisions.")
    parser.add_argument("--regional", type=Path, help="Independent source-attributed entries for model-unsupported targets.")
    parser.add_argument("--partial", action="store_true", help="Allow a development checkpoint while workers are outstanding.")
    options = parser.parse_args()
    options.output.parent.mkdir(parents=True, exist_ok=True)
    with (options.output.parent / ("." + options.output.name + ".lock")).open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        export(options)
