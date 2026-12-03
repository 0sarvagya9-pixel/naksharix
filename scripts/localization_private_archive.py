"""Verify and atomically rewrite a private selection archive without replacing its input."""
import hashlib
import json
import os
from pathlib import Path
import tempfile
import zipfile

MANIFEST = "SHA256SUMS.txt"


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def rewrite(source, target, edit):
    if source.resolve() == target.resolve():
        raise ValueError("The private archive needs a separate output path")
    with zipfile.ZipFile(source) as before:
        hashes = dict(line.split("  ", 1)[::-1] for line in before.read(MANIFEST).decode().splitlines())
        if set(before.namelist()) != set(hashes) | {MANIFEST} or len(before.namelist()) != len(hashes) + 1:
            raise ValueError("Archive manifest does not match its entries")

        def verified(name):
            data = before.read(name)
            if digest(data) != hashes[name]:
                raise ValueError("Checksum mismatch: " + name)
            return data

        edits, receipt = edit(verified, set(hashes))
        target.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as temp:
            temporary = Path(temp.name)
        try:
            with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as out:
                names = list(hashes) + sorted(edits.keys() - hashes.keys())
                manifest = []
                for name in names:
                    original = verified(name) if name in hashes else None
                    value = edits.get(name, original)
                    out.writestr(zipfile.ZipInfo(name), value, compress_type=zipfile.ZIP_DEFLATED, compresslevel=5)
                    manifest.append(f"{digest(value)}  {name}\n")
                out.writestr(zipfile.ZipInfo(MANIFEST), "".join(manifest), compress_type=zipfile.ZIP_DEFLATED)
            with zipfile.ZipFile(temporary) as check:
                if check.testzip() is not None:
                    raise ValueError("Output readback failed")
            os.replace(temporary, target)
        finally:
            temporary.unlink(missing_ok=True)
    return receipt
