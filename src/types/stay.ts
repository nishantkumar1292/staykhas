export type ArchitecturalMood =
  | "floating-waterfront"
  | "forts-palaces"
  | "desert-monoliths"
  | "himalayan-alpine"
  | "rainforest-lagoon"
  | "forest-wildlife"
  | "heritage-design";

export type SoundscapeBiome =
  | "lake"
  | "palace-garden"
  | "desert-wind"
  | "himalayan-pine"
  | "rainforest-mist"
  | "coral-ocean";

export type TimeOfDayPreset = "dawn" | "noon" | "golden" | "twilight";
export type View3DMode = "spatial" | "explore" | "estate" | "suite";
export type CharacterId = "aarav" | "meera" | "ren" | "kaya";
export type CurrencyCode = "INR" | "USD";

export interface MaterialSwatch {
  name: string;
  origin: string;
  finish: string;
  hex: string;
  secondaryHex: string;
  grain:
    | "marble"
    | "sandstone"
    | "wood"
    | "granite"
    | "brass"
    | "plaster"
    | "water"
    | "slate";
}

export interface CameraHotspot3D {
  id: string;
  label: string;
  caption: string;
  mode: View3DMode;
  position: [number, number, number];
  target: [number, number, number];
  referenceImageIndex?: number;
}

export interface PropertyPhoto {
  url: string;
  alt: string;
  caption: string;
  category: "exterior" | "courtyard" | "suite" | "pool" | "vista";
  aspect: "landscape" | "portrait";
  sourceLabel?: string;
}

export interface SeasonalRateBand {
  /** 1-indexed months (1=Jan..12=Dec) */
  months: number[];
  label: string;
  minInr: number;
  maxInr: number;
  typicalInr: number;
  weekendMultiplier: number;
  closed?: boolean;
  closedNote?: string;
}

export interface SuiteTier {
  name: string;
  areaSqm?: number;
  multiplier: number;
  highlight: string;
}

export interface StayProperty {
  slug: string;
  name: string;
  subtitle: string;
  region: string;
  state: string;
  coordinates: { lat: number; lng: number };
  elevationMeters: number;
  mood: ArchitecturalMood;
  moodLabel: string;
  soundscape: SoundscapeBiome;
  yearBuilt?: string;
  architecturalStyle: string;
  roomCount?: number;
  signatureHighlight: string;
  arrivalRitual: string;
  nearestAirport: string;
  bestMonths: string;
  inclusions: string[];
  experienceTags: string[];
  editorialSummary: string;
  architecturalNote: string;
  signatureSuite: {
    name: string;
    areaSqm?: number;
    description: string;
    keyElements: string[];
  };
  suiteTiers: SuiteTier[];
  materials: MaterialSwatch[];
  photos: PropertyPhoto[];
  pricing: {
    baseNightlyInr: number;
    peakNightlyInr: number;
    festiveMultiplier: number;
    taxRate: number;
    currencyNote: string;
    seasons: SeasonalRateBand[];
    /** Additional closed nights at the edges of the season, inclusive MMDD. */
    closedDates?: [number, number][];
    officialUrl: string;
    bookingSearchUrl: string;
    googleHotelsQuery: string;
    lastVerified: string;
  };
  model3d: {
    photoOnly?: boolean;
    builderId: string;
    accentHex: string;
    defaultTimeOfDay: TimeOfDayPreset;
    estateCamera: {
      position: [number, number, number];
      target: [number, number, number];
    };
    suiteCamera: {
      position: [number, number, number];
      target: [number, number, number];
    };
    hotspots: CameraHotspot3D[];
    scaleNote: string;
  };
}

export interface RateQuote {
  slug: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  nightlyInr: number;
  nightlyUsd: number;
  totalInr: number;
  totalUsd: number;
  estimatedTaxInr: number;
  estimatedTaxUsd: number;
  minNightlyInr: number;
  maxNightlyInr: number;
  seasonLabel: string;
  demandLevel: "quiet" | "balanced" | "high" | "festive" | "closed";
  closedNote?: string;
  source: "live-web" | "curated-seasonal";
  sourceName: string;
  fetchedAt: string;
  weekendNights: number;
  festiveNights: number;
}
