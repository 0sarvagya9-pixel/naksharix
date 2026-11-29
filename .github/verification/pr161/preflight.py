"""Verify a fixed public acceptance bundle before any production browser request."""
from pathlib import Path
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
import re
import subprocess

HERE = Path(__file__).resolve().parent
REPO = Path.cwd().resolve()
BRANCH = 'ops/public-acceptance-pr161-20261129-r2'
REPOSITORY = '0sarvagya9-pixel/naksharix'
PREFIX = '.github/verification/pr161/'
WORKFLOW = '.github/workflows/production-public-acceptance.yml'
FULL_SHA = re.compile(r'[0-9a-f]{40}')


def require(value, message):
    if not value:
        raise AssertionError(message)


def git(*args):
    return subprocess.check_output(['git', '-c', f'safe.directory={REPO}', *args], cwd=REPO, text=True).strip()


def file_sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def safe_file(name):
    path = Path(name)
    require(not path.is_absolute() and '..' not in path.parts, 'Unsafe bundle path')
    target = REPO / path
    require(target.is_file() and not target.is_symlink(), 'Bundle member must be a regular file')
    require(target.resolve().is_relative_to(REPO), 'Bundle member leaves checkout')
    return target


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--suite', required=True, choices=['guest', 'navigation', 'a17'])
args = parser.parse_args()
output = REPO / '.qa-acceptance'
require(not output.exists(), 'Each hosted job must start with a new evidence directory')
output.mkdir()
receipt = {
    'startedAt': datetime.now(timezone.utc).isoformat(),
    'suite': args.suite,
    'execution': 'isolated-github-actions-public-acceptance',
    'productionRequests': 0,
    'passed': False,
    'phase': 'FAIL',
}
try:
    require(os.environ.get('GITHUB_ACTIONS') == 'true', 'Only the reviewed hosted Actions execution is admitted')
    require(os.environ.get('GITHUB_EVENT_NAME') == 'push', 'Unexpected workflow event')
    require(os.environ.get('GITHUB_REPOSITORY') == REPOSITORY, 'Unexpected repository')
    require(os.environ.get('GITHUB_REF') == 'refs/heads/' + BRANCH, 'Unexpected operations branch')
    require(os.environ.get('GITHUB_WORKSPACE') and Path(os.environ['GITHUB_WORKSPACE']).resolve() == REPO, 'Checkout differs from the exact hosted workspace')
    require(Path(git('rev-parse', '--show-toplevel')).resolve() == REPO, 'Unexpected checkout root')
    operations_sha = git('rev-parse', 'HEAD')
    require(FULL_SHA.fullmatch(operations_sha) and operations_sha == os.environ.get('GITHUB_SHA'), 'Operations checkout SHA differs from this workflow run')
    binding_path = HERE / 'production-binding.json'
    manifest_path = HERE / 'bundle-manifest.json'
    binding = json.loads(binding_path.read_text())
    manifest = json.loads(manifest_path.read_text())
    require(binding['schemaVersion'] == 1 and binding['coordinatorGo'] is True, 'Explicit final coordinator binding is required')
    source_sha, source_tree = binding['production']['sha'], binding['production']['tree']
    require(FULL_SHA.fullmatch(source_sha) and FULL_SHA.fullmatch(source_tree), 'Full production source identities required')
    require(binding['production']['origin'] == 'https://www.naksharix.com', 'Only the fixed canonical public origin is admitted')
    require(binding['production']['branch'] == 'complete-production-polish' and binding['production']['environment'] == 'production', 'Production binding differs')
    require(source_sha == os.environ.get('EXPECTED_SHA') and source_tree == os.environ.get('EXPECTED_TREE'), 'Workflow and binding source identities differ')
    git('merge-base', '--is-ancestor', source_sha, operations_sha)
    operations_parents = git('show', '-s', '--format=%P', operations_sha).split()
    require(operations_parents == [source_sha], 'Operations commit must have the exact production merge as its sole parent')
    require(git('rev-parse', source_sha + '^{tree}') == source_tree, 'Actual production checkout tree differs')
    require(manifest['productionSource'] == {'sha': source_sha, 'tree': source_tree}, 'Bundle manifest identifies another source')
    require(manifest['operationsBranch'] == BRANCH, 'Bundle manifest identifies another branch')
    approved = manifest['repositoryFiles']
    require(len(approved) == len(set(approved)), 'Duplicate approved verification file')
    require(all(name == WORKFLOW or name.startswith(PREFIX) for name in approved), 'Operations diff extends beyond verification files')
    changed = git('diff', '--no-renames', '--name-only', source_sha, operations_sha).splitlines()
    require(sorted(changed) == sorted(approved), 'Operations checkout changes unexpected production files')
    require(sorted(manifest['fileSha256']) == sorted(set(approved) - {PREFIX + 'bundle-manifest.json'}), 'Bundle hash set is incomplete')
    for name, digest in manifest['fileSha256'].items():
        require(re.fullmatch(r'[0-9a-f]{64}', digest), 'Invalid approved file digest')
        require(file_sha(safe_file(name)) == digest, 'Approved verification file bytes changed: ' + name)
    require(not git('diff', '--name-only', 'HEAD', '--', *approved), 'Tracked verification payload changed after checkout')
    ready = binding['readyReceipt']['deployment']
    require(ready['state'] == 'READY' and ready['target'] == 'production', 'Bound deployment is not production READY')
    require(ready['id'] == binding['production']['deploymentId'], 'Deployment identity differs')
    require(ready['meta']['githubCommitSha'] == source_sha and ready['meta']['githubCommitRef'] == 'complete-production-polish', 'Deployment source differs')
    require({'www.naksharix.com', 'naksharix.com'}.issubset(ready['alias']), 'Production aliases are incomplete')
    require(binding['readyReceipt']['acceptedTree'] == source_tree, 'Deployment accepted tree differs')
    identity = binding['identityReceipt']
    require(identity['status'] == 200, 'Bound coordinator identity read failed')
    require(identity['body']['data'] == {'commitSha': source_sha, 'branch': 'complete-production-polish', 'environment': 'production', 'service': 'naksharix'}, 'Bound public release identity differs')
    require(binding['allowedProductionMethods'] == ['GET', 'HEAD'], 'Read-only execution policy differs')
    require(binding['failedCaseRetries'] == 0, 'Failed-case retry policy differs')
    require(manifest['expectedCoverage'] == {'guest': 63, 'navigation': 21, 'reportEditions': 45, 'catalogues': 3, 'a17Assertions': 1137}, 'Original acceptance coverage differs')
    receipt.update({
        'passed': True,
        'phase': 'PASS',
        'runId': os.environ['GITHUB_RUN_ID'],
        'runAttempt': os.environ['GITHUB_RUN_ATTEMPT'],
        'job': os.environ['GITHUB_JOB'],
        'repository': REPOSITORY,
        'operationsBranch': BRANCH,
        'operationsSha': operations_sha,
        'operationsTree': git('rev-parse', 'HEAD^{tree}'),
        'operationsParent': source_sha,
        'productionSha': source_sha,
        'productionTree': source_tree,
        'sourceSha': source_sha,
        'sourceTree': source_tree,
        'productionSource': {'sha': source_sha, 'tree': source_tree},
        'productionFilesUnchanged': True,
        'approvedFiles': approved,
        'bundleManifestSha256': file_sha(manifest_path),
        'productionBindingSha256': file_sha(binding_path),
        'workflowSha256': file_sha(REPO / WORKFLOW),
        'verifiedPayloadHashes': manifest['fileSha256'],
        'scope': 'Source and existing READY/identity binding only; each browser runner must freshly confirm the deployed release before and after its own read-only checks.',
    })
except Exception as exc:
    receipt['error'] = type(exc).__name__ + ': ' + str(exc)
    raise
finally:
    receipt['completedAt'] = datetime.now(timezone.utc).isoformat()
    serialized = json.dumps(receipt, sort_keys=True, separators=(',', ':'))
    (output / 'production-source-gate.json').write_text(serialized + '\n')
    print('PRODUCTION_SOURCE_GATE_JSON ' + serialized)
