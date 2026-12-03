"""Check printed profile-card words and their actual geometry in the rendered PDFs."""
import json
import re
from functools import lru_cache
import subprocess
import sys
from pathlib import Path

import fitz


# The Royal renderer paints a shaped word as one Type 3 operator at its
# actual baseline. Its CharProc uses a named face in that specific font's
# resources; PyMuPDF reports the wrapper itself simply as "Unnamed-T3".
SHAPED_DRAW = re.compile(
    rb"/(Shaped-[0-9]+)\s+([.0-9]+)\s+Tf\s+1 0 0 1\s+([-+.0-9]+)\s+([-+.0-9]+)\s+Tm"
    rb"\s+<([a-fA-F0-9]{2})>\s+Tj"
)


def shaped_title_draws(page):
    fonts = {row[4]: row[0] for row in page.get_fonts() if row[2] == "Type3"}
    if not fonts:
        return {}
    doc = page.parent

    def reference(font, key):
        kind, value = doc.xref_get_key(font, key)
        return int(value.split()[0]) if kind == "xref" else None

    @lru_cache(maxsize=None)
    def title_word(font, code):
        proc = reference(font, f"CharProcs/w{code}")
        cmap = reference(font, "ToUnicode")
        if not proc or not cmap:
            return None
        faces = re.findall(rb"/(F[0-9]+)\s+[.0-9]+\s+Tf", doc.xref_stream(proc))
        if not faces:
            return None
        for face in set(faces):
            ref = reference(font, "Resources/Font/" + face.decode("ascii"))
            if not ref or "Serif" not in doc.xref_get_key(ref, "BaseFont")[1]:
                return None
        cmap_text = doc.xref_stream(cmap)
        mapping = re.search(rb"<%02x>\s*<([0-9a-f]+)>" % code, cmap_text, re.IGNORECASE)
        if mapping:
            return bytes.fromhex(mapping[1].decode("ascii")).decode("utf-16-be")
        return None

    draws = {}
    for name, size, x, y, raw_code in SHAPED_DRAW.findall(page.read_contents()):
        font = fonts.get(name.decode("ascii"))
        if not font:
            continue
        code = int(raw_code, 16)
        origin = fitz.Point(float(x), float(y)) * page.transformation_matrix
        key = (round(origin.x, 2), round(origin.y, 2), round(float(size), 2), code)
        # Ambiguous overlapping operations do not prove which one painted a value.
        draws[key] = None if key in draws else title_word(font, code)
    return draws


def trace_text(trace):
    return "".join(chr(glyph[0]) for glyph in trace["chars"])


def is_title_trace(trace, shaped_draws):
    if "Serif" in trace["font"]:
        return True
    if trace["font"] != "Unnamed-T3":
        return False
    _, code, (x, y), _ = trace["chars"][0]
    key = (round(x, 2), round(y, 2), round(trace["size"], 2), code)
    return shaped_draws.get(key) == trace_text(trace)


def profile_card_errors(file, page, expected):
    # Poppler honors the PDF's ActualText for shaped Devanagari clusters.
    lines = subprocess.check_output(
        ["pdftotext", "-f", "3", "-l", "3", "-raw", str(file), "-"],
        text=True, encoding="utf-8",
    ).splitlines()
    boxes = [item["rect"] for item in page.get_drawings()
             if item["type"] == "fs" and item["fill"] == (1.0, 1.0, 1.0)
             and item["rect"].y0 > 100][:len(expected)]
    if len(boxes) != len(expected):
        return ["missing profile card rectangles"]

    errors = []
    traces = page.get_texttrace()
    shaped_draws = shaped_title_draws(page)
    start = 0
    for card, box in zip(expected, boxes):
        label, value = card["label"], card["value"]
        words = value.split()
        try:
            start = lines.index(label, start) + 1
        except ValueError:
            errors.append(f"profile card label missing or split: {label}")
        else:
            # A multiword value may wrap at spaces. A suffix of a single word
            # on the next printed line (e.g. Vrishchi / k) must fail.
            if not any(" ".join(" ".join(lines[start:start+n]).split()) == " ".join(words)
                       for n in range(1, len(words)+1)):
                errors.append(f"profile card value missing or split: {value}")

        value_traces = [trace for trace in traces if trace["chars"] and box.contains(fitz.Point(*trace["chars"][0][2]))
                        and is_title_trace(trace, shaped_draws)]
        # PDF text operators may separate words across lines or encode spaces in
        # separate runs. The Poppler check above independently verifies real word boundaries.
        drawn = "".join(trace_text(trace) for trace in value_traces)
        if "".join(drawn.split()) != "".join(words) or any(trace["size"] < 12.99 for trace in value_traces):
            errors.append(f"missing or undersized profile card value: {value}")
        for trace in value_traces:
            for code, _, _, bounds in trace["chars"]:
                if not chr(code).isspace() and not box.contains(fitz.Rect(bounds)):
                    errors.append(f"profile card value outside the drawn rectangle: {value}")
                    break
    return errors


if __name__ == "__main__":
    root = Path(sys.argv[1])
    failures, count = [], 0
    for manifest in sorted(root.glob("profile-*/generation.json")):
        for record in json.loads(manifest.read_text()):
            if record["slug"] in ("name-correction-report", "numerology-lo-shu-report"):
                continue
            file = manifest.parent / record["filename"]
            with fitz.open(file) as document:
                cards = record["profileCards"]
                count += len(cards)
                failures += [(str(file), issue) for issue in profile_card_errors(file, document[2], cards)]
    print(json.dumps({"cards": count, "failures": failures}, ensure_ascii=False))
    if not count or failures:
        raise SystemExit(1)
