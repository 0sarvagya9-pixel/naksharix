# Shared calculation method qualification

## The two results remain separate

The original two strength references still contain **194 comparisons: 144 numerical passes and 50 numerical failures at the unchanged tolerance of 0.25 virupa**. No expected value, actual calculation, tolerance, reference input or failure flag is changed by this contract.

Those 50 differences have a separate, independently reviewed source and mathematical disposition: four positional roots, six motion roots and 40 inherited comparisons. A failed total receives a disposition only when every failed root in its dependency graph is covered. This source qualification is not a claim to reproduce an undocumented publisher implementation, to predict an individual's outcomes, or to certify all dates and all calculation variants.

`scripts/qa-strength-reference-qualification.mjs` keeps its original raw report and strict numerical acceptance behavior. It evaluates the separate method gate against the same freshly calculated comparison object, without calculating the reference cases a second time. When `STRENGTH_QUALIFICATION_OUTPUT` is set, the raw JSON remains at that path and the additional method receipt is written beside it with the suffix `.methodology.json`. `qa:strength-acceptance` still refuses raw numerical parity while those 50 differences remain.

## Named method and evidence

The shared descriptor is exported by `lib/astrology/calculation-contract.ts` as `naksharix_calculation_contract_v1`. Its reviewed strength profile is `naksharix_strength_reference_profile_v1`.

| Part | Retained method | Evidence boundary |
|---|---|---|
| Positional strength | Raman dignity awards; directed natal compound friendship; degree-qualified Moolatrikona in D1 only; the named equal varga partitions | Four original positional discrepancies are accepted as incompatibilities with this stated profile. The publisher's undisclosed alternative method is not inferred. |
| Motion | Jain's 1900/76E nominal mean/apex epoch and corrections, Lahiri-style true coordinates, exact Sūrya Siddhānta rate ratios and continuous arithmetic | Six original motion discrepancies are accepted for the explicitly named continuous-rate convention. Repeated rounding of every printed increment is not claimed. |
| Ayana, Hora and luminary accounting | `raman_15_degree_table`, `seasonal_day_night`, `separate_kendra` | The reviewed record is attached only to this exact selection with `historical_nonlunar` true longitudes. Other retained experimental variants receive no inherited reference qualification. |
| Matching | Existing `naksharix_ashtakoot_27_nakshatra_v3` | Complete-input numerical behavior and existing admission rules remain unchanged. This strength review does not establish full traditional provenance for the existing Vashya, Yoni, Graha Maitri or Gana rules. |

Primary source identities are retained in the descriptor and review ledger:

- B. V. Raman, *Graha and Bhava Balas*, article 30 and physical PDF pages 27–29. [Retained edition](https://astrojyotish.info/pdf/graha-bhava-balas.pdf), SHA-256 `727c8063f64816a0c1c7f6bc577c249629854e980bf860bf4cfd8de16ec9bab2`.
- V. P. Jain, *Elements of Astronomy and Astrological Calculations*, sections 14.8–14.10, 24.2 and 25.1–25.2; physical PDF pages 113–114, 188 and 213–217. [Retained edition](https://astrofoxx.wordpress.com/wp-content/uploads/2018/11/jyotish_elements-of-astronomy_v-p-jain-1.pdf), SHA-256 `e57b11e47c96abf0ee27fcd3d3d2c2ad5307dffd82ddb2033362060011733368`.
- Bapu Deva Sastri, 1861 translation of *Sūrya Siddhānta*, chapter I, verses 29–32 and 37. [Pinned page revision](https://en.wikisource.org/w/index.php?title=Page:English_translation_of_the_Surya_Siddhanta_and_the_Siddhanta_Siromani_by_Sastri,_1861.djvu/15&oldid=14557711); companion revision 14557712.

The motion precision qualification is deliberate: 35 of the 36 worked increment cells agree within the last printed unit; the printed solar 60-day increment uses a rounded daily rate. This does not support a claim that exact continuous arithmetic reproduces every printed intermediate literally. The retained 1900–2050 research window is a computational bound, not a guarantee of astronomical accuracy throughout that interval.

Independent review identities are recorded as hashes, not as practitioner credentials: positional review `7ad9f505e73540d6799f1f964b7494b0b9c38bc77761206616360ef1b5e5247e`; motion and full original-row lineage review `d94817f39daabcc5dcb2a8c4f1f0e4d6d4a672f9865a0be0e6e188749f5e5703`.

## One descriptor without changing existing report bodies

The contract is attached to actual producer objects through a `WeakMap` sidecar. The returned object has the same identity, own keys and JSON as before. It has no new hidden property, symbol or `toJSON` method. The normalizer explicitly forwards the sidecar when it creates a report object.

| Consumer | Actual shared integration |
|---|---|
| Kundli | Canonical and public chart producers, normalizer and response header; the separately reviewed legacy POST adapter uses the approved provider and retains DELETE behavior. |
| Personalized horoscope | Existing nested natal chart and its declared provider/coordinate version identify the same descriptor. General sign guidance is explicitly separate. |
| Premium reports | Existing assemblers retain their full serialized results and all input, content and QC hash preimages. The sidecar is outside paid sections and stored DTOs. |
| Matching | Existing matching producer and unchanged matching-mode value; response identity requires the actual registered charts or producer sidecar. |
| AI context | Existing saved-chart producer uses the shared method label and supplies the same descriptor without changing its JSON or ownership checks. |
| Panchang | Existing producer and API response header, preserving civil-day versus birth/reference-instant semantics. |
| Education | The original six-language object initializer remains intact for localization extraction. A separate binding statement and article attribute expose the contract reference without new translations. |
| Commercial API | Existing business adapter and header outside the result body; authorization, licence and feature gates remain authoritative. |
| Mobile | Existing server Panchang endpoint and general-horoscope header. The latter explicitly says `sign_guidance`; this is not a new native application qualification. |
| Future integrations | Reuse the exported contract and existing provider/business adapters. This is an extension contract, not evidence that an unspecified future client has executed. |

`X-Naksharix-Calculation-Contract` identifies the method catalogue. It is not authentication or a per-record quality certificate. Cached DTOs may recover this catalogue identity only from the existing exact `own_engine` provider and coordinate version, including the appropriate nested natal charts. Unknown identities do not receive the header.

The canonical terminology registry remains `lib/localization/vedic-terminology.json`, schema version 1, SHA-256 `14a4a8852abc8be705e0614cf007aefbc855d953dc785b91db3d33925a3e35c3`. Its stable term IDs, localized wording and independent astrology/native-review requirements are unchanged. Additional method definitions explain this profile; they do not replace or approve translations.

## Refusal conditions and verification

The separate gate pins its complete reviewed ledger, all 194 raw row records, the original reference projection, the exact calculation source set and the integrated consumer sources. It reconstructs failed-root lineage. Changed sources, missing or duplicate rows, altered inputs, altered expected or actual values, widened tolerance, changed pass flags, missing dependencies, changed activation flags or unreviewed failures cause refusal. The ledger cannot be edited into a blanket waiver: its expected digest is part of the gate implementation.

`qa:all` runs the existing strength comparison, the focused contract test and the legacy provider test. The focused contract test checks real existing producer results against exact restored baseline source, including the three paid-report branches and their original QC receipts. It also checks the education initializer, the canonical terminology identity, cache transport identity and adversarial gate refusals. It does not regenerate or newly qualify the 45 historical PDFs, run another full reference comparison, contact a database or make a paid call.

All existing `verified`, `fullShadbalaVerified`, `fullBhavaBalaVerified`, public-activation and professional-review controls retain their original values. A consumer using the common natal engine does not thereby consume or release held advanced strength. This document describes a scoped shared method contract; final release acceptance still requires the exact integrated source to pass its native gates.
