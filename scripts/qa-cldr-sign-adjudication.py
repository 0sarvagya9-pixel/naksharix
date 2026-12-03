"""Exercise a pinned CLDR ZIP and one or more real private draft ZIPs without writing to any of them."""
import argparse
from collections import Counter
from copy import deepcopy
from hashlib import file_digest, sha256
import importlib.util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from xml.etree import ElementTree

spec = importlib.util.spec_from_file_location("cldr_signs", Path(__file__).with_name("localization-cldr-sign-adjudication.py"))
signs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(signs)


def regression(archive):
    targets = {"fr", "it", "en", "hi", "hinglish", "tcy", "kfa", "grt", "trp", "fr-not-a-locale"}
    labels = signs.load_labels(archive, targets)
    assert set(labels) == {"fr", "it", "fr-not-a-locale"} and not labels["fr-not-a-locale"]
    assert all(signs.normal_form(record["text"]) not in signs.SIGNS.values()
               for locale in labels.values() for record in locale.values())
    with TemporaryDirectory() as directory:
        bad = Path(directory) / "corrupt.zip"
        bad.write_bytes(b"wrong version")
        try:
            signs.load_labels(bad, targets)
        except ValueError as exc:
            assert "pinned" in str(exc)
        else:
            raise AssertionError("Unverified CLDR accepted")
    uid = "zodiac.libra"
    name, ref, digest = signs.BINDINGS[uid]
    unit = {"id": uid, "source": name, "sourceRef": ref, "sourceSha256": digest}
    exact = labels["fr"][name]["text"]
    dispute = {"sourceSha256": digest, "existingRetained": False, "candidates": [exact, "unknown"]}
    base = {"schemaVersion": 1, "entries": {}, "missingIds": ["before", uid, "after"], "locale": "fr",
            "conflicts": {uid: dispute}, "releaseAuthorized": False, "corpusSha256": signs.CORPUS_SHA256}
    def apply_copy(pack, units=None, selected=None):
        clone = deepcopy(pack)
        return signs.apply(clone, units or {uid: unit}, labels["fr"] if selected is None else selected), clone
    evidence, clone = apply_copy(base)
    assert evidence[uid]["missingIndex"] == 1 and evidence[uid]["selection"] is None
    assert clone["missingIds"] == ["before", "after"] and clone["entries"][uid]["text"] == exact
    assert not signs.apply(clone, {uid: unit}, labels["fr"])

    protected = deepcopy(base)
    protected["entries"][uid] = {"sourceSha256": digest, "text": "prior", "reviewStatus": "NATIVE_REVIEW_PASSED"}
    protected["missingIds"].remove(uid)
    protected["conflicts"][uid]["existingRetained"] = True
    collision = deepcopy(base)
    collision["entries"]["mobile.shell.labelAries"] = {"text": exact.swapcase()}
    positions = [protected, collision, dict(base, locale="en"), dict(base, locale="tcy"), dict(base, conflicts={}),
                 dict(base, conflicts={uid: dict(dispute, candidates=[exact + " "])}),
                 dict(base, conflicts={uid: dict(dispute, candidates=[exact.swapcase()])}),
                 dict(base, conflicts={uid: dict(dispute, classification="HOLD")}),
                 dict(base, conflicts={uid: dict(dispute, sourceSha256="0"*64)}),
                 dict(base, conflicts={uid: dict(dispute, existingRetained=True)}),
                 dict(base, conflicts={"authored.unbound": dispute})]
    for pack in positions:
        result, after = apply_copy(pack)
        assert result == {} and after == pack
    for pack, units, table in [
        (dict(base, releaseAuthorized=True), {uid: unit}, labels["fr"]),
        (dict(base, corpusSha256="0"*64), {uid: unit}, labels["fr"]),
        (base, {uid: dict(unit, source="Aries")}, labels["fr"]),
        (base, {uid: dict(unit, sourceRef="other.ts")}, labels["fr"]),
        (base, {uid: dict(unit, sourceSha256="0"*64)}, labels["fr"]),
        (base, {uid: unit}, labels["it"]),
        (base, {uid: unit}, {name: labels["fr"]["Aries"]}),
    ]:
        before = deepcopy(pack)
        try:
            signs.apply(pack, units, table)
        except ValueError:
            assert pack == before
        else:
            raise AssertionError("Invalid sign/locale/corpus accepted")


def check_pack(path, cldr, tables):
    with path.open("rb") as stream, ZipFile(cldr) as unicode:
        archive_sha = file_digest(stream, "sha256").hexdigest()
        stream.seek(0)
        with ZipFile(stream) as archive:
            hashes = dict(line.split("  ", 1)[::-1] for line in archive.read("SHA256SUMS.txt").decode().splitlines())
            def checked(name):
                data = archive.read(name)
                assert sha256(data).hexdigest() == hashes[name]
                return json.loads(data)
            corpus = checked("source/corpus.json")
            units = {unit["id"]: unit for unit in corpus["units"]}
            assert corpus["corpusSha256"] == signs.CORPUS_SHA256
            assert {uid for uid, unit in units.items() if unit["source"] in signs.NAV} == set(signs.BINDINGS)
            locales = tuple(corpus["targetLocales"])
            if locales not in tables:
                tables[locales] = signs.load_labels(cldr, locales)
            by_locale, outcomes, secured = {}, Counter(), 0
            for code in locales:
                pack = checked(f"locales/{code}.json")
                original = deepcopy(pack)
                labels = tables[locales].get(code, {})
                evidence = signs.apply(pack, units, labels)
                assert not signs.apply(pack, units, labels)
                if evidence:
                    by_locale[code] = len(evidence)
                for uid, record in evidence.items():
                    previous, attestation = record["selection"], record["cldr"]
                    assert record["dispute"] == original["conflicts"][uid]
                    assert previous == original["entries"].get(uid)
                    assert record["wasMissing"] == (uid in original["missingIds"])
                    assert record["source"] == units[uid]["source"] and record["sourceRef"] == units[uid]["sourceRef"]
                    assert record["sourceSha256"] == sha256(record["source"].encode()).hexdigest()
                    assert signs.SIGNS[attestation["glyph"]] == record["source"].lower()
                    observed = record["dispute"]["candidates"] + ([previous["text"]] if previous else [])
                    assert pack["entries"][uid]["text"] == attestation["text"] in observed
                    assert pack["entries"][uid]["reviewStatus"] == signs.DRAFT
                    xml = unicode.read(attestation["xmlMember"])
                    assert sha256(xml).hexdigest() == attestation["xmlSha256"]
                    rows = ElementTree.fromstring(xml).findall("./annotations/annotation")
                    direct = [item.text for item in rows if item.get("cp") == attestation["glyph"]
                              and item.get("type") == "tts" and not item.get("alt")
                              and item.get("draft", "approved") == "approved"]
                    assert direct == [attestation["text"]]

                    license_info = attestation["license"]
                    assert sha256(unicode.read(license_info["member"])).hexdigest() == license_info["sha256"]
                    assert license_info["text"] == unicode.read("LICENSE").decode("utf-8-sig")
                    assert attestation["archiveSha256"] == signs.ARCHIVE_SHA256
                    pack["conflicts"][uid] = record["dispute"]
                    if previous is None:
                        outcomes["filled"] += 1
                        del pack["entries"][uid]
                    else:
                        outcomes["corroborated" if previous["text"] == attestation["text"] else "replaced"] += 1
                        pack["entries"][uid] = previous
                for index, uid in sorted((r["missingIndex"], uid) for uid, r in evidence.items() if r["wasMissing"]):
                    pack["missingIds"].insert(index, uid)
                assert pack == original, f"Could not restore {code} using returned evidence"
                secured += 1
    assert sum(outcomes.values()) > 0
    return {"archive": str(path), "sha256": archive_sha, "verifiedPacks": secured,
            "observations": outcomes, "changedByLocale": by_locale, "nativeReviewPassed": 0}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cldr", type=Path)
    parser.add_argument("private", type=Path, nargs="+")
    args = parser.parse_args()
    regression(args.cldr)
    tables = {}
    for source in args.private:
        print(json.dumps(check_pack(source, args.cldr, tables), sort_keys=True), flush=True)
