#!/usr/bin/env python3
"""Read-only A17 join. 45 product editions + three catalogues; exact release checks first/last."""
from __future__ import annotations
import argparse
import hashlib
from html import escape
import json
import pathlib
import re
import sys
import urllib.parse
from datetime import datetime, timezone
import httpx
from lxml import html

ORIGIN = 'https://www.naksharix.com'
HERE = pathlib.Path(__file__).resolve().parent
MAX_BYTES = 8_000_000

def stamp():
    return datetime.now(timezone.utc).isoformat()

def norm(value):
    return ' '.join(value.split())

def content(node):
    return norm(' '.join(node.itertext()))

def parsed(body):
    document = html.fromstring(body)
    # React flight scripts must never satisfy visible product-copy checks.
    for node in document.xpath('//script|//style|//template|//*[@hidden]|//*[@aria-hidden="true"]'):
        node.drop_tree()
    return document

def assess(body, expected):
    document = parsed(body)
    checks = []
    def check(name, actual, wanted):
        checks.append({'name': name, 'passed': actual == wanted, 'actual': actual, 'expected': wanted})
    main = document.xpath('//main[@id="main-content"]')
    check('single_main_target', len(main), 1)
    check('single_main_landmark', len(document.xpath('//main|//*[@role="main"]')), 1)
    if len(main) != 1:
        return checks
    main = main[0]
    check('document_language', document.get('lang'), expected['htmlLang'])
    check('product_h1', [content(node) for node in main.xpath('.//h1')], [norm(expected['title'])])
    check('self_canonical', document.xpath('//link[contains(concat(" ",normalize-space(@rel)," ")," canonical ")]/@href'), [ORIGIN + '/reports/' + expected['slug']])
    titles = document.xpath('//title')
    check('metadata_title_identity_price', len(titles) == 1 and expected['title'] in content(titles[0]) and expected['price'] in content(titles[0]), True)
    check('metadata_description', [norm(value) for value in document.xpath('//meta[@name="description"]/@content')], [norm(expected['metadataDescription'])])
    paragraphs = [content(node) for node in main.xpath('.//p')]
    check('renderer_aligned_summary', norm(expected['summary']) in paragraphs, True)
    check('exact_published_price', norm(expected['price']) in paragraphs, True)
    def section(label):
        headings = [node for node in main.xpath('.//h2') if content(node) == norm(label)]
        return [content(node) for node in headings[0].getparent().xpath('./ul/li')] if len(headings) == 1 else None
    labels = expected['labels']
    check('three_distinct_benefits', section(labels['included']), [norm(value) for value in expected['features']])
    check('specific_audience', section(labels['whoShouldRequest']), [norm(expected['audience'])])
    check('report_specific_required_inputs', section(labels['requiredDetails']), [norm(value) for value in expected['requiredDetails']])
    check('three_language_options', section(labels['languageOptions']), labels['languages'])
    check('fictional_sample_description', norm(expected['surface']['sampleDescription']) in paragraphs, True)
    check('fictional_sample_note', norm(expected['surface']['sampleNote']) in paragraphs, True)
    check('actual_sample_route', len(main.xpath('.//a[@href=$href]', href='/reports/' + expected['slug'] + '/sample')), 1)
    check('reflective_limitations', norm(labels['disclaimerCopy']) in paragraphs, True)
    check('before_purchase_disclosure', norm(expected['surface']['buyingDescription']) in paragraphs, True)
    return checks

def assess_catalogue(body, editions):
    document = parsed(body)
    groups = document.xpath('//*[@id="report-catalogue"]')
    checks = [{'name': 'single_catalogue', 'passed': len(groups) == 1, 'actual': len(groups), 'expected': 1}]
    if len(groups) != 1:
        return checks
    group = groups[0]
    card_count = len(group.xpath('./*'))
    checks.append({'name': 'fifteen_cards', 'passed': card_count == 15, 'actual': card_count, 'expected': 15})
    for edition in editions:
        cards = group.xpath('./*[.//a[@href=$href]]', href='/reports/' + edition['slug'])
        checks.append({'name': edition['slug'] + '/single_card', 'passed': len(cards) == 1})
        if len(cards) != 1:
            continue
        card = cards[0]
        actual = {'title': [content(node) for node in card.xpath('.//h2')],
                  'summary': norm(edition['summary']) in [content(node) for node in card.xpath('.//p')],
                  'benefits': [content(node) for node in card.xpath('.//ul/li')],
                  'price': norm(edition['price']) in [content(node) for node in card.xpath('.//p')]}
        expected = {'title': [norm(edition['title'])], 'summary': True,
                    'benefits': [norm(value) for value in edition['features']], 'price': True}
        for field in expected:
            checks.append({'name': edition['slug'] + '/' + field, 'passed': actual[field] == expected[field], 'actual': actual[field], 'expected': expected[field]})
    return checks

def main(args):
    manifest_path = pathlib.Path(args.manifest)
    manifest_bytes = manifest_path.read_bytes()
    manifest = json.loads(manifest_bytes)
    editions = manifest['editions']
    assert len(editions) == 45 and len({(row['slug'], row['locale']) for row in editions}) == 45
    assert len({row['slug'] for row in editions}) == 15
    assert manifest['generatorChecks'] == {'promiseChecks': 135, 'requiredDisclosureChecks': 45, 'depthChecks': 45}
    assert all(row['price'] == 'INR ' + str(row['amount']) and len(row['rendererProof']['features']) == 3 for row in editions)
    if args.self_test:
        # Check that content hidden in serialized scripts is excluded, without network activity.
        assert content(parsed('<html><body><main><p>Visible</p><script>hidden contract</script></main></body></html>')) == 'Visible'
        assert content(parsed('<html><body><p hidden>hidden contract</p><p>Visible</p></body></html>')) == 'Visible'
        assert content(parsed('<html><body><div aria-hidden="true">hidden contract</div><p>Visible</p></body></html>')) == 'Visible'
        edition = editions[0]
        sections = [(edition['labels']['included'], edition['features']),
                    (edition['labels']['whoShouldRequest'], [edition['audience']]),
                    (edition['labels']['requiredDetails'], edition['requiredDetails']),
                    (edition['labels']['languageOptions'], edition['labels']['languages'])]
        section_html = ''.join('<div><h2>' + escape(label) + '</h2><ul>' + ''.join('<li>' + escape(item) + '</li>' for item in items) + '</ul></div>' for label, items in sections)
        fixture = ('<html lang="en"><head><title>' + escape(edition['title'] + ' | ' + edition['price'])
                   + '</title><meta name="description" content="' + escape(edition['metadataDescription'], quote=True)
                   + '"><link rel="canonical" href="' + ORIGIN + '/reports/' + edition['slug']
                   + '"></head><body><main id="main-content"><h1>' + escape(edition['title']) + '</h1><p>'
                   + escape(edition['summary']) + '</p><p>' + escape(edition['price']) + '</p>' + section_html
                   + ''.join('<p>' + escape(item) + '</p>' for item in [edition['surface']['sampleDescription'], edition['surface']['sampleNote'], edition['labels']['disclaimerCopy'], edition['surface']['buyingDescription']])
                   + '<a href="/reports/' + edition['slug'] + '/sample">Fictional sample</a></main></body></html>')
        assert all(check['passed'] for check in assess(fixture, edition))
        mutations = [
            (fixture.replace('<p>' + escape(edition['summary']) + '</p>', '<script>' + escape(edition['summary']) + '</script>'), 'renderer_aligned_summary'),
            (fixture.replace('<p>' + escape(edition['price']) + '</p>', '<p>INR 1</p>'), 'exact_published_price'),
            (fixture.replace('<li>' + escape(edition['features'][0]) + '</li>', '<li>Generic substituted benefit</li>'), 'three_distinct_benefits'),
            (fixture.replace('<html lang="en">', '<html lang="hi">'), 'document_language'),
            (fixture.replace('</main>', '</main><main>Duplicate landmark</main>'), 'single_main_landmark'),
        ]
        for mutated, name in mutations:
            assert any(check['name'] == name and not check['passed'] for check in assess(mutated, edition)), name
        print(json.dumps({'selfTest': 'PASS', 'scope': 'Parser fixtures only; not production acceptance', 'negativeMutationsDetected': len(mutations), 'manifestEditions': 45, 'rendererPromises': 135, 'networkRequests': 0}))
        return 0
    if not args.go_live or not re.fullmatch(r'[a-f0-9]{40}', args.expected_sha or ''):
        raise SystemExit('Requires --go-live and a full coordinator-authorized --expected-sha; no request made.')
    if args.expected_tree != manifest['sourceTree']:
        raise SystemExit('Requires --expected-tree verified from the DEPLOYED commit and matching the manifest source tree; no request made.')
    out = pathlib.Path(args.output_dir) if args.output_dir else HERE / ('a17-' + args.expected_sha[:12] + '-' + datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ'))
    out.mkdir(parents=True, exist_ok=False)
    (out / 'responses').mkdir()
    result = {'startedAt': stamp(), 'origin': ORIGIN, 'expectedSha': args.expected_sha, 'verifiedReleaseTree': args.expected_tree,
              'sourceSha': manifest['sourceSha'], 'sourceTree': manifest['sourceTree'], 'manifestSha256': hashlib.sha256(manifest_bytes).hexdigest(),
              'method': 'Sequential canonical-origin anonymous GET only; only a public language preference cookie is sent; no redirects, accounts, writes or external requests.',
              'limitations': ['This joins actual local generator sections to production SSR DOM; it does not prove merchant delivery, PDF visual appearance or independent native-language/practitioner acceptance.',
                             'The historical 585-assertion runner is unavailable. These are new named assertions and are counted only from actual results.',
                             'Release tree equality is verified by the coordinator using commit metadata before invocation.'],
              'requests': [], 'releaseChecks': [], 'pages': [], 'catalogues': [], 'errors': []}
    def save():
        (out / 'a17-results.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    def get(route, locale=None):
        url = ORIGIN + route
        parsed_url = urllib.parse.urlsplit(url)
        assert parsed_url.scheme == 'https' and parsed_url.netloc == 'www.naksharix.com' and not parsed_url.username and not parsed_url.fragment
        assert route == '/api/release' or route == '/reports' or re.fullmatch(r'/reports/[a-z0-9-]+', route)
        row = {'path': route, 'locale': locale, 'method': 'GET', 'at': stamp()}
        headers = {'User-Agent': 'Naksharix-A17-Readonly/1.0', 'Cache-Control': 'no-cache'}
        if locale:
            assert locale in {'en', 'hi', 'hinglish'}
            headers['Cookie'] = 'naksharix-language=' + locale
        with httpx.Client(timeout=httpx.Timeout(30, connect=15), follow_redirects=False, headers=headers) as client:
            with client.stream('GET', url) as response:
                body = bytearray()
                for chunk in response.iter_bytes():
                    body.extend(chunk)
                    if len(body) > MAX_BYTES:
                        raise ValueError('Response exceeds eight-megabyte bound')
                row.update(status=response.status_code, contentType=response.headers.get('content-type', ''), bytes=len(body), sha256=hashlib.sha256(body).hexdigest())
                filename = f"responses/{len(result['requests']):02}-{locale or 'release'}-{route.split('/')[-1]}.html"
                (out / filename).write_bytes(body)
                row['responseFile'] = filename
        result['requests'].append(row)
        return row, body.decode('utf8', errors='replace')
    def release(stage):
        row, body = get('/api/release')
        data = json.loads(body).get('data', {}) if row['status'] == 200 else {}
        match = (data.get('commitSha') == args.expected_sha and data.get('environment') == 'production'
                 and data.get('branch') == args.expected_branch and data.get('service') == 'naksharix')
        result['releaseChecks'].append({'stage': stage, 'passed': match, 'data': data})
        save()
        if not match:
            raise RuntimeError('Expected production release identity not observed at ' + stage)
    before_passed = False
    try:
        release('before')
        before_passed = True
        for locale in ['en', 'hi', 'hinglish']:
            row, body = get('/reports', locale)
            checks = [{'name': 'http_200_html', 'passed': row['status'] == 200 and 'text/html' in row['contentType']}]
            if checks[0]['passed']:
                checks += assess_catalogue(body, [edition for edition in editions if edition['locale'] == locale])
            result['catalogues'].append({**row, 'checks': checks, 'passed': all(check['passed'] for check in checks)})
            save()
        failures = 0
        for expected in editions:
            row, body = get('/reports/' + expected['slug'], expected['locale'])
            checks = [{'name': 'http_200_html', 'passed': row['status'] == 200 and 'text/html' in row['contentType']}]
            if checks[0]['passed']:
                checks += assess(body, expected)
            passed = all(check['passed'] for check in checks)
            result['pages'].append({**row, 'slug': expected['slug'], 'checks': checks, 'passed': passed})
            print(json.dumps({'slug': expected['slug'], 'locale': expected['locale'], 'passed': passed, 'failed': [check['name'] for check in checks if not check['passed']]}), flush=True)
            save()
            failures = 0 if passed else failures + 1
            if failures >= 3:
                raise RuntimeError('Three consecutive failing editions; stopped for inspection')
    except Exception as error:
        result['errors'].append({'type': type(error).__name__, 'message': str(error)[:1200]})
    finally:
        if before_passed:
            try:
                release('after')
            except Exception as error:
                result['errors'].append({'type': type(error).__name__, 'message': str(error)[:1200]})
        rows = result['pages'] + result['catalogues']
        result['summary'] = {'productEditions': len(result['pages']), 'editionsPassed': sum(row['passed'] for row in result['pages']),
                             'catalogueLocales': len(result['catalogues']), 'cataloguesPassed': sum(row['passed'] for row in result['catalogues']),
                             'assertions': sum(len(row['checks']) for row in rows),
                             'assertionsPassed': sum(check['passed'] for row in rows for check in row['checks']),
                             'requests': len(result['requests']), 'releaseUnchanged': len(result['releaseChecks']) == 2 and all(row['passed'] for row in result['releaseChecks'])}
        result['passed'] = (not result['errors'] and result['summary']['releaseUnchanged'] and len(result['pages']) == 45
                            and len(result['catalogues']) == 3 and all(row['passed'] for row in rows))
        result['completedAt'] = stamp()
        save()
        print(json.dumps({'output': str(out), 'passed': result['passed'], **result['summary']}), flush=True)
    return 0 if result['passed'] else 1

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', default=str(HERE / 'a17-source-manifest.json'))
    parser.add_argument('--self-test', action='store_true')
    parser.add_argument('--go-live', action='store_true')
    parser.add_argument('--expected-sha')
    parser.add_argument('--expected-tree')
    parser.add_argument('--expected-branch', default='complete-production-polish')
    parser.add_argument('--output-dir')
    sys.exit(main(parser.parse_args()))
