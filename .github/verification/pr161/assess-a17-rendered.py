#!/usr/bin/env python3
"""Assess a saved hydrated DOM with the unchanged original A17 assertion functions."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ORIGINAL = HERE / 'verify-a17-public.py'
ORIGINAL_SHA = '4cc0ff68f7be08595a651773d6a5261a540dad3f9830f7e7afc98543e1e0d42a'
assert hashlib.sha256(ORIGINAL.read_bytes()).hexdigest() == ORIGINAL_SHA
spec = importlib.util.spec_from_file_location('original_a17_contract', ORIGINAL)
contract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(contract)

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--capture', required=True)
parser.add_argument('--manifest', required=True)
parser.add_argument('--output', required=True)
args = parser.parse_args()
capture = json.loads(Path(args.capture).read_text())
manifest = json.loads(Path(args.manifest).read_text())
body = Path(capture['hydratedDomFile']).read_text()
checks = [{'name': 'http_200_html', 'passed': capture['status'] == 200 and 'text/html' in capture['contentType']}]
if capture['kind'] == 'detail':
    expected = [row for row in manifest['editions'] if row['slug'] == capture['slug'] and row['locale'] == capture['locale']]
    assert len(expected) == 1
    checks += contract.assess(body, expected[0])
elif capture['kind'] == 'catalogue':
    expected = [row for row in manifest['editions'] if row['locale'] == capture['locale']]
    assert len(expected) == 15
    checks += contract.assess_catalogue(body, expected)
else:
    raise AssertionError('Unsupported capture kind')
original_count = len(checks)
original_passed = sum(bool(check['passed']) for check in checks)
visible = capture['visibility']
checks.append({'name': 'browser_visible_main_contract',
               'passed': visible['passed'] and capture['hydrationReady'] and not capture['pageErrors'],
               'actual': {'passed': visible['passed'], 'hydrationReady': capture['hydrationReady'],
                          'pageErrors': len(capture['pageErrors']), 'failedVisibilityFacts': [row['name'] for row in visible['facts'] if not row['passed']]},
               'expected': {'visibleMainContract': True, 'hydrationReady': True, 'pageErrors': 0}})
result = {'checks': checks, 'passed': all(check['passed'] for check in checks),
          'originalAssertionCount': original_count, 'originalAssertionsPassed': original_passed,
          'originalAssessorSha256': ORIGINAL_SHA, 'visibilityGateCount': 1,
          'visibilityGatePassed': int(checks[-1]['passed'])}
Path(args.output).write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({'passed': result['passed'], 'assertions': len(checks), 'originalAssertions': original_count,
                  'failed': [row['name'] for row in checks if not row['passed']]}))
