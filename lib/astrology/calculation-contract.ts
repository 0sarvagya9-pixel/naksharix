/** Shared method identity and terminology. This module never calculates scores
 * or changes a provider, public activation fence, or professional-review flag. */
export const CALCULATION_CONTRACT_VERSION = "naksharix_calculation_contract_v1" as const;
export const MATCHING_METHOD_ID = "naksharix_ashtakoot_27_nakshatra_v3" as const;
export const STRENGTH_REFERENCE_PROFILE_ID = "naksharix_strength_reference_profile_v1" as const;
export const MOTIONAL_CONVENTION_ID = "jain_lahiri_1900_76e_continuous_surya_rates_table_corrections_retained_v1" as const;

function freeze<T>(value: T): Readonly<T> {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

export const calculationMethodContract = freeze({
  version: CALCULATION_CONTRACT_VERSION,
  identityMeaning: "A shared description of selected methods and evidence scopes; not a blanket accuracy or release approval.",
  terminologyRegistry: {
    path: "lib/localization/vedic-terminology.json",
    schemaVersion: 1,
    sha256: "14a4a8852abc8be705e0614cf007aefbc855d953dc785b91db3d33925a3e35c3",
    scope: "The existing canonical term IDs and localized wording remain authoritative. Their independent astrology and native-language review requirements are unchanged.",
    methodDefinitions: "The definitions below describe this calculation profile; they do not replace or approve translations in the canonical registry."
  },
  methodTerms: {
    rashi: "Twelve equal thirty-degree sidereal signs in the selected coordinate frame.",
    nakshatra: "Twenty-seven equal lunar divisions; boundary handling follows the shared longitude implementation.",
    natalHouses: "Whole-sign natal houses; the internal quadrant Bhava-strength profile is separately named.",
    virupa: "One sixtieth of a rupa; retain the original reference tolerance of 0.25 virupa.",
    rawNumericalParity: "The unmodified actual-to-reference comparison; source adjudication does not turn a failed comparison into a numerical pass.",
    methodAdjudication: "Independent source and mathematical qualification of a named recipe or source incompatibility, with all original comparisons retained."
  },
  natal: {
    aiContextLabel: "Lahiri, whole-sign houses",
    coordinateVersion: "naksharix-natal-coordinates/1",
    defaultPhysicalLongitudeMethod: "historical_nonlunar",
    optionalPhysicalLongitudeMethod: "apparent_iae_p03",
    ayanamsa: "Lahiri; retain each provider's explicit lunar and physical-coordinate versions.",
    houses: "whole_sign",
    source: "Existing shared natal-coordinates and civil-time modules; no provider change."
  },
  matching: {
    method: MATCHING_METHOD_ID,
    participantOrientation: "First input is the bride row; second input is the groom column where a directed rule applies.",
    domain: "Existing twenty-seven-nakshatra, eight-factor base profile; incomplete inputs remain unavailable.",
    qualification: "Input admission and retained numerical behavior are verified separately. Full traditional-method provenance for Vashya, Yoni, Graha Maitri and Gana remains limited.",
    claims: "No named publisher parity, cancellation-system completeness, or predictive certification is supplied by this contract."
  },
  strengthReference: {
    profile: STRENGTH_REFERENCE_PROFILE_ID,
    positional: "Raman article 30 dignity weights, natal directed compound friendship, degree-qualified D1-only Moolatrikona and named equal partitions.",
    motion: MOTIONAL_CONVENTION_ID,
    ayana: "raman_15_degree_table",
    hora: "seasonal_day_night",
    luminary: "separate_kendra",
    trueLongitudeMethod: "historical_nonlunar",
    motionWindow: "Existing 1900–2050 research bounds, not an accuracy guarantee for every date.",
    motionPrecision: "Exact Surya Siddhanta rate ratios with Jain's 1900/76E nominal epoch and corrections; continuous arithmetic, not literal repeated rounding of every printed increment.",
    rawReference: { compared: 194, passed: 144, failed: 50, toleranceVirupas: 0.25, status: "BLOCKED" },
    adjudication: {
      status: "INDEPENDENTLY_QUALIFIED_NAMED_METHOD",
      positionalRoots: 4, motionRoots: 6, inheritedRows: 40, unresolvedInOriginal50: 0,
      scope: "The original two captured reference cases and their reviewed dependency graph.",
      positionalReviewSha256: "7ad9f505e73540d6799f1f964b7494b0b9c38bc77761206616360ef1b5e5247e",
      motionReviewSha256: "d94817f39daabcc5dcb2a8c4f1f0e4d6d4a672f9865a0be0e6e188749f5e5703",
      reviewerKind: "Independent model-assisted primary-source and mathematical review; no practitioner credential claimed."
    },
    publicEnabled: false,
    expertCertified: false
  },
  sourceProvenance: [
    { author: "B.V. Raman", title: "Graha and Bhava Balas", locator: "Article 30; physical pages 27–29", url: "https://astrojyotish.info/pdf/graha-bhava-balas.pdf", sha256: "727c8063f64816a0c1c7f6bc577c249629854e980bf860bf4cfd8de16ec9bab2" },
    { author: "V.P. Jain", title: "Elements of Astronomy and Astrological Calculations", locator: "Sections 14.8–14.10, 24.2, 25.1–25.2; physical pages 113–114, 188, 213–217", url: "https://astrofoxx.wordpress.com/wp-content/uploads/2018/11/jyotish_elements-of-astronomy_v-p-jain-1.pdf", sha256: "e57b11e47c96abf0ee27fcd3d3d2c2ad5307dffd82ddb2033362060011733368" },
    { author: "Bapu Deva Sastri", title: "Surya Siddhanta, 1861 translation", locator: "Chapter I.29–32, 37; immutable page revisions 14557711/14557712", url: "https://en.wikisource.org/w/index.php?title=Page:English_translation_of_the_Surya_Siddhanta_and_the_Siddhanta_Siromani_by_Sastri,_1861.djvu/15&oldid=14557711" }
  ],
  consumerPolicy: "Consumers retain provider/method identities and unavailable states. A shared natal context does not authorize held advanced outputs. Existing public activation and review controls remain authoritative."
} as const);

export type StrengthContractSelection = {
  ayana: string;
  hora: string;
  luminary: string;
  physicalLongitudeMethod: string;
};

/** Attach evidence only to the exact selected reference profile. Other retained
 * experimental variants must not inherit its accepted reference disposition. */
export function describeStrengthMethod(selection: StrengthContractSelection) {
  const covered = selection.ayana === "raman_15_degree_table" &&
    selection.hora === "seasonal_day_night" && selection.luminary === "separate_kendra" &&
    selection.physicalLongitudeMethod === "historical_nonlunar";
  return freeze({
    contractVersion: CALCULATION_CONTRACT_VERSION,
    selected: { ...selection },
    referenceProfile: covered ? STRENGTH_REFERENCE_PROFILE_ID : null,
    referenceEvidence: covered ? calculationMethodContract.strengthReference : null,
    qualification: covered ? "REFERENCE_PAIR_SOURCE_ADJUDICATED" : "NOT_COVERED_BY_REFERENCE_PAIR",
    publicEnabled: false,
    expertCertified: false
  } as const);
}

export type CalculationConsumer = "natal_chart" | "public_birth_chart" | "panchang" |
  "matching" | "premium_report" | "ai_context" | "business_api" | "horoscope" |
  "education" | "strength_evidence";

type CalculationBinding = Readonly<{
  version: typeof CALCULATION_CONTRACT_VERSION;
  consumer: CalculationConsumer;
  contract: typeof calculationMethodContract;
  strengthSelection: ReturnType<typeof describeStrengthMethod> | null;
}>;

// A sidecar intentionally leaves every DTO and paid hash input untouched.
// In particular, it adds no enumerable field, symbol, toJSON method, or clone.
const bindings = new WeakMap<object, CalculationBinding>();

export function bindCalculationContract<T extends object>(
  value: T,
  consumer: CalculationConsumer,
  selection?: StrengthContractSelection
): T {
  bindings.set(value, Object.freeze({
    version: CALCULATION_CONTRACT_VERSION,
    consumer,
    contract: calculationMethodContract,
    strengthSelection: selection ? describeStrengthMethod(selection) : null
  }));
  return value;
}

/** Consumers that serialize a result must retrieve the descriptor separately.
 * It must never be inserted into paid sections or an existing input/hash DTO. */
export function calculationContractFor(value: unknown): CalculationBinding | null {
  return value !== null && typeof value === "object" ? bindings.get(value) ?? null : null;
}

/** Carry the existing provider identity across a normalizer's object spread. */
export function forwardCalculationContract<T extends object>(source: unknown, value: T): T {
  const binding = calculationContractFor(source);
  if (binding) bindings.set(value, binding);
  return value;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasRegisteredNatalIdentity(value: unknown): boolean {
  if (!record(value) || !record(value.calculationMeta)) return false;
  return value.calculationMeta.provider === "own_engine" &&
    value.calculationMeta.natalCoordinatesVersion === calculationMethodContract.natal.coordinateVersion;
}

/** Transport the identity outside the existing body/hash preimage. */
export function calculationContractHeaders(value: unknown): Record<string, string> {
  const binding = calculationContractFor(value);
  if (binding) return { "X-Naksharix-Calculation-Contract": binding.version };
  // Cached DTOs intentionally contain no new fields. Their existing, explicit
  // provider/version declarations can identify this catalogue after JSON transport.
  // This is a protocol reference, not authentication or per-record qualification.
  const known = hasRegisteredNatalIdentity(value) || (record(value) && (
    (record(value.calculationData) && hasRegisteredNatalIdentity(value.calculationData.natalChart)) ||
    (value.matchingMode === MATCHING_METHOD_ID && hasRegisteredNatalIdentity(value.brideChart) && hasRegisteredNatalIdentity(value.groomChart))
  ));
  return known ? { "X-Naksharix-Calculation-Contract": CALCULATION_CONTRACT_VERSION } : {};
}
