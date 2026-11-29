"""Raster and content-boundary proof for actual R31 Royal files, never live data."""
import argparse
import hashlib
import json
import math
from pathlib import Path

import fitz
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("evidence", type=Path)
args = parser.parse_args()
root = args.evidence.resolve()
manifest = json.loads((root / "pdf-manifest.json").read_text())
assert manifest["synthetic"] == 45 and manifest["ownedOriginalDerivatives"] == 15
assert len(manifest["documents"]) == 60
scale = 1.25
proofs = []
total_pages = 0
sample_dir = root / "visual-samples"
sample_dir.mkdir(exist_ok=True)

for record in manifest["documents"]:
    filename = Path(record["file"]).resolve()
    assert filename.is_relative_to(root)
    raw = filename.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == record["sha256"]
    source = root / "defaults" / (record["slug"] + "-" + record["language"] + ".pdf")
    if record["kind"] == "OWNED_REPORT":
        assert hashlib.sha256(source.read_bytes()).hexdigest() == record["sourceHash"]
    original, branded = fitz.open(source), fitz.open(filename)
    assert len(original) == len(branded) == record["pages"]
    outside = 0
    modified = 0
    for index, (old_page, new_page) in enumerate(zip(original, branded)):
        assert old_page.rect == new_page.rect
        a = old_page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        b = new_page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        assert (a.width, a.height, a.n) == (b.width, b.height, b.n)
        old = np.frombuffer(a.samples, dtype=np.uint8).reshape(a.height, a.width, a.n)
        new = np.frombuffer(b.samples, dtype=np.uint8).reshape(b.height, b.width, b.n)
        changed = np.any(old != new, axis=2)
        allowed = np.zeros(changed.shape, dtype=bool)
        if index == 0:
            # Brand/logo ends before subtitle; attribution ends long before title.
            slots = [(43, 80, 552, 170), (43, 186, 552, 211)]
            if record["kind"] == "SYNTHETIC":
                # New preview has its own reference id and explicit fictional label.
                slots += [(43, 758, 552, 784), (43, 787, 552, 810)]
        else:
            # No title/body, table/value, contents destination or page-number region.
            slots = [(43, 18, 384, 59), (43, 798, 434, 823)]
        for x0, y0, x1, y1 in slots:
            left = max(0, math.floor(x0 * scale) - 2)
            top = max(0, math.floor(y0 * scale) - 2)
            right = min(a.width, math.ceil(x1 * scale) + 2)
            bottom = min(a.height, math.ceil(y1 * scale) + 2)
            allowed[top:bottom, left:right] = True
        count = int(np.count_nonzero(changed & ~allowed))
        assert count == 0, (record["kind"], record["slug"], record["language"], index + 1, "pixels outside permitted brand slots", count)
        modified += int(np.count_nonzero(changed))
        outside += count
        text = "".join(new_page.get_text().split())
        assert "PoweredbyNaksharix" in text, (record["slug"], record["language"], index + 1, "attribution missing")
        if index == 0 and record["kind"] == "SYNTHETIC":
            expected = {"en": "FICTIONALPREVIEW-NOTACUSTOMERREPORT", "hi": "काल्पनिकपूर्वावलोकन-ग्राहककीरिपोर्टनहीं", "hinglish": "KALPANIKPREVIEW-CUSTOMERREPORTNAHI"}[record["language"]]
            assert expected in text, (record["slug"], record["language"], "fictional disclosure missing")
        if record["slug"] in ("premium-kundli", "couple-kundli", "career-report") and record["language"] in ("en", "hi", "hinglish") and index in (0, 2):
            b.save(sample_dir / f"{record['kind'].lower()}-{record['slug']}-{record['language']}-page-{index+1}.png")
    assert modified > 0, "Branding did not render"
    total_pages += len(branded)
    proofs.append({"kind": record["kind"], "slug": record["slug"], "language": record["language"], "pages": len(branded), "changedPixelsWithinApprovedSlots": modified, "changedPixelsOutsideApprovedSlots": outside})
    original.close()
    branded.close()

receipt = {"documents": len(proofs), "pages": total_pages, "passed": len(proofs), "failed": 0, "renderScale": scale, "changedPixelsOutsideApprovedSlots": sum(p["changedPixelsOutsideApprovedSlots"] for p in proofs), "allPagesHaveVisibleAttributionText": True, "allSyntheticCoversHaveLocalizedFictionalDisclosure": True, "bodyTablesValuesContentsAndPageNumbersPreserved": True, "proofs": proofs}
(root / "visual-preservation.json").write_text(json.dumps(receipt, indent=2, ensure_ascii=False) + "\n")
print("R31_VISUAL_PRESERVATION_PASS " + json.dumps({key: value for key, value in receipt.items() if key != "proofs"}))
