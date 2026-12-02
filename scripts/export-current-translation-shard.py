"""Publish only the source-bound packs named by this runner's inference receipt."""
import argparse
import json
import re
import shutil
from pathlib import Path


def export_shard(cache, output):
    receipt = json.loads((cache / "receipt.json").read_bytes())
    if (receipt.get("status") != "BOUNDED_RUN_FINISHED"
            or receipt.get("releaseAuthorized") is not False
            or not re.fullmatch(r"[a-f0-9]{64}", receipt.get("sourceSha256", ""))
            or receipt.get("nativeReviewPassed") != 0):
        raise ValueError("A finished, private inference receipt is required")
    output.mkdir()
    total = 0
    for row in receipt["results"]:
        if row["status"] == "MODEL_TAG_UNSUPPORTED" and row["generated"] == 0:
            continue
        code = row["locale"]
        if not re.fullmatch(r"[a-z]{2,8}(?:-[A-Za-z]{4})?", code) or row["status"] != "DRAFT_ONLY":
            raise ValueError("Unrecognized shard member")
        source = cache / (code + ".json")
        data = json.loads(source.read_bytes())
        if (data.get("locale") != code or data.get("model") != receipt["model"]
                or data.get("revision") != receipt["revision"]
                or data.get("sourceSha256") != receipt["sourceSha256"]
                or data.get("releaseAuthorized") is not False
                or len(data["entries"]) != row["generated"]):
            raise ValueError("Locale pack differs from its current receipt")
        shutil.copyfile(source, output / source.name)
        total += row["generated"]
    if total != receipt["generated"]:
        raise ValueError("Receipt totals differ")
    shutil.copyfile(cache / "receipt.json", output / "receipt.json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    export_shard(args.cache, args.output)
