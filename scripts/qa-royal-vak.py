"""Exercise the private Royal Vak packet gates without inference dependencies."""
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("vak", Path(__file__).with_name("localization-royal-vak.py"))
vak = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vak)


def unit(source):
    return {"id": "test", "source": source, "sourceSha256": vak.qa.sha_text(source)}


def result(text):
    return {"text": text, "tokens": [vak.BN, "token", "</s>"]}


source = unit("House {arg0} and house {arg1}")
masked, literals = vak.qa.mask_protected(source["source"])
assert "{" not in masked
assert vak.decode(source, result("ঘর ZQX1QXZ এবং ঘর ZQX2QXZ"), literals) == ("ঘর {arg0} এবং ঘর {arg1}", None)
assert vak.decode(source, result("ঘর ZQX1QXZ"), literals)[1] == "PROTECTED_MASK_CHANGED"
assert vak.decode(unit("Moon"), result("चंद्रमा"), [])[1] == "WRONG_SCRIPT"
assert vak.domain_exclusion(unit("From Lagna"), "সূর্য থেকে", {}) == "UNCONFIRMED_ASTROLOGICAL_TERM"
assert vak.domain_exclusion(unit("From Lagna"), "লগ্ন থেকে", {}) is None
assert vak.domain_exclusion(unit("Lagna|Moon|Venus"), "লগ্ন চাঁদ শুক্র", {}) == "LOST_STRUCTURAL_DELIMITER"
assert vak.domain_exclusion(unit("What helped?"), "শেষ।", {}) == "QUESTION_OMITTED"
expected = unit("Sign")
known = {expected["sourceSha256"]: {"text": "সাইন ইন করুন", "reason": "LOGIN_FOR_SIGN"}}
assert vak.domain_exclusion(expected, "সাইন ইন করুন", known) == "LOGIN_FOR_SIGN"
assert vak.domain_exclusion(expected, "রাশি", known) is None
assert vak.domain_exclusion(unit("Sign in"), "সাইন ইন করুন", known) is None

fingerprint = "linked-corpus"
source_id = "test"
corpus = {"corpusSha256": fingerprint, "units": [source], "royalEditorial": {
    "bindings": {"r1": {"id": source_id, "sourceSha256": source["sourceSha256"]},
                 "r2": {"id": source_id, "sourceSha256": source["sourceSha256"]}}}}
base = {"locale": "bn", "corpusSha256": fingerprint, "releaseAuthorized": False, "entries": {}, "conflicts": {}}
prior = {"locale": "bn", "missingIds": ["r1", "r2"], "disputedIds": [], "invalid": []}
assert list(vak.select_inputs(corpus, base, prior)[source["source"]]) == [source_id]
assert not vak.select_inputs(corpus, {**base, "conflicts": {source_id: {}}}, prior)
assert not vak.select_inputs(corpus, {**base, "entries": {source_id: {}}}, prior)
assert not vak.select_inputs(corpus, base, {**prior, "disputedIds": ["r1", "r2"]})
print("Passed protected slots, script, terminology, scope, deduplication, disputes and exact exclusion gates.")
