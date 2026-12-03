"""Bind verified Chromium text leaves to their logical DOM strings in private QA PDFs."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unicodedata

import pymupdf
from pypdf import PdfReader, PdfWriter
from pypdf._cmap import get_encoding
from pypdf.generic import ArrayObject, ByteStringObject, DictionaryObject, NameObject, NumberObject


def normalize(text):
    chars = (c for c in unicodedata.normalize("NFC", text) if unicodedata.category(c) != "Cf")
    return " ".join("".join(chars).split())


def output_text(path, mode):
    return normalize(subprocess.check_output(["pdftotext", *mode, str(path), "-"], encoding="utf-8"))


def metrics(path, labels):
    found = {}
    for name, args in [("default", []), ("layout", ["-layout"]), ("raw", ["-raw"])]:
        text = output_text(path, args)
        found[name] = [label in text for label in labels]
    with pymupdf.open(path) as doc:
        page = doc[0]
        text = normalize(page.get_text())
        found["mupdf"] = [label in text for label in labels]
        pixels = hashlib.sha256(page.get_pixmap(matrix=pymupdf.Matrix(1.5, 1.5)).samples).hexdigest()
    return found, pixels


def children(element):
    k = element.get("/K")
    return [v.get_object() for v in k] if isinstance(k, ArrayObject) else [k.get_object()]


def text_leaves(element):
    result = []
    for obj in children(element):
        if isinstance(obj, NumberObject):
            result.append((int(obj), element))
        elif isinstance(obj, DictionaryObject):
            result.extend(text_leaves(obj))
        else:
            raise ValueError("Unexpected marked-content reference")
    return result


def semantic_fields(element):
    if element.get("/S") in ("/H1", "/H2", "/TH", "/TD"):
        leaves = text_leaves(element)
        if len(leaves) != 1:
            raise ValueError("A semantic field must contain a single Chromium text leaf")
        yield (str(element["/S"])[1:], *leaves[0], element)
        return
    for child in children(element):
        if isinstance(child, DictionaryObject):
            yield from semantic_fields(child)


def fields_for(root, page):
    document, = children(root["/StructTreeRoot"])
    if document.get("/S") != "/Document":
        raise ValueError("Missing tagged Document")
    fields = list(semantic_fields(document))
    # The parent tree independently ties a page MCID to a particular structure leaf.
    parent_tree = root["/StructTreeRoot"]["/ParentTree"]["/Nums"]
    assert int(parent_tree[0]) == int(page["/StructParents"]) and len(parent_tree) == 2
    parents = parent_tree[1].get_object()
    for role, mcid, leaf, element in fields:
        assert parents[mcid].idnum == leaf.indirect_reference.idnum
        assert leaf.raw_get("/Pg").idnum == page.indirect_reference.idnum
        if role == "TD":
            row = element["/P"]
            # Chromium may attach a border/background MCID to the row itself.
            header, value = [c for c in children(row) if isinstance(c, DictionaryObject)]
            assert row["/S"] == "/TR" and header["/S"] == "/TH"
            assert value.indirect_reference.idnum == element.indirect_reference.idnum
            assert any(a.get("/Scope") == "/Row" for a in header["/A"])
            assert any(a.get("/Headers") == [header["/ID"]] for a in value["/A"])
    assert len({mcid for _, mcid, _, _ in fields}) == len(fields)
    return fields


def replace_spans(stream, mapping):
    """Replace only Chromium's glyph-level ActualText in the selected text leaves."""
    operators = []
    stack = []
    current = None
    paintings = {mcid: 0 for mcid in mapping}
    for args, op in stream.operations:
        if op in (b"BMC", b"BDC"):
            if op == b"BDC" and "/MCID" in args[1] and int(args[1]["/MCID"]) in mapping:
                assert current is None
                current = int(args[1]["/MCID"])
                args[0] = NameObject("/Span")
                args[1][NameObject("/ActualText")] = mapping[current]
                stack.append("target")
            elif current is not None:
                if op != b"BDC" or args[0] != "/Span" or set(args[1]) != {"/ActualText"}:
                    raise ValueError("Unexpected nested semantic content in selected glyph run")
                stack.append("glyph")
                continue
            else:
                stack.append("keep")
        elif op == b"EMC":
            ended = stack.pop()
            if ended == "target":
                current = None
            if ended == "glyph":
                continue
        elif op in (b"Tj", b"TJ") and current is not None:
            paintings[current] += 1
        operators.append((args, op))
    assert not stack and all(paintings.values())
    stream.operations = operators


def pdf_string(text):
    return ByteStringObject(b"\xfe\xff" + text.encode("utf-16be"))


def glyph_span(text, paint):
    props = DictionaryObject({NameObject("/ActualText"): pdf_string(text)})
    return [([NameObject("/Span"), props], b"BDC"), paint, ([], b"EMC")]


# These Hebrew presentation characters have a canonical Unicode decomposition.
# Compatibility-only ligatures, including Arabic lam–alef, are ineligible.
HEBREW_CANONICAL_FORMS = {
    unicodedata.normalize("NFD", char): char for char in map(chr, range(0xFB1D, 0xFB50))
    if unicodedata.decomposition(char) and "<" not in unicodedata.decomposition(char)
}


def marked_glyphs(cluster, source, operators, font, maps):
    """Use only individually mapped painted glyphs whose combined text matches the source."""
    if unicodedata.normalize("NFC", cluster) not in unicodedata.normalize("NFC", source):
        return None
    paints = []
    for index, (args, op) in enumerate(operators):
        if op == b"Tf":
            font = str(args[0])
        elif op == b"Tj" and font in maps:
            width, cmap = maps[font]
            code = args[0].original_bytes
            if len(code) != width:
                return None
            value = cmap.get(chr(int.from_bytes(code, "big")))
            if not isinstance(value, str):
                return None
            value = unicodedata.normalize("NFKC", value)
            if len(value) != 1:
                return None
            paints.append((index, value))
        elif op not in (b"Td", b"Tm"):
            return None
    # Chromium draws marks first and the base last in these RTL clusters.
    logical = "".join(value for _, value in reversed(paints))
    if len(paints) < 2 or unicodedata.normalize("NFC", logical) != unicodedata.normalize("NFC", cluster):
        return None
    if unicodedata.combining(logical[0]) or not all(unicodedata.combining(c) for c in logical[1:]):
        return None
    replacements = dict(paints)
    canonical = HEBREW_CANONICAL_FORMS.get(unicodedata.normalize("NFD", cluster))
    if canonical is not None:
        assert unicodedata.normalize("NFC", canonical) == unicodedata.normalize("NFC", cluster)
        # Anchor the complete grapheme to its full-width base. Its separate,
        # zero-advance vowel drawings remain present and add no duplicate text.
        replacements = {index: "" for index, _ in paints}
        replacements[paints[-1][0]] = canonical
    result = []
    for index, paint in enumerate(operators):
        result.extend(glyph_span(replacements[index], paint) if index in replacements else [paint])
    return result


def repair_rtl_marks(page, sources):
    font_maps = {}
    for name, font in page["/Resources"]["/Font"].items():
        obj = font.get_object()
        if "/ToUnicode" in obj:
            width = 2 if obj.get("/Subtype") == "/Type0" and obj.get("/Encoding") == "/Identity-H" else 1
            font_maps[str(name)] = (width, get_encoding(obj)[1])
    stream = page.get_contents()
    ops = stream.operations
    output = []
    stack = []
    font = None
    count = 0
    index = 0
    while index < len(ops):
        args, op = ops[index]
        index += 1
        if op == b"Tf":
            font = str(args[0])
        elif op in (b"BMC", b"BDC"):
            props = args[1] if op == b"BDC" and isinstance(args[1], DictionaryObject) else {}
            cluster = props.get("/ActualText")
            source = stack[-1] if stack else None
            if source and args[0] == "/Span" and isinstance(cluster, str) and len(cluster) > 1:
                end = index
                while end < len(ops) and ops[end][1] not in (b"BMC", b"BDC", b"EMC"):
                    end += 1
                if end < len(ops) and ops[end][1] == b"EMC":
                    run = ops[index:end]
                    fixed = marked_glyphs(cluster, source, run, font, font_maps)
                    if fixed is not None:
                        output.extend(fixed)
                        for operands, operator in run:
                            if operator == b"Tf":
                                font = str(operands[0])
                        count += 1
                        index = end + 1
                        continue
            stack.append(sources.get(int(props["/MCID"])) if "/MCID" in props else source)
        elif op == b"EMC":
            stack.pop()
        output.append((args, op))
    assert not stack
    if count:
        stream.operations = output
        page.replace_contents(stream)
    return count


def drawing_operators(page):
    return [(args, op) for args, op in page.get_contents().operations if op not in (b"BDC", b"BMC", b"EMC")]


def missing_plain_label(found, index):
    return not found["default"][index] or not found["mupdf"][index]


def improve_rtl_semantics(writer, candidate, structure, labels, sources):
    """Keep a logical leaf replacement if every measured reader retains all earlier hits."""
    writer.write(candidate)
    current, _ = metrics(candidate, labels)
    accepted = {}
    for index, label in enumerate(labels):
        if not missing_plain_label(current, index):
            continue
        leaves = [(mcid, leaf, sources[mcid]) for _, mcid, leaf, _ in structure
                  if mcid in sources and normalize(sources[mcid]) == label]
        for _, leaf, source in leaves:
            leaf[NameObject("/S")] = NameObject("/Span")
            leaf[NameObject("/ActualText")] = pdf_string(source)
        writer.write(candidate)
        found, _ = metrics(candidate, labels)
        if found != current and all(not was or now for mode in found for was, now in zip(current[mode], found[mode])):
            accepted.update((mcid, source) for mcid, _, source in leaves)
            current = found
        else:
            for _, leaf, _ in leaves:
                leaf[NameObject("/S")] = NameObject("/NonStruct")
                del leaf["/ActualText"]
    return accepted


def update(path, fields, direction):
    source = [field["text"] for field in fields]
    labels = list(dict.fromkeys(normalize(field["text"]) for field in fields if field["label"]))
    old, pixels = metrics(path, labels)
    repair_ltr = direction == "ltr" and any(not all(found) for found in old.values())
    writer = PdfWriter(clone_from=PdfReader(path))
    page, = writer.pages
    structure = fields_for(writer._root_object, page)
    assert [role for role, _, _, _ in structure] == [field["role"] for field in fields]
    replacements = {}
    repair_rtl = direction == "rtl" and any(missing_plain_label(old, i) for i in range(len(labels)))
    rtl_sources = {}
    for (_, mcid, leaf, element), field in zip(structure, fields):
        assert leaf["/S"] == "/NonStruct"
        actual = pdf_string(field["text"])
        # A structure title identifies its heading/header/cell in the tag tree.
        # It does not replace the document's text for ordinary text extraction.
        element[NameObject("/T")] = actual
        # Preserve native RTL drawing and glyph order. Several extractors reverse
        # replacement strings in RTL regions even when the source is already logical.
        if repair_rtl and field["label"]:
            rtl_sources[mcid] = field["text"]
        if repair_ltr and field["label"]:
            leaf[NameObject("/S")] = NameObject("/Span")
            replacements[mcid] = actual
    if replacements:
        stream = page.get_contents()
        replace_spans(stream, replacements)
        page.replace_contents(stream)
    original_paint = drawing_operators(page) if repair_rtl else None
    repaired_marks = repair_rtl_marks(page, rtl_sources) if repair_rtl else 0
    with TemporaryDirectory(dir=path.parent) as tmp:
        candidate = Path(tmp) / "tagged.pdf"
        semantic_leaves = improve_rtl_semantics(writer, candidate, structure, labels, rtl_sources) if repair_rtl else {}
        writer.write(candidate)
        reopened = PdfReader(candidate)
        if repair_rtl:
            assert drawing_operators(reopened.pages[0]) == original_paint, "An RTL glyph or its position changed"
        final_fields = fields_for(reopened.trailer["/Root"], reopened.pages[0])
        assert [str(element["/T"]) for _, _, _, element in final_fields] == source
        assert {mcid: str(leaf["/ActualText"]) for _, mcid, leaf, _ in final_fields if "/ActualText" in leaf} == semantic_leaves
        written_spans = {
            int(args[1]["/MCID"]): str(args[1]["/ActualText"])
            for args, op in reopened.pages[0].get_contents().operations
            if op == b"BDC" and args[0] == "/Span" and "/MCID" in args[1] and "/ActualText" in args[1]
        }
        assert written_spans == {
            mcid: bytes(actual)[2:].decode("utf-16be") for mcid, actual in replacements.items()
        }
        # An independent parser decodes each title from the saved binary.
        with pymupdf.open(candidate) as doc:
            actual = [doc.xref_get_key(element.indirect_reference.idnum, "T") for _, _, _, element in final_fields]
            assert actual == [("string", s) for s in source]
        new, after_pixels = metrics(candidate, labels)
        assert pixels == after_pixels, "The glyph drawing changed"
        for mode in old:
            assert all(not old_hit or new_hit for old_hit, new_hit in zip(old[mode], new[mode])), (
                "Existing label recovery regressed", mode
            )
        candidate.replace(path)
    return {
        "orderedFields": len(source),
        "binaryStructureReaders": ["pypdf", "MuPDF"],
        "titleProperty": "/T",
        "taggedActualTextVerified": len(replacements),
        "before": {k: sum(v) for k, v in old.items()},
        "after": {k: sum(v) for k, v in new.items()},
        "uniqueLabels": len(labels),
        "replacementRuns": len(replacements),
        "rtlVerifiedMarkClusters": repaired_marks,
        "rtlSemanticLeafReplacements": len(semantic_leaves),
        "glyphRasterSha256": pixels,
        "unchangedRaster": True,
    }


if __name__ == "__main__":
    request = json.load(sys.stdin)
    print(json.dumps(update(Path(sys.argv[1]), request["fields"], request["direction"])))
