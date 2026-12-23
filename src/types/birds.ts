export interface AudioClip {
  url: string;
  timestamp?: string;
  confidence?: number;
  startTime: number | null;
  endTime: number | null;
}

export interface SpeciesRecord {
  id: string;
  name: string;
  sci: string;
  guild: string;
  ebirdCode: string;
  ebirdUrl: string;
  mlAudioUrl: string;
  bwUrl: string;
  imageUrl: string;
  thumbUrl: string;
  imageCredit: string;
  imageLicense: string;
  wikiSummary: string;
  detections: number;
  highConfDetections: number;
  vhighConfDetections: number;
  days: number;
  firstDate: string;
  lastDate: string;
  maxConf: number;
  medProb: number;
  nightPct: number;
  peakHour: number;
  monthly: number[];
  hourly: number[];
  verificationStatus: "confirmed" | "rejected" | "uncertain" | "pending" | "unreviewed";
  bestClip: AudioClip | null;
  topClips: AudioClip[];
  aiWarning?: string;
}

export interface DebutSpecies {
  name: string;
  timestamp: string;
  confidence: number;
  clip: AudioClip | null;
}

export interface DailyPoint {
  date: string;
  detections: number;
  species: number;
  cumulativeSpecies: number;
  newSpecies: string[];
}

export interface MonthlyPoint {
  month: string;
  label: string;
  detections: number;
  species: number;
  sunrise: number;
  sunset: number;
  peakHour: number;
  peakHourDetections: number;
}

export interface WeekHeatmapRow {
  week: number;
  date: string;
  monthLabel: string;
  sunrise: number;
  sunset: number;
  hours: number[];
  total: number;
}

export interface EarlyBirdItem {
  name: string;
  predawnDetections: number;
  predawnPct: number;
  totalDetections: number;
}

export interface MigrationSpeciesItem {
  name: string;
  note: string;
  detections: number;
  days: number;
  firstDate: string;
  lastDate: string;
  weekly: number[];
  weeklyMax: number;
}

export interface MigrationGroup {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  species: MigrationSpeciesItem[];
}

export interface GuildSummary {
  guild: string;
  detections: number;
  sharePct: number;
  speciesCount: number;
  topSpecies: string[];
}

export interface SocialNode {
  name: string;
  guild: string;
  windows: number;
  detections: number;
}

export interface SocialEdge {
  source: string;
  target: string;
  lift: number;
  sharedWindows: number;
  tag: string;
  blurb: string;
}

export interface OwlItem {
  name: string;
  note: string;
  detections: number;
  nightDetections: number;
  nightPct: number;
  days: number;
  hourly: number[];
  monthly: number[];
}

export interface NightFlyoverItem {
  name: string;
  note: string;
  detections: number;
  nightDetections: number;
  nightPct: number;
  days: number;
}

export interface RaptorItem {
  name: string;
  detections: number;
  days: number;
  firstDate: string;
  lastDate: string;
  monthly: number[];
}

export interface RarityScatterPoint {
  name: string;
  guild: string;
  detections: number;
  days: number;
  maxConf: number;
  medProb: number;
  status: string;
}

export interface RareSpotlightItem {
  name: string;
  category: string;
  why: string;
  listenFor: string;
  status: string;
  notes: string;
}

export interface JudgeBirdItem {
  name: string;
  sci: string;
  category: string;
  status: "confirmed" | "uncertain" | "rejected";
  nolenTake: string;
  why: string;
  listenFor: string;
  detections: number;
  days: number;
  firstDate: string;
  lastDate: string;
  maxConf: number;
  medProb: number;
  imageUrl: string;
  thumbUrl: string;
  ebirdUrl: string;
  mlAudioUrl: string;
  bwUrl: string;
  clips: AudioClip[];
}

export type ConservationBadgeTone = "endangered" | "vulnerable" | "near_threatened" | "state";

export interface ConservationAtRiskItem {
  name: string;
  sci: string;
  statusBadge: string;
  tone: ConservationBadgeTone;
  authority: string;
  story: string;
  detections: number;
  days: number;
  firstDate: string;
  lastDate: string;
  maxConf: number;
  imageUrl: string;
  thumbUrl: string;
  ebirdUrl: string;
  mlAudioUrl: string;
  bwUrl: string;
  bestClip: AudioClip | null;
}

export interface ConservationComebackItem {
  name: string;
  sci: string;
  statusBadge: string;
  milestone: string;
  story: string;
  detections: number;
  days: number;
  firstDate: string;
  lastDate: string;
  maxConf: number;
  imageUrl: string;
  thumbUrl: string;
  ebirdUrl: string;
  mlAudioUrl: string;
  bwUrl: string;
  bestClip: AudioClip | null;
}

export interface ConservationPossibleItem {
  name: string;
  sci: string;
  statusBadge: string;
  tone: ConservationBadgeTone;
  authority: string;
  story: string;
  listenFor: string;
  detections: number;
  days: number;
  firstDate: string;
  lastDate: string;
  maxConf: number;
  imageUrl: string;
  thumbUrl: string;
  ebirdUrl: string;
  mlAudioUrl: string;
  bwUrl: string;
  clips: AudioClip[];
}

export interface WeatherBucket {
  label: string;
  range: string;
  days: number;
  medianCalls: number;
  avgRelCallsPct: number;
  avgRelSpeciesPct: number;
}

export interface WeatherSeasonComparison {
  season: string;
  dryDays: number;
  wetDays: number;
  dryAvgCalls: number;
  wetAvgCalls: number;
  dryAvgSpecies: number;
  wetAvgSpecies: number;
  diffPct: number;
}

export interface WeatherTempBucket {
  label: string;
  days: number;
  avgCalls: number;
  medianCalls: number;
  avgSpecies: number;
}

export interface WeatherStormRebound {
  date: string;
  nextDate: string;
  precip: number;
  gustMax: number;
  stormCalls: number;
  stormBaselinePct: number;
  nextCalls: number;
  nextPrecip: number;
  note: string;
}

export interface WeatherSpeciesAffinity {
  name: string;
  wetDryPct: number;
  wetCalls: number;
  expectedWetCalls: number;
  totalDetections: number;
  blurb: string;
}

export interface WeatherDailyPoint {
  date: string;
  detections: number;
  species: number;
  baseline: number;
  relPct: number;
  precip: number;
  tmax: number;
  tmin: number;
  gust: number;
  sunHrs: number;
}

export interface WeatherNotableDay {
  tag: string;
  date: string;
  detections: number;
  species: number;
  tmax: number;
  tmin: number;
  precip: number;
  gust: number;
  sunHrs: number;
}

export interface WeatherAnalytics {
  source: string;
  summary: {
    totalRainInches: number;
    rainyDays: number;
    heavyRainDays: number;
    windyDays: number;
    drizzleRelPct: number;
    downpourRelPct: number;
    downpourDropPct: number;
    springSunnyAvg: number;
    springRainyAvg: number;
    springBoostPct: number;
    reboundStormMedian: number;
    reboundNextMedian: number;
    reboundLiftPct: number;
    reboundPairCount: number;
    rainCorrDetrended: number;
    speciesRainCorrDetrended: number;
    activeDaysAnalyzed: number;
  };
  rainBuckets: WeatherBucket[];
  windBuckets: WeatherBucket[];
  seasonalComparison: WeatherSeasonComparison[];
  springTempBuckets: WeatherTempBucket[];
  stormRebounds: WeatherStormRebound[];
  speciesAffinity: {
    rainLovers: WeatherSpeciesAffinity[];
    fairWeather: WeatherSpeciesAffinity[];
  };
  notableDays: WeatherNotableDay[];
  daily: WeatherDailyPoint[];
}

export interface TideHeightBin {
  label: string;
  shortLabel: string;
  hours: number;
  waterbirds: number;
  raptors: number;
  songbirds: number;
  owls: number;
  glaucousGull: number;
}

export interface TideGuildRow {
  guild: string;
  speciesHours: number;
  minusPct: number;
  lowPct: number;
  midPct: number;
  highPct: number;
  chi2: number;
  isCoastal: boolean;
}

export interface TidePhaseRow {
  label: string;
  lowSlackPct: number;
  floodPct: number;
  highSlackPct: number;
  ebbPct: number;
  isPlacebo?: boolean;
}

export interface TideSpecialist {
  name: string;
  presenceHours: number;
  minusPct: number | null;
  lowPct: number;
  midPct: number;
  highPct: number;
  floodPct: number;
  ebbPct: number;
  chi2: number;
  blurb: string;
}

export interface TideOwlMysteryItem {
  name: string;
  hours: number;
  minusPct: number;
  moonNewPct: number;
  moonFullPct: number;
  newMoonLowPct: number;
  fullMoonLowPct: number;
  newMoonHighPct: number;
  fullMoonHighPct: number;
  takeaway: string;
}

export interface TideAnalytics {
  source: string;
  station: {
    id: string;
    name: string;
    datum: string;
    minFt: number;
    maxFt: number;
    swingFt: number;
  };
  summary: {
    activeHoursAnalyzed: number;
    waterbirdsMinusPct: number;
    waterbirdsLowPct: number;
    waterbirdsHighPct: number;
    waterbirdsChi2: number;
    raptorsLowPct: number;
    raptorsEbbPct: number;
    raptorsFloodPct: number;
    songbirdsLowPct: number;
    songbirdsMidPct: number;
    songbirdsHighPct: number;
    gullMinusPct: number;
    gullEbbPct: number;
    gullFloodPct: number;
    pygmyOwlMinusPct: number;
  };
  heightCurve: TideHeightBin[];
  guildPlacebo: TideGuildRow[];
  ebbFlood: TidePhaseRow[];
  specialists: TideSpecialist[];
  owlMystery: TideOwlMysteryItem[];
}

export interface BirdsDataset {
  generatedAt: string;
  station: {
    id: string;
    name: string;
    regionLabel: string;
    timezone: string;
    firstDetectionAt: string;
    lastDetectionAt: string;
  };
  overview: {
    totalDetections: number;
    rawDetections: number;
    totalSpecies: number;
    highConfSpecies: number;
    activeDays: number;
    spanDays: number;
    unbrokenStreakDays: number;
    verificationSummary: {
      totalCandidates: number;
      confirmed: number;
      uncertain: number;
      pending: number;
      rejected: number;
    };
    debut: DebutSpecies[];
    records: {
      loudestDay: { date: string; detections: number; species: number };
      loudestHour: { hour: string; detections: number; species: number };
      mostDiverseDay: { date: string; species: number; detections: number };
      peakFallDay: { date: string; species: number; detections: number };
    };
    milestones: { count: number; date: string; species: string }[];
  };
  dailySeries: DailyPoint[];
  monthlySeries: MonthlyPoint[];
  dawnChorus: {
    weeks: WeekHeatmapRow[];
    hourlyTotals: number[];
    earlyBirds: EarlyBirdItem[];
  };
  weather: WeatherAnalytics;
  tides: TideAnalytics;
  migration: MigrationGroup[];
  regulars: {
    topByVolume: string[];
    topByLoyalty: string[];
    guilds: GuildSummary[];
  };
  socialNetwork: {
    totalBuckets: number;
    nodes: SocialNode[];
    edges: SocialEdge[];
  };
  nightShift: {
    owls: OwlItem[];
    flyovers: NightFlyoverItem[];
  };
  raptors: RaptorItem[];
  rarities: {
    scatter: RarityScatterPoint[];
    spotlight: RareSpotlightItem[];
    uncertain: { name: string; category: string; why: string; status: string }[];
    judgeDeck: JudgeBirdItem[];
  };
  conservation: {
    atRisk: ConservationAtRiskItem[];
    comebacks: ConservationComebackItem[];
    possibleEndangered: ConservationPossibleItem[];
  };
  species: SpeciesRecord[];
}
