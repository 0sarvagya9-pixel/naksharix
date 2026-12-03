"""Exercise the Royal card verifier using altered disposable copies of one real Hindi report."""
import json
import re
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import fitz

from qa_royal_profile_cards import SHAPED_DRAW, profile_card_errors, shaped_title_draws


def check_mutations(matrix):
    directory = matrix / "profile-1"
    record = next(row for row in json.loads((directory / "generation.json").read_text())
                  if row["slug"] == "premium-kundli" and row["language"] == "hi")
    source = directory / record["filename"]
    cards = record["profileCards"]
    expected = cards[0]["value"]
    with fitz.open(source) as original:
        page = original[2]
        assert not profile_card_errors(source, page, cards)
        box = next(item["rect"] for item in page.get_drawings()
                   if item["type"] == "fs" and item["fill"] == (1., 1., 1.) and item["rect"].y0 > 100)
        xref, = page.get_contents()
        operators = original.xref_stream(xref)
        draws = shaped_title_draws(page)
        for match in SHAPED_DRAW.finditer(operators):
            name, size, x, y, code = match.groups()
            origin = fitz.Point(float(x), float(y)) * page.transformation_matrix
            key = (round(origin.x, 2), round(origin.y, 2), round(float(size), 2), int(code, 16))
            if box.contains(origin) and draws.get(key) == expected:
                break
        else:
            raise AssertionError("The test needs a real shaped title word from the first card")

    def replace_group(index, replacement):
        start, end = match.span(index)
        return operators[:start] + replacement + operators[end:]

    invalid = {
        "undersized": (replace_group(2, b"9"), "missing or undersized"),
        "missing": (operators[:match.start()] + operators[match.end():], "missing or undersized"),
        "overflow": (replace_group(3, str(box.x1 - 1).encode()), "outside the drawn rectangle"),
    }
    with TemporaryDirectory() as temp:
        for name, (changed, reason) in invalid.items():
            output = Path(temp) / (name + ".pdf")
            with fitz.open(source) as doc:
                doc.update_stream(xref, changed)
                doc.save(output)
            with fitz.open(output) as doc:
                errors = profile_card_errors(output, doc[2], cards)
            assert any(reason in issue and expected in issue for issue in errors), (name, errors)
        # Keep the same word, size, origin and ToUnicode map, and replace only
        # the real serif face inside its production Type 3 glyph program.
        output = Path(temp) / "wrong-face.pdf"
        with fitz.open(source) as doc:
            page = doc[2]
            book = next(row[0] for row in page.get_fonts() if row[4] == match[1].decode())
            glyph = int(doc.xref_get_key(book, f"CharProcs/w{int(match[5], 16)}")[1].split()[0])
            face = re.search(rb"/(F[0-9]+)\s+[.0-9]+\s+Tf", doc.xref_stream(glyph))[1].decode()
            sans = next(row[0] for row in page.get_fonts() if "NotoSans" in row[3])
            doc.xref_set_key(book, "Resources/Font/" + face, f"{sans} 0 R")
            doc.save(output)
        with fitz.open(output) as doc:
            errors = profile_card_errors(output, doc[2], cards)
        assert any("missing or undersized" in issue and expected in issue for issue in errors), errors
    return [*invalid, "wrong-face"]


if __name__ == "__main__":
    print(json.dumps({"detected": check_mutations(Path(sys.argv[1]))}))
