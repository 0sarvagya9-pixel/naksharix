"""Qualify an actual internally signed Android APK without claiming distribution."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET
import zipfile

A = '{http://schemas.android.com/apk/res/android}'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(path):
    with Path(path).open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def inspect_manifest(xml, signature, config):
    root = ET.fromstring(xml)
    app = root.find('application')
    sdk = root.find('uses-sdk')
    require(app is not None and sdk is not None, 'Compiled APK manifest lacks application/SDK metadata')
    android = config['expo']['android']
    require(root.get('package') == android['package'], 'APK application ID differs from tracked source')
    require(root.get(A + 'versionName') == config['expo']['version'], 'APK version differs from tracked source')
    require(int(root.get(A + 'versionCode', '-1')) == android['versionCode'], 'APK version code differs from tracked source')
    target = int(sdk.get(A + 'targetSdkVersion', '0'))
    minimum = int(sdk.get(A + 'minSdkVersion', '0'))
    require(target >= minimum > 0, 'Invalid compiled SDK bounds')
    require(app.get(A + 'debuggable', 'false') == 'false', 'Release-mode APK must not enable debugging')
    require(not app.get(A + 'networkSecurityConfig'), 'Unreviewed network security config can override the cleartext policy')
    cleartext = app.get(A + 'usesCleartextTraffic', 'false' if target >= 28 else 'true')
    require(cleartext == 'false', 'APK must not allow cleartext traffic')
    permissions = sorted({node.get(A + 'name') for node in root if node.tag.startswith('uses-permission')})
    blocked = {name if '.' in name else 'android.permission.' + name for name in android.get('blockedPermissions', [])}
    # The native Panchang screen explicitly promises no device-location permission.
    blocked |= {'android.permission.ACCESS_FINE_LOCATION', 'android.permission.ACCESS_COARSE_LOCATION'}
    require(not (blocked & set(permissions)), 'APK contains a source-blocked or device-location permission')
    require(re.search(r'Signer #\d+ certificate DN:.*CN=Android Debug', signature, re.I), 'Expected internal-only debug signing identity')
    certs = re.findall(r'Signer #\d+ certificate SHA-256 digest: ([0-9a-fA-F]{64})', signature)
    require(certs, 'APK signature certificate SHA-256 evidence is missing')
    return {'applicationId': root.get('package'), 'versionName': root.get(A + 'versionName'),
            'versionCode': int(root.get(A + 'versionCode')), 'minSdk': minimum, 'targetSdk': target,
            'debuggable': False, 'effectiveCleartextTraffic': False, 'permissions': permissions,
            'blockedPermissionsAbsent': sorted(blocked), 'signingCertificateSHA256': certs,
            'signingScope': 'ANDROID_DEBUG_KEY_INTERNAL_TESTING_ONLY'}


def self_test():
    config = {'expo': {'version': '1.2.0', 'android': {'package': 'com.naksharix.app', 'versionCode': 8,
              'blockedPermissions': ['READ_MEDIA_IMAGES']}}}
    xml = '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.naksharix.app" android:versionName="1.2.0" android:versionCode="8"><uses-sdk android:minSdkVersion="24" android:targetSdkVersion="36"/><uses-permission android:name="android.permission.INTERNET"/><application android:debuggable="false" android:usesCleartextTraffic="false"/></manifest>'
    signature = 'Signer #1 certificate DN: CN=Android Debug, O=Android, C=US\nSigner #1 certificate SHA-256 digest: ' + 'a' * 64
    inspect_manifest(xml, signature, config)
    failures = [xml.replace('com.naksharix.app', 'com.invalid.app'), xml.replace('versionCode="8"', 'versionCode="9"'),
                xml.replace('debuggable="false"', 'debuggable="true"'), xml.replace('usesCleartextTraffic="false"', 'usesCleartextTraffic="true"'),
                xml.replace('<application ', '<application android:networkSecurityConfig="@xml/unreviewed_config" '),
                xml.replace('android.permission.INTERNET', 'android.permission.READ_MEDIA_IMAGES'),
                xml.replace('android.permission.INTERNET', 'android.permission.ACCESS_FINE_LOCATION')]
    for value in failures:
        try:
            inspect_manifest(value, signature, config)
        except ValueError:
            continue
        raise AssertionError('Invalid APK manifest fixture was accepted')
    for value in ['', signature.replace('Android Debug', 'Unreviewed Production')]:
        try:
            inspect_manifest(xml, value, config)
        except ValueError:
            continue
        raise AssertionError('Invalid signature fixture was accepted')
    print('ANDROID_ARTIFACT_VALIDATOR_SELF_TEST=PASS;POSITIVE=1;NEGATIVE=9;APK_BUILD_CLAIMED=NO')


def main(args):
    apk, output = args.apk.resolve(), args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    config = json.loads(Path('mobile-app/app.json').read_bytes())
    actual_source = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    require(actual_source == args.expected_source, 'Checkout is not the exact requested source commit')
    manifest = subprocess.check_output([str(args.apkanalyzer), 'manifest', 'print', str(apk)], text=True)
    (output / 'AndroidManifest.xml').write_text(manifest)
    signer = subprocess.run([str(args.apksigner), 'verify', '--verbose', '--print-certs', str(apk)],
                            text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    (output / 'apksigner-verify.log').write_text(signer.stdout)
    require(signer.returncode == 0, 'apksigner rejected the APK')
    inspection = inspect_manifest(manifest, signer.stdout, config)
    with zipfile.ZipFile(apk) as package:
        require(package.testzip() is None, 'APK ZIP integrity failed')
        names = package.namelist()
        dex = [name for name in names if re.fullmatch(r'classes\d*\.dex', name)]
        require(dex and 'AndroidManifest.xml' in names and 'assets/index.android.bundle' in names, 'APK lacks compiled native/JS application payload')
        require(package.getinfo('assets/index.android.bundle').file_size > 300000, 'Embedded release JS bundle is unexpectedly small')
        abis = sorted({name.split('/')[1] for name in names if name.startswith('lib/') and name.endswith('.so')})
        require(abis, 'APK lacks native libraries')
    source_paths = ['mobile-app/package.json', 'mobile-app/package-lock.json', 'mobile-app/app.json',
                    'mobile-app/scripts/expo-tar8-compat.cjs', '.github/workflows/android-native-build.yml',
                    'scripts/qa-android-artifact.py']
    result = {'status': 'PASS', 'scope': 'Exact-source release-mode internally debug-signed APK artifact verification; no physical-device, distribution or Play signing acceptance.',
              'sourceCommit': actual_source, 'sourceTree': subprocess.check_output(['git', 'rev-parse', 'HEAD^{tree}'], text=True).strip(),
              'mobileTree': subprocess.check_output(['git', 'rev-parse', 'HEAD:mobile-app'], text=True).strip(),
              'sourceFiles': [{'path': path, 'sha256': sha(path)} for path in source_paths],
              'apk': {'name': apk.name, 'bytes': apk.stat().st_size, 'sha256': sha(apk), 'dexFiles': dex, 'nativeABIs': abis},
              'manifest': inspection, 'apksignerExitCode': signer.returncode,
              'productionSigningClaimed': False, 'storeSubmissionClaimed': False, 'physicalDeviceAcceptanceClaimed': False}
    (output / 'android-artifact-verification.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--self-test', action='store_true')
    parser.add_argument('--apk', type=Path)
    parser.add_argument('--apkanalyzer', type=Path)
    parser.add_argument('--apksigner', type=Path)
    parser.add_argument('--expected-source')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.self_test:
        self_test()
    else:
        require(all((args.apk, args.apkanalyzer, args.apksigner, args.expected_source, args.output)), 'APK, SDK tools, exact source and output are required')
        main(args)
