# Mobile dependency remediation — 29 November 2026

## Problem and change

The mobile lockfile at `da86947f1f89b1b8ab40310d89ac82ea84ab0b1e` was byte-identical to the deployed `10e56b5` baseline and reported 25 vulnerable packages: 1 critical, 9 high, 14 moderate and 1 low. The website production dependency audit had zero findings; it did not cover this separate mobile dependency tree. The mobile packages were reachable through production-declared Expo/React Native dependencies, even though many affected paths belong to CLI, Metro or development tooling. They are not classified wholesale as devDependencies-only.

The mobile lockfile now resolves patched transitive dependencies. Expo remains `54.0.37`, React Native remains `0.81.5`, and all 27 tracked mobile application/configuration/artwork files other than the two dependency manifests are unchanged. No SDK downgrade or SDK major upgrade was performed.

Explicit, bounded overrides preserve the working SDK while qualifying the affected build-tool interfaces:

- Keep the Metro family together at `0.83.8`. This published patch replaces its old `image-size` dependency with Metro's bounded image parser. A direct `image-size` v2 override was rejected during review because the previous Metro loader also passed file paths to the v1 API.
- Use PostCSS `8.5.34` inside `@expo/metro-config`, and brace-expansion `1.1.22` only for its v1 dependency range.
- Use glob `14.0.2` for the affected v13 range and minimatch `11.0.1` for the affected v9/v10 ranges. Older, different API families remain separate. These deliberate overrides were verified through the actual Expo build and project checks; they are not described as an Expo vendor certification.
- Set the minimum Node patch to `20.19.4`, matching the selected Metro patch. CI continues to use Node 22.

## Verification

| Check | Result |
| --- | --- |
| Full mobile npm audit | 0 vulnerabilities |
| Production-only mobile npm audit | 0 vulnerabilities |
| TypeScript | Pass |
| Expo Doctor 1.21.9 | 18/18 checks passed |
| Actual Expo export | Android Hermes, iOS Hermes and web bundles passed |
| Existing app/config/artwork preservation | 27 tracked files unchanged |

Local Expo Doctor initially encountered an automatic approval review rejection because unrestricted external request contents had not been established. Inspection of the installed Doctor source established that its schema request fetches a public SDK schema and validates the private project configuration locally. The successful run allowed only bodyless, credential-free GETs to exact public SDK/reference metadata URLs, rejected other request forms, disabled telemetry, and kept its child dependency-version check offline. All 18 checks still ran; no check was excluded, result fabricated or security threshold lowered. The separate final bundle build ran offline.

The Final Code Closure mobile gate now includes a high/critical production-dependency audit, retained JSON evidence, and Android/iOS/web export. An npm-install warning can no longer silently count as a clean mobile security result.

The local evidence is recorded in the release's `mobile-security/verification.json`, npm audit JSON, Doctor log/public-GET receipt, and bundle hash manifest. Final integration CI and source-identity evidence are attached to the release separately.

This verifies dependencies, static compatibility and generated bundles. It does not establish physical-device behavior, release signing, app-store acceptance or the original A52 independent assistive-technology requirement. No store submission, EAS cloud build, account/payment action or credential change occurred.

## Primary references

- Shell-quote corrected parser: https://github.com/advisories/GHSA-395f-4hp3-45gv
- Image parser issue: https://github.com/advisories/GHSA-5p2g-fcmc-qvqq
- PostCSS source-map issue: https://github.com/advisories/GHSA-fxqj-rqcc-2cmp
- Brace expansion patch: https://github.com/advisories/GHSA-q2hr-2g5m-vwhr
- Glob cancellation patch: https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
- Minimatch amplification patch: https://github.com/advisories/GHSA-g3hv-75wg-m249
- Expo dependency/SDK verification guidance: https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/

