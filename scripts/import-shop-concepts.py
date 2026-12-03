#!/usr/bin/env python3
"""Create the store gallery derivatives using Python 3 and Pillow.
Usage: python3 scripts/import-shop-concepts.py PATH/TO/NAKSHARIX_PRODUCT_IMAGE_LIBRARY
"""
import argparse
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tempfile

from PIL import Image

REPO = Path(__file__).resolve().parents[1]
VIEWS = ("Studio Hero", "Luxury Editorial", "Macro Detail", "Lifestyle Usage", "Premium Advertisement")
NUMBERS = set(range(27, 54)) | set(range(64, 81))
HEADER = "/** Generated from accepted concept masters by scripts/import-shop-concepts.py. */\nexport const acceptedConceptAssets: Record<string, { url: string; masterSha256: string; webpSha256: string }[]> = "


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def import_batch(root):
    root = root.resolve()
    catalog = {}
    master_hashes, webp_hashes, numbers = set(), set(), {}
    manifest = root / "00_MASTER_DOCUMENTATION/Image_Asset_Manifest.csv"
    with tempfile.TemporaryDirectory(prefix=".shop-import-", dir=REPO) as tmp, manifest.open(encoding="utf-8-sig", newline="") as file:
        stage = Path(tmp)
        for row in csv.DictReader(file):
            slug, filename = row["Catalogue Slug"], row["Filename"]
            number = int(row["Production Number"])
            require(number in NUMBERS and re.fullmatch(r"nx-[a-z0-9-]+", slug)
                    and row["Existing Product ID"] == "nx-exp-" + slug[3:], f"Invalid catalogue identity for {slug}")
            require(numbers.setdefault(number, slug) == slug, f"Conflicting identity for {number}")
            require(row["Final Acceptance Status"] == "ACCEPTED AS CONCEPT" and
                    row["Commercial Usage Classification"] == "AI-GENERATED PRODUCT CONCEPT", f"Unaccepted image for {slug}")
            shot = row["Image Segment"]
            index = VIEWS.index(shot)
            require(filename == f"{index+1:02}_{shot.replace(' ', '_')}.jpg", f"Unexpected master filename {filename}")
            path = (root / row["Relative Folder Path"] / filename).resolve()
            require(root in path.parents, "Image outside source library")
            data = path.read_bytes()
            master = digest(data)
            require(master == row["SHA-256 Checksum"] and master not in master_hashes, f"Duplicate or damaged master {path}")
            master_hashes.add(master)
            with Image.open(io.BytesIO(data)) as image:
                require(image.format == "JPEG" and image.size == (4096,4096), f"Invalid master size or format for {path}")
                profile = image.info.get("icc_profile", b"")
                image.draft("RGB", (2048,2048))
                image.thumbnail((1440,1440), Image.Resampling.LANCZOS)
                result = io.BytesIO()
                image.save(result, format="WEBP", quality=84, method=4, icc_profile=profile)
            webp = result.getvalue()
            derivative = digest(webp)
            require(derivative not in webp_hashes, f"Duplicate preview for {path}")
            webp_hashes.add(derivative)
            with Image.open(io.BytesIO(webp)) as check:
                check.load()
                require(check.format == "WEBP" and check.size == (1440,1440), f"Invalid preview for {path}")
            filename = shot.lower().replace(" ", "-") + "-" + derivative[:16] + ".webp"
            url = "/shop/concept-reference/" + slug[3:] + "/" + filename
            gallery = catalog.setdefault(slug, [None] * len(VIEWS))
            require(gallery[index] is None, f"Duplicate slot for {slug}/{shot}")
            gallery[index] = dict(url=url, masterSha256=master, webpSha256=derivative)
            (stage / derivative).write_bytes(webp)

        require(set(numbers) == NUMBERS and len(catalog) == 44 and len(webp_hashes) == 220 and
                all(all(gallery) for gallery in catalog.values()), "Expected five complete and distinct shots for each of 44 products")
        staged_index = stage / "accepted-concept-assets.ts"
        staged_index.write_text(HEADER + json.dumps(catalog, indent=2, sort_keys=True) + ";\n", encoding="utf-8")
        # An interrupted run leaves the current index intact. A retry reuses matching immutable files.
        for gallery in catalog.values():
            for entry in gallery:
                target = REPO / "public" / entry["url"].lstrip("/")
                target.parent.mkdir(parents=True, exist_ok=True)
                if target.exists():
                    require(digest(target.read_bytes()) == entry["webpSha256"], f"Conflicting asset at {target}")
                else:
                    os.replace(stage / entry["webpSha256"], target)
        os.replace(staged_index, REPO / "lib/shop/accepted-concept-assets.ts")
    print(f"Verified and imported {len(webp_hashes)} WebP derivatives for {len(catalog)} products.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("library_root", type=Path)
    import_batch(parser.parse_args().library_root)
