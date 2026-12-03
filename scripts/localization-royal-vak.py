"""Generate private, source-hash-bound Bengali Royal editorial machine drafts with offline Vak.

Run with --help for inputs. CTranslate2 and tokenizers are opt-in inference dependencies.
Public source strings only. No edition is enabled. Existing selections and disputes are skipped.
"""
import argparse
from collections import defaultdict
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import subprocess

SCRIPT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("offline_mt", SCRIPT / "localization-offline-mt.py")
qa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)

MODEL = {
    "id": "shunyalabs/vak-translate-1.3b-ct2",
    "revision": "ca40bc46f5ecd1f8b71566f0474bd8c745c892de",
    "url": "https://huggingface.co/shunyalabs/vak-translate-1.3b-ct2/tree/ca40bc46f5ecd1f8b71566f0474bd8c745c892de",
    "attribution": "Shunya Labs, Vak Translate 1.3B. English to Bengali inference by NAKSHARIX, with protected literal restoration and automated filtering.",
    "license": "CC-BY-SA-4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "fileSha256": {
        "shared_vocabulary.json": "7ce586078a3e5606114dc8f56929eff8513901b7bf503e05ed85aa0c7acbc11b",
        "config.json": "8f6496adfc930cbfecbe8281112197705c488fab47d34b4829b06d7f478909af",
        "model.bin": "52fcd4dc144d57fa8b0f6968b735a0f2533ecc6a5085f33c5d7c013e8cd26bc2",
        "tokenizer.json": "b22bd289f05b40cadc8bf62e8fdd418cd5ee9ccb20bab1fc1133f7638c965aa6",
    },
}
BN = "ben_Beng"
HI = "hin_Deva"
LANG_CONTROLS = ["The Moon is in the first house.", "Your birth date is used in this report."]


def sha256_bytes(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def verify_model(directory):
    for name, digest in MODEL["fileSha256"].items():
        if sha256_bytes(directory / name) != digest:
            raise ValueError(f"Unrecognized model asset: {name}")


def create_inference(directory, threads):
    import ctranslate2
    from tokenizers import Tokenizer
    tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
    translator = ctranslate2.Translator(str(directory), device="cpu", compute_type="int8",
                                       inter_threads=1, intra_threads=threads)

    def infer(texts, targets):
        inputs = []
        for text in texts:
            tokens = tokenizer.encode(text).tokens
            if tokens[0] != "eng_Latn":
                tokens.insert(0, "eng_Latn")
            if tokens[-1] != "</s>":
                tokens.append("</s>")
            inputs.append(tokens)
        results = translator.translate_batch(inputs, target_prefix=[[target] for target in targets],
                                             beam_size=2, max_decoding_length=168, return_end_token=True)
        outputs = []
        for result in results:
            tokens = result.hypotheses[0]
            outputs.append({"tokens": tokens, "text": tokenizer.decode(
                [tokenizer.token_to_id(token) for token in tokens], skip_special_tokens=True)})
        return outputs
    return infer


def checked_controls(infer):
    sources = LANG_CONTROLS * 2
    targets = [BN, BN, HI, HI]
    rows = [{"source": s, "target": t, "result": r} for s, t, r in zip(sources, targets, infer(sources, targets))]
    for index in range(2):
        bn, hi = rows[index]["result"]["text"], rows[index+2]["result"]["text"]
        if (not re.search("[অ-হ]", bn) or re.search("[ऄ-ह]", bn) or not re.search("[ऄ-ह]", hi)
                or re.search("[অ-হ]", hi) or bn == hi):
            raise ValueError("Bengali/Hindi contrast control failed")
    return rows


def select_inputs(corpus, baseline, prior):
    if (baseline["locale"] != "bn" or baseline["corpusSha256"] != corpus["corpusSha256"]
            or baseline["releaseAuthorized"] or prior["locale"] != "bn"):
        raise ValueError("Mismatched corpus, locale, or staged selection")
    units = {row["id"]: row for row in corpus["units"]}
    excluded = set(prior["disputedIds"]) | {row["id"] for row in prior["invalid"]}
    grouped = defaultdict(dict)
    for royal in prior["missingIds"]:
        if royal in excluded:
            continue
        link = corpus["royalEditorial"]["bindings"][royal]
        identifier = link["id"]
        if identifier in baseline["entries"] or identifier in baseline["conflicts"]:
            continue
        unit = units[identifier]
        if link["sourceSha256"] != unit["sourceSha256"] or qa.sha_text(unit["source"]) != unit["sourceSha256"]:
            raise ValueError(f"Unbound source: {identifier}")
        grouped[unit["source"]][identifier] = unit
    return grouped


def decode(unit, result, literals):
    if not result["tokens"] or result["tokens"][0] != BN or result["tokens"][-1] != "</s>":
        return None, "INCOMPLETE_GENERATION"
    text = result["text"].strip()
    if literals:
        text = qa.restore_protected(text, literals)
        if text is None:
            return None, "PROTECTED_MASK_CHANGED"
    if re.search("[ऄ-ह]", text) or not re.search("[অ-হ]", text):
        return None, "WRONG_SCRIPT"
    if qa.repeated_cycles(text, 6) >= 5:
        return None, "REPETITION"
    if len(unit["source"].split()) >= 12 and len(text.split()) < len(unit["source"].split()) * 0.35:
        return None, "POSSIBLE_OMISSION"
    return text, qa.valid(unit, text, "bn")


def generate(corpus, baseline, prior, infer, controls, output, batch_size):
    grouped = select_inputs(corpus, baseline, prior)
    output.mkdir(parents=True, exist_ok=True)
    controls = [{"source": row["source"], "target": row["target"], "text": row["result"]["text"]} for row in controls]
    base = {"schemaVersion": 1, "locale": "bn", "corpusSha256": corpus["corpusSha256"],
            "royalFingerprint": corpus["royalEditorial"]["fingerprint"], "releaseAuthorized": False,
            "nativeReviewPassed": 0, "model": MODEL, "target": BN, "sourceLanguage": "eng_Latn",
            "decoding": {"beamSize": 2, "maxDecodingLength": 168, "computeType": "int8"}}
    entries, rejected = {}, {}
    sources = sorted(grouped, key=lambda source: (len(source), source))
    previous = output / "candidates.json"
    receipt = output / "receipt.json"
    if previous.is_file() and receipt.is_file():
        saved, record = qa.read(previous), qa.read(receipt)
        for artifact in (saved, record):
            if (artifact.get("corpusSha256") != base["corpusSha256"]
                    or artifact.get("model", {}).get("revision") != MODEL["revision"]
                    or artifact.get("locale") != "bn"):
                raise ValueError("Checkpoint identity does not match")
        for source in sources:
            for unit in grouped[source].values():
                identifier = unit["id"]
                row = saved["entries"].get(identifier)
                if row and row.get("sourceSha256") == unit["sourceSha256"] and not qa.valid(unit, row["text"], "bn"):
                    entries[identifier] = row
                elif identifier in record["rejectedIds"]:
                    rejected[identifier] = record["rejectedIds"][identifier]
    pending = [s for s in sources if any(i not in entries and i not in rejected for i in grouped[s])]
    for offset in range(0, len(pending), batch_size):
        batch = pending[offset:offset+batch_size]
        masked = [qa.mask_protected(source) or (source, []) for source in batch]
        outputs = infer([text for text, _ in masked], [BN] * len(batch))
        for source, (_, literals), result in zip(batch, masked, outputs):
            for unit in grouped[source].values():
                text, error = decode(unit, result, literals)
                identifier = unit["id"]
                if error:
                    rejected[identifier] = error
                else:
                    entries[identifier] = {"sourceSha256": unit["sourceSha256"], "text": text,
                                           "origin": "VAK_CT2_BENGALI_MACHINE_DRAFT",
                                           "reviewStatus": "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"}
        qa.write(output / "candidates.json", {**base, "entries": dict(sorted(entries.items()))})
        qa.write(output / "receipt.json", {**base, "controls": controls, "promptCount": len(sources),
                 "processedPrompts": len(sources) - len(pending) + min(offset+batch_size, len(pending)), "acceptedIds": len(entries),
                 "rejectedIds": dict(sorted(rejected.items()))})
        print(f"{len(sources) - len(pending) + min(offset+batch_size, len(pending))}/{len(sources)} prompts; {len(entries)} accepted, {len(rejected)} withheld", flush=True)


TERMS = [
    (r"\b(?:ascendant|lagna)\b", r"লগ্ন|লগন|উদয়|উদিত|আরোহী|অ্যাসেন্ড্যান্ট|অ্যাসেনডেন্ট"),
    (r"\b(?:zodiac|moon|sun|natal|relative|three)[- ]signs?\b|\bsign (?:sequence|ruler)\b", r"রাশি"),
    (r"\bantardasha\b", r"অন্তর্দশা|অন্তরদশা|অন্তর্দাশা|অন্তরদাশা|অন্তর্দশ|অন্তর দশা|আন্তর্দশা"),
    (r"\bpratyantar\b", r"প্রত্যন্তর|প্রত্যন্তর্দশা|প্রত্যান্তর|প্রত্যন্ত"),
    (r"\bmercury\b", r"বুধ|মার্কারি"),
    (r"\bmoon\b", r"চন্দ্র|চাঁদ|শশী|চান্দ্র|লুনার"),
    (r"\blunar nodes?\b", r"নোড|পাত|রাহু|কেতু"),
]


def domain_exclusion(unit, text, known):
    source = unit["source"]
    record = known.get(unit["sourceSha256"])
    if record and record["text"] == text:
        return record["reason"]
    if source.count("|") != text.count("|") or ("A–Z" in source and not re.search(r"A\s*[-–—]\s*Z", text)):
        return "LOST_STRUCTURAL_DELIMITER"
    if "?" in source and "?" not in text:
        return "QUESTION_OMITTED"
    if re.search(r"\byogas?\b", source, re.I) and "যোগব্যায়াম" in text:
        return "EXERCISE_FOR_ASTROLOGICAL_YOGA"
    if re.search(r"\bhouses?\b", source, re.I) and re.search(r"বাড়ি|বাড়ী", text):
        return "RESIDENCE_FOR_ASTROLOGICAL_HOUSE"
    for pattern, target in TERMS:
        if re.search(pattern, source, re.I) and not re.search(target, text):
            return "UNCONFIRMED_ASTROLOGICAL_TERM"
    return None


def finalize(corpus, baseline, prior, output):
    packet = qa.read(output / "candidates.json")
    record = qa.read(output / "receipt.json")
    if record["processedPrompts"] != record["promptCount"]:
        raise ValueError("Incomplete inference checkpoint")
    if (packet["corpusSha256"] != corpus["corpusSha256"] or record["corpusSha256"] != packet["corpusSha256"]
            or record["model"]["revision"] != MODEL["revision"] or packet["model"]["revision"] != MODEL["revision"]):
        raise ValueError("Mismatched source or model checkpoints")
    quality_dir = SCRIPT.parent / "lib/localization/draft-corpus/quality/vak-bengali-royal"
    known = qa.read(quality_dir / "excluded-pairs.json")
    grouped = select_inputs(corpus, baseline, prior)
    eligible = {i: unit for units in grouped.values() for i, unit in units.items()}
    if set(eligible) != set(packet["entries"]) | set(record["rejectedIds"]) or set(packet["entries"]) & set(record["rejectedIds"]):
        raise ValueError("Checkpoint coverage does not match eligible source IDs")
    accepted, withheld = {}, dict(record["rejectedIds"])
    for identifier, row in packet["entries"].items():
        unit = eligible[identifier]
        if row["sourceSha256"] != unit["sourceSha256"]:
            raise ValueError("Stale candidate: "+identifier)
        reason = qa.valid(unit, row["text"], "bn") or domain_exclusion(unit, row["text"], known)
        if reason:
            withheld[identifier] = reason
        else:
            accepted[identifier] = row
    header = {k: v for k,v in packet.items() if k != "entries"}
    header.update({"model": MODEL, "candidateLicense": "CC-BY-SA-4.0", "nativeReviewPassed": 0,
                   "releaseAuthorized": False, "reviewStatus": "MACHINE_DRAFT_NATIVE_REVIEW_REQUIRED"})
    qa.write(output / "bn.json", {**header, "entries": accepted})
    qa.write(output / "final-receipt.json", {**header, "controls": record["controls"],
        "distinctSourcePrompts": len(grouped), "eligibleIds": len(eligible), "preexistingRoyalPositions": len(prior["entries"]),
        "preexistingDisputedRoyalPositions": len(prior["disputedIds"]), "acceptedIds": len(accepted),
        "withheld": dict(sorted(withheld.items())), "exclusionsSha256": sha256_bytes(quality_dir / "excluded-pairs.json")})
    print(f"Final source-bound Bengali machine draft: {len(accepted)} accepted, {len(withheld)} withheld.")



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model-dir", type=Path, help="Pinned local CT2 model assets (inference only)")
    parser.add_argument("--finalize-only", action="store_true", help="Recheck finished checkpoints without loading the model")
    for name in ("corpus", "baseline", "output"):
        parser.add_argument("--"+name, type=Path, required=True)
    parser.add_argument("--threads", type=int, default=2)
    parser.add_argument("--batch-size", type=int, default=1)
    args = parser.parse_args()
    if args.batch_size < 1 or args.threads < 1:
        parser.error("threads and batch-size must be positive")
    args.output.mkdir(parents=True, exist_ok=True)
    prior_path = args.output / "prior.json"
    subprocess.run(["node", str(SCRIPT / "royal-edition.mjs"), "from-corpus",
                    str(args.corpus.resolve()), str(args.baseline.resolve()), str(prior_path.resolve())], check=True, cwd=SCRIPT.parent)
    corpus, baseline, prior = qa.read(args.corpus), qa.read(args.baseline), qa.read(prior_path)
    if not args.finalize_only:
        if not args.model_dir:
            parser.error("Inference requires --model-dir")
        verify_model(args.model_dir)
        infer = create_inference(args.model_dir, args.threads)
        controls = checked_controls(infer)
        generate(corpus, baseline, prior, infer, controls, args.output, args.batch_size)
    finalize(corpus, baseline, prior, args.output)


if __name__ == "__main__":
    main()
