"""Recheck new source-qualified terms against an existing, authorized crawl without fetching the site again."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sqlite3
import subprocess
from tempfile import TemporaryDirectory

from verify_placements import Page, block_text, fetch_candidates, fields_for, record_snapshot


def placement_key(row):
    return tuple(row[k] for k in ('path', 'locale', 'pageLocale', 'normalized', 'keyword', 'layer'))


def prior_snapshot(file):
    snapshot = json.loads(file.read_text(encoding='utf-8'))
    receipt = snapshot.pop('receiptId')
    encoded = json.dumps(snapshot, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
    if sha256(encoded).hexdigest() != receipt:
        raise ValueError('Prior placement receipt fingerprint differs from its content')
    return receipt, snapshot


def read_surfaces(captures, requested_pages):
    expected = {p['htmlSha256']: p for p in requested_pages}
    surfaces = {}
    if not expected:
        return surfaces
    with TemporaryDirectory(prefix='naksharix-placement-recheck-') as scratch:
        folder = Path(scratch)
        for file in captures.glob('*.html'):
            raw = file.read_bytes()
            digest = sha256(raw).hexdigest()
            # A text export may append one newline. Only the exact receipt digest is accepted.
            if digest not in expected and raw.endswith(b'\n'):
                raw = raw[:-1]
                digest = sha256(raw).hexdigest()
            if digest not in expected:
                continue
            page = expected[digest]
            if page.get('textReadback') == 'chromium_replayed_server_stream':
                (folder / (digest + '.html')).write_bytes(raw)
            else:
                surfaces[page['path']] = parse_surface(raw, page)
        if list(folder.glob('*.html')):
            subprocess.run(['node', str(Path(__file__).with_name('render_placement_pages.mjs')), str(folder)], check=True)
        for file in folder.glob('*.html.dom'):
            receipt = expected[file.name.split('.', 1)[0]]
            surfaces[receipt['path']] = parse_surface(file.read_bytes(), receipt)
        missing = {p['path'] for p in requested_pages} - surfaces.keys()
        if missing:
            raise ValueError('Missing verified HTML or rendered DOM for ' + ', '.join(sorted(missing)))
    return surfaces


def parse_surface(body, receipt):
    page = Page()
    page.feed(body.decode('utf-8'))
    page.close()
    if page.lang != receipt.get('htmlLang') or page.canonicals != receipt.get('canonicals'):
        raise ValueError('Captured language or canonical differs for ' + receipt['path'])
    return block_text(page)


def recheck(database, inventory, prior, captures):
    receipt, baseline = prior_snapshot(prior)
    old = {placement_key(row): row for row in baseline['placements']}
    pages = {page['path']: page for page in baseline['pages']}
    with sqlite3.connect(database.resolve().as_uri() + '?mode=ro', uri=True) as db:
        revision = db.execute('SELECT baseline_commit FROM inventory WHERE id=?', (inventory,)).fetchone()
        if not revision:
            raise ValueError('Unknown source inventory')
        candidates = fetch_candidates(db, inventory)
    paths = sorted({key[0] for key in candidates})
    for path in paths:
        pages.setdefault(path, {'path': path, 'error': 'not_in_capture'})
    additional = {key[0] for key in candidates if key not in old and not pages[key[0]].get('error') and key[1] == key[2]}
    surfaces = read_surfaces(captures, [pages[path] for path in sorted(additional)])
    records = []
    for key in candidates:
        if key in old:
            records.append(old[key])
            continue
        path, locale, page_locale, norm, term, layer = key
        page = pages[path]
        reason = page.get('error')
        language = page.get('htmlLang', '').lower()
        if not reason and (locale != page_locale or not (language == page_locale.lower() or language.startswith(page_locale.lower() + '-'))):
            reason = 'language_mismatch'
        fields = fields_for(term, surfaces[path]) if not reason else []
        records.append(dict(path=path, locale=locale, pageLocale=page_locale, normalized=norm, keyword=term,
                            layer=layer, fields=fields, result=reason or ('present' if fields else 'absent')))
    counts = {}
    for layer in ('source', 'measured'):
        rows = [row for row in records if row['layer'] == layer]
        matches = [row for row in rows if row['result'] == 'present']
        counts[layer] = dict(mappedDistinctTerms=len({(row['locale'], row['normalized']) for row in rows}),
                             presentDistinctTerms=len({(row['locale'], row['normalized']) for row in matches}),
                             pagesWithPresentTerms=len({row['path'] for row in matches}),
                             pageTermResults=dict(Counter(row['result'] for row in rows)))
    return {**baseline, 'inventory': inventory, 'inventorySourceCommit': revision[0], 'counts': counts,
            'scope': baseline['scope'] + ' Source phrases rechecked on these same captured responses and date.',
            'priorReceipt': receipt, 'originalInventorySourceCommit': baseline['inventorySourceCommit'],
            'newlyCheckedCapturePaths': sorted(additional), 'pages': [pages[path] for path in paths], 'placements': records}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('database', 'coverage', 'prior_snapshot', 'capture_directory', 'output'):
        parser.add_argument(name, type=Path)
    parser.add_argument('--record', action='store_true')
    args = parser.parse_args()
    inventory = json.loads(args.coverage.read_text(encoding='utf-8'))['inventory']
    snapshot = recheck(args.database, inventory, args.prior_snapshot, args.capture_directory)
    if args.record:
        snapshot['receiptId'] = record_snapshot(args.database, snapshot)
    args.output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'counts': snapshot['counts'], 'additionalPaths': len(snapshot['newlyCheckedCapturePaths'])}))
