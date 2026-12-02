"""Verify source and font-map binding before annotating any private RTL glyph."""
import importlib.util
from pathlib import Path

from pypdf.generic import ByteStringObject

spec = importlib.util.spec_from_file_location("order", Path(__file__).with_name("qa-localization-pdf-reading-order.py"))
order = importlib.util.module_from_spec(spec)
spec.loader.exec_module(order)


def paint(cid):
    return ([ByteStringObject(bytes([cid]))], b"Tj")


def annotate(source, cluster, values):
    paint_ops = [paint(i) for i in range(len(values))]
    cmap = {chr(i): value for i, value in enumerate(values)}
    result = order.marked_glyphs(cluster, source, paint_ops, "/F1", {"/F1": (1, cmap)})
    if result is not None:
        assert [op for op in result if op[1] == b"Tj"] == paint_ops
        return [bytes(args[1]["/ActualText"]).decode("utf-16") for args, op in result if op == b"BDC"]
    return None


if __name__ == "__main__":
    assert annotate("געבורטסטאָג", "אָ", ["ָ", "א"]) == ["", "אָ"]
    assert annotate("چاندُک نشان", "دُ", ["ُ", "ﺪ"]) == ["ُ", "د"]
    assert annotate("unrelated", "אָ", ["ָ", "א"]) is None
    assert annotate("געבורטסטאָג", "אָ", ["ַ", "א"]) is None
    assert annotate("געבורטסטאָג", "אָ", ["א", "ָ"]) is None
    assert annotate("علامة القمر", "لا", ["ﻻ"]) is None
    print("Verified two exact graphemes and four source, font, order and compatibility rejections.")
