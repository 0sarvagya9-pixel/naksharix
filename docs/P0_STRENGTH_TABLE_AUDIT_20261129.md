# P0-06 / A21: continuation review of the remaining numerical differences

## Decision

No source-backed numerical engine correction was established in this review. The production candidates, original independent expected values, original 0.25-virupa tolerance, and public/expert qualification fences are unchanged. P0-06 and A21 remain open.

The strict gate was freshly executed against continuation commit `a85068b`. It exited **2**, with the same **144/194 passing cells and 50 failures** as the recovered checkpoint: **10 primary differences, 40 inherited planetary/house totals, zero unexplained composite failures**. Each named chart remains 72/97. A successful diagnostic process must not be described as acceptance.

This review first read the preserved reference reconciliation and motion experiments. It did not repeat the rejected date shifts, rounded full-rate substitution, modern orbital-element substitution, or per-varga friendship substitution. The additional investigation below addresses a narrower unresolved possibility: whether the classical book's literal product tables or ordinary printed precision account for the remaining motion differences.

## Literal source products do not qualify the motion calculation

Primary source: [B. V. Raman, Graha and Bhava Balas](https://astrojyotish.info/pdf/graha-bhava-balas.pdf), articles 94–107 and Tables IV–IX, physical pages 117–122. The six table pages were visually inspected. The new diagnostic fixture retains the particular printed products required by the two original reference dates, including inconsistent entries. No table entry was silently repaired.

The independent script imports no production module. It reproduces the frozen continuous-rate baseline, then substitutes the literal digit-decomposed products, preserving the declared epoch, corrections, true longitudes, and original expected strengths. Of the ten non-luminary comparisons, the continuous candidate passes four; the literal-table experiment passes three. None of the six original motion failures closes. In particular:

| Chart / planet | Continuous candidate | Literal printed products | Original expected |
|---|---:|---:|---:|
| 1979 Jupiter | 3.859311 | 4.645857 | 3.18 |
| 2025 Jupiter | 51.088376 | 49.918984 | 51.15 |
| 2025 Mercury | 25.479465 | 25.480313 | 25.76 |
| 2025 Venus | 37.125776 | 37.127199 | 38.25 |

The selected Jupiter table products contain three inconsistencies larger than their printed precision: 20,000 days is printed as 221.96 degrees, 9,000 days as 78.87, and 600 days as 42.86. The continuous products are respectively 221.926847, 27.867081, and 49.857805. The last two are also visibly inconsistent with scaling neighboring rows. Literal transcription therefore cannot be promoted into a qualified replacement model. These observations concern the inspected edition; they do not identify the tables used by either commercial publisher.

## Ordinary precision cannot close any remaining motion failure

The diagnostic bounds both rounding and truncation by allowing a full last printed unit for every selected product and the fractional-day term. It also allows replacing the computed true longitude with the corresponding independently published longitude, plus a full arcsecond of coordinate precision. Every tested midpoint remains well away from its antipodal branch.

For inner planets the strength error bound is `(apogee error + mean-Sun error / 2) / 3`; for outer planets it is `(mean-Sun error + planet-mean error / 2) / 3`. Coordinate error contributes its angular magnitude divided by six. These are conservative arithmetic bounds on precision loss, not assumptions about an undocumented vendor model.

| Original failed motion cell | Candidate minus expected | Maximum change from ordinary table precision and published coordinates | Extra change needed merely to reach 0.25 tolerance |
|---|---:|---:|---:|
| 1979 Mars | +0.501979 | 0.008492 | 0.251979 |
| 1979 Mercury | −2.590880 | 0.021994 | 2.340880 |
| 1979 Jupiter | +0.679311 | 0.014677 | 0.429311 |
| 1979 Saturn | −0.683998 | 0.013576 | 0.433998 |
| 2025 Mercury | −0.280535 | 0.021811 | 0.030535 |
| 2025 Venus | −1.124224 | 0.021645 | 0.874224 |

Even the closest case, 2025 Mercury, cannot enter the original gate through this precision allowance. The envelope intentionally excludes typographical errors and undisclosed algorithm changes; the literal experiment above evaluates the actual selected printed entries separately.

## What is known about the four positional differences

The prior independent source-field reconciliation remains intact. The [1979 AstroSage report](https://www.astrosage.com/pdf/brihat-horoscope.pdf) prints two D7 signs inconsistent with equal-seven partitioning of its own longitudes. Saturn's Capricorn-versus-Sagittarius difference explains the 15-virupa Sthana residual. Published coordinate rounding cannot cross either disputed boundary.

For the [2025 OneKundli / Dhruv report](https://onekundli.com/wp-content/uploads/2025/02/OneKundli-Sample-Report.pdf), all 49 divisional signs and all 42 directed compound friendships agree with the engine. Its printed fields produce Saptavargaja totals of 105, 108.75 and 99.375 for Mercury, Jupiter and Saturn using the declared weights; the printed totals are 90, 82.5 and 114.38. Four other planets agree. A whole-sign D1 Moolatrikona sensitivity explains only Saturn and conflicts with another previously matching example. There is no justified per-planet adjustment.

## Exact unresolved inputs

The remaining blocker is missing reference calculation provenance, not an additional ephemeris-position comparison or a larger numerical tolerance.

| Discrepancy | Reference data needed to identify a defensible correction |
|---|---|
| 1979 Saturn Sthana | Publisher's D7 partition rule and actual unrounded input longitude used for D7, plus its Saturn D7 dignity award. The report's printed longitude and printed D7 cannot both follow the declared equal-seven rule. |
| 2025 Mercury/Jupiter/Saturn Sthana | Seven individual dignity awards for each of these planets, with the sign lord, friendship basis, and D1 Moolatrikona interval used. Printed signs and friendship alone do not determine the published totals under the selected convention. |
| 1979 Mars/Mercury/Jupiter/Saturn motion; 2025 Mercury/Venus motion | Publisher mean Sun, each relevant planet's mean longitude and seeghrocha, true longitude actually used, elapsed day count, time scale/epoch, rate and correction tables, zodiac zero, and midpoint/folding convention, tied to the report software/version. |

One published strength constrains only the folded combination `seeghrocha − (mean + true) / 2`; it does not identify the missing means and seeghrocha separately. The diagnostic records the nearest-branch correction intervals without treating their inverse solutions as publisher data. Fitting an epoch or correction constant to those intervals would not provide independent acceptance.

An authoritative method/intermediate export or an independently reviewed reference set with an explicitly accepted method can resolve this. Any future replacement reference requires a recorded acceptance decision and retention of the original failed comparisons. Neither a model-assisted review nor another internally passing diagnostic supplies qualified practitioner approval.

## Reproduction and limits

```sh
STRENGTH_QUALIFICATION_OUTPUT=/absolute/path/strict.json npm run qa:strength-acceptance
node scripts/diagnose-strength-table-provenance.mjs /absolute/path/table-audit.json
```

The first command is the original acceptance gate and remains blocked. The second is a standalone provenance diagnostic; exit zero means only that its arithmetic and frozen-input invariants ran successfully. It emits input hashes, all ten motion comparisons, literal means, precision bounds, source-coordinate sensitivities, and conditional inverse intervals. It is not added to the acceptance gate and cannot activate public strength.

The motional input SHA-256 remains `079e556f2e6e0ed6683c972740dd14aaff2086a8f8eca422da60ae6012c184c5`. This change adds only a diagnostic script, its separately labeled source transcription, and this report. It makes no production numerical change and supplies no release or expert certification.
