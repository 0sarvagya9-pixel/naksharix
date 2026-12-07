import type { PratyantarDashaPeriod } from "@/lib/astrology/premium-engine/dasha";

export type AstrologyLanguage = "en" | "hi" | "hinglish";

export type AstrologyProviderName = "mock" | "swiss" | "own_engine" | "vedic_rishi" | "prokerala" | "divineapi";

export type AstrologyBirthInput = {
  name: string;
  gender?: string;
  dateOfBirth: string | Date;
  timeOfBirth: string;
  birthPlace: string;
  latitude: number;
  longitude: number;
  timezone: string;
  language?: AstrologyLanguage;
  locale?: AstrologyLanguage;
};

export type PlanetPosition = {
  planet: string;
  sign: string;
  nakshatra?: string;
  pada?: number;
  degree?: number;
  absoluteLongitude?: number;
  house?: number;
  retrograde?: boolean;
  /** Centered sidereal angular derivative; unavailable for unqualified external providers. */
  speedDegreesPerDay?: number;
  motionState?: "direct" | "retrograde" | "near_station";
};

export type HousePosition = {
  house: number;
  sign: string;
  planets?: string[];
};

export type PanchangSnapshot = {
  date: string;
  tithi: string;
  paksha?: string;
  vaar?: string;
  nakshatra: string;
  nakshatraPada?: string | number;
  yoga?: string;
  karan?: string;
  rahuKaal: string;
  choghadiya?: string;
  sunrise: string;
  sunset: string;
  festival?: string | null;
  muhurat?: string;
};

export type DashaPeriod = {
  planet: string;
  startsAt: string;
  endsAt: string;
  // Exact UTC boundaries are additive; date-only display fields remain compatible.
  startsAtUtc?: string;
  endsAtUtc?: string;
  period?: string;
  level?: "mahadasha" | "antardasha";
  parentPlanet?: string;
  durationYears?: number;
  antardashas?: DashaPeriod[];
};

export type VimshottariDashaCalculation = {
  available: boolean;
  method: string;
  note?: string;
  birthMahadasha?: string;
  currentMahadasha?: DashaPeriod;
  currentAntardasha?: DashaPeriod;
  // Full model boundaries, including the elapsed part when birth falls inside this period.
  currentPratyantar?: PratyantarDashaPeriod;
  birthBalanceYears?: number;
  mahadashas: DashaPeriod[];
  currentAntardashas: DashaPeriod[];
};

export type ChalitPlacement = {
  planet: string;
  sign: string;
  d1House?: number;
  chalitHouse?: number;
  degree?: number;
  changed: boolean;
  note: string;
};

export type ChalitChartCalculation = {
  available: boolean;
  method: string;
  note?: string;
  placements: ChalitPlacement[];
  houses: HousePosition[];
};

export type DoshaAnalysis = {
  manglik: DoshaStatus & {
    marsHouseFromLagna?: number;
    marsHouseFromMoon?: number;
    marsHouseFromVenus?: number;
  };
  kaalSarp: DoshaStatus;
  notes: string[];
};

export type YogaDetection = {
  name: string;
  detected: boolean;
  basis: string;
  interpretation: string;
  caveat: string;
};

export type YogaAnalysis = {
  detected: YogaDetection[];
  evaluated: YogaDetection[];
  note: string;
};

export type DoshaStatus = {
  /** Explicitly false for incomplete or invalid geometry. Absence retains the historical contract. */
  available?: boolean;
  present: boolean;
  severity?: string;
  summary: string;
  remedies: string[];
};

export type SadeSatiStatus = {
  asOfUtc?: string;
  natalMoonSign?: string;
  transitingSaturnSign?: string;
  houseFromMoon?: number;
  status: string;
  phase?: string;
  guidance: string;
  timeline?: Array<{ phase: string; period: string; note: string }>;
};

export type BirthChartData = {
  profile: { name: string; gender?: string };
  birthDetails: {
    dateOfBirth: string;
    timeOfBirth: string;
    birthPlace: string;
    latitude: number;
    longitude: number;
    timezone: string;
  };
  panchang: PanchangSnapshot;
  avakhada: {
    moonSign: string;
    sunSign: string;
    ascendant: string;
    nakshatra: string;
    gana: string;
    yoni: string;
    nadi: string;
  };
  charts: {
    lagna: HousePosition[];
    navamsa: HousePosition[];
  };
  planetPositions: PlanetPosition[];
  housePositions: HousePosition[];
  vimshottariDasha: DashaPeriod[];
  calculatedDasha?: VimshottariDashaCalculation;
  chalitChart?: ChalitChartCalculation;
  doshaAnalysis?: DoshaAnalysis;
  yogaAnalysis?: YogaAnalysis;
  manglikDosha: DoshaStatus;
  kaalSarpDosha: DoshaStatus;
  sadeSati: SadeSatiStatus;
  nakshatraAnalysis: string;
  lagnaAnalysis: string;
  remedies: string[];
  calculationMeta?: {
    natalCoordinatesVersion?: string;
    provider: string;
    ayanamsaName: string;
    ayanamsaDegree: number;
    lunarFrame?: string;
    lunarMeanAyanamsaDegree?: number;
    houseSystem: string;
    nodeMode: string;
    julianDay: number;
    utcDate: string;
    ascendantLongitude?: number;
  };
};

export type KundliReport = BirthChartData & {
  reportId: string;
  reportHash?: string;
  personalityAnalysis: string;
  careerAnalysis: string;
  marriageAnalysis: string;
  financeAnalysis: string;
  healthAnalysis: string;
  educationAnalysis: string;
  aiSummary: string;
  disclaimer: string;
  generatedAt: string;
};

export type AshtakootFactor = {
  name: string;
  /** Null means the required matching input is unavailable, not zero points. */
  score: number | null;
  maxScore: number;
  meaning: string;
  result: string;
  kootKey?: "varna" | "vashya" | "tara" | "yoni" | "grahaMaitri" | "gana" | "bhakoot" | "nadi";
  ruleKey?: string;
  brideKey?: string;
  groomKey?: string;
  details?: Record<string, string | number | boolean | undefined>;
  koot?: string;
  brideValue?: string;
  groomValue?: string;
  explanation?: string;
  status?: "good" | "average" | "concern" | "unavailable";
  basis?: string;
  available?: boolean;
};

/** Matching assessments preserve unknown separately from a negative finding. */
export type MatchingDoshaStatus = Omit<DoshaStatus, "present"> & { present: boolean | null };

export type KundliMatchReport = {
  reportId: string;
  reportHash?: string;
  brideProfile: BirthChartData["profile"] & { birthPlace: string };
  groomProfile: BirthChartData["profile"] & { birthPlace: string };
  brideChart: BirthChartData;
  groomChart: BirthChartData;
  gunaMilan: {
    available?: boolean;
    totalScore: number | null;
    maxScore: number;
    percentage: number | null;
    verdict: string;
    ashtakoot: AshtakootFactor[];
  };
  doshaAnalysis: {
    brideManglik: MatchingDoshaStatus;
    groomManglik: MatchingDoshaStatus;
    manglikCompatibility: string;
    nadiDosh: MatchingDoshaStatus;
    bhakootDosh: MatchingDoshaStatus;
    remedies: string[];
  };
  compatibility: {
    emotional: number | null;
    mental: number | null;
    physical: number | null;
    financial: number | null;
    family: number | null;
    longTerm: number | null;
  };
  matchingMode?: string;
  limitationNotes?: string[];
  strengths?: string[];
  concerns?: string[];
  practicalGuidance?: string[];
  moonCompatibility?: string;
  nakshatraCompatibility?: string;
  calculationBasis?: {
    bride: Record<string, string | number | undefined>;
    groom: Record<string, string | number | undefined>;
  };
  manglikComparison?: {
    available?: boolean;
    brideAvailable?: boolean;
    groomAvailable?: boolean;
    brideStatus: string;
    groomStatus: string;
    brideBasis: string;
    groomBasis: string;
    compatible: boolean | null;
    note: string;
  };
  reportReady?: {
    title: string;
    sections: string[];
    downloadAvailable: boolean;
    note: string;
  };
  aiSummary: string;
  disclaimer: string;
  generatedAt: string;
};

export type PersonalizedHoroscopeReport = {
  reportId: string;
  period: "daily" | "weekly" | "monthly" | "yearly";
  profile: BirthChartData["profile"];
  birthDetails: BirthChartData["birthDetails"];
  calculationData: {
    natalChart: BirthChartData;
    transitReport: unknown;
    dasha: DashaPeriod[];
    sadeSati: SadeSatiStatus;
    moonSign: string;
    nakshatra: string;
  };
  sections: Record<string, string | string[]>;
  aiSummary: string;
  lockedSections?: string[];
  disclaimer: string;
  generatedAt: string;
};

export type DatabaseReadyKundliReport = {
  id: string;
  userId?: string;
  name: string;
  gender?: string;
  birthDetails: KundliReport["birthDetails"];
  calculationData: BirthChartData;
  aiInterpretation: string;
  language: AstrologyLanguage;
  pdfType: "FREE" | "PREMIUM";
  pdfUrl?: string;
  createdAt: string;
};

export type DatabaseReadyKundliMatchReport = {
  id: string;
  userId?: string;
  brideDetails: AstrologyBirthInput;
  groomDetails: AstrologyBirthInput;
  calculationData: KundliMatchReport;
  aiSummary: string;
  language: AstrologyLanguage;
  createdAt: string;
};

export type DatabaseReadyPersonalizedPrediction = {
  id: string;
  userId?: string;
  birthDetails: AstrologyBirthInput;
  period: PersonalizedHoroscopeReport["period"];
  calculationData: PersonalizedHoroscopeReport["calculationData"];
  aiPrediction: string;
  language: AstrologyLanguage;
  createdAt: string;
};
