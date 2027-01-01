import { illustrations } from "./illustrations";
import { maheStay } from "../lib/three/walkthroughs";
import type { ArchitecturalMood, MaterialSwatch, SeasonalRateBand, SoundscapeBiome, StayProperty } from "@/types/stay";

const settings = {
  forest: ["forest-wildlife", "Forest lodge", "rainforest-mist", "Forest Walks"],
  plantation: ["rainforest-lagoon", "Plantation retreat", "rainforest-mist", "Estate Walks"],
  lake: ["floating-waterfront", "Lakes & rivers", "lake", "Water Views"],
  coast: ["floating-waterfront", "Coastal retreat", "coral-ocean", "Seaside"],
  heritage: ["heritage-design", "Heritage house", "palace-garden", "Heritage"],
  modern: ["heritage-design", "Modern architecture", "palace-garden", "Contemporary Design"],
  palace: ["forts-palaces", "Palace & fort", "palace-garden", "Palace Stay"],
  mountain: ["himalayan-alpine", "Mountain retreat", "himalayan-pine", "Mountain Views"],
  desert: ["desert-monoliths", "Aravalli fort", "desert-wind", "Hill Fort"],
} as const satisfies Record<string, [ArchitecturalMood, string, SoundscapeBiome, string]>;

const seasons = {
  winter: { best: "Oct – Mar", peak: [11, 12, 1, 2], quiet: [4, 5, 6, 7, 8, 9] },
  spring: { best: "Mar – Jun · Sep – Nov", peak: [4, 5, 6, 10], quiet: [1, 2, 7, 8] },
  rains: { best: "Jun – Feb", peak: [7, 8, 9, 12], quiet: [3, 4, 5] },
  safari: { best: "Oct – Jun", peak: [11, 12, 1, 2], quiet: [5, 6], closed: [7, 8, 9] },
  pench: { best: "Nov – Apr", peak: [11, 12, 1, 2], quiet: [4, 5], closed: [6, 7, 8, 9] },
  nimmu: { best: "May – Sep", peak: [6, 7, 8], quiet: [4, 10], closed: [1, 2, 3, 11, 12] },
  nubra: { best: "May – Sep", peak: [6, 7, 8], quiet: [10], closed: [1, 2, 3, 4, 11, 12] },
};

type Listing = Pick<StayProperty, "slug" | "name" | "region" | "coordinates" | "elevationMeters" | "roomCount"> & {
  airport: string;
  setting: keyof typeof settings;
  tag: string;
  palette: Record<string, string>;
  season: keyof typeof seasons;
  low: number;
  high: number;
  officialUrl: string;
  arrival: string;
  title: string;
  summary: string;
  architecture: string;
  room: string;
  areaSqm?: number;
  roomNote: string;
};

const closedDates: Partial<Record<Listing["season"], [number, number][]>> = {
  pench: [[510, 531], [1001, 1009]],
  nimmu: [[401, 409], [1010, 1031]],
  nubra: [[1016, 1031]],
};

function rateBands({ low, high, season }: Listing): SeasonalRateBand[] {
  const profile = seasons[season];
  const closed = "closed" in profile ? profile.closed : [];
  const shoulder = Array.from({ length: 12 }, (_, i) => i + 1)
    .filter(month => ![...profile.peak, ...profile.quiet, ...closed].includes(month));

  function band(months: number[], label: string, typicalInr: number) {
    return { months, label, typicalInr, minInr: Math.round(typicalInr * 0.85),
      maxInr: Math.round(typicalInr * 1.18), weekendMultiplier: 1.08 };
  }

  const bands: SeasonalRateBand[] = [
    band(profile.peak, "High season", high),
    band(shoulder, "Shoulder season", (low + high) / 2),
    band(profile.quiet, "Quiet season", low),
  ];
  if (closed.length) bands.push({
    ...band(closed, "Seasonal closure", 0), closed: true,
    closedNote: "Typically closed for these dates. Confirm the opening schedule with the property.",
  });
  return bands;
}

export function photographicStays(listings: Listing[]): StayProperty[] {
  return listings.map((item): StayProperty => {
    const { slug, name, region, coordinates, elevationMeters, roomCount, room, areaSqm, roomNote, palette } = item;
    const [mood, moodLabel, soundscape, tag] = settings[item.setting];
    const [place, state] = region.split(", ");
    const query = name + " " + place;
    const materials: MaterialSwatch[] = Object.entries(palette).map(([name, hex]) => ({
      name, hex, secondaryHex: hex, grain: "plaster", origin: "", finish: "",
    }));

    return {
      slug, name, region, state, coordinates, elevationMeters, roomCount, mood, moodLabel, soundscape,
      subtitle: item.title, architecturalStyle: item.title, signatureHighlight: item.tag,
      arrivalRitual: item.arrival, nearestAirport: item.airport, bestMonths: seasons[item.season].best,
      inclusions: [], experienceTags: [tag, item.tag],
      editorialSummary: item.summary, architecturalNote: item.architecture,
      signatureSuite: { name: room, areaSqm, description: roomNote, keyElements: [] },
      suiteTiers: [{ name: room, areaSqm, multiplier: 1, highlight: "Indicative rate for two guests" }],
      materials,
      photos: illustrations(slug),
      pricing: {
        baseNightlyInr: item.low, peakNightlyInr: item.high, festiveMultiplier: 1.3, taxRate: 0.18,
        currencyNote: "Estimated nightly rate for two guests, excluding taxes", seasons: rateBands(item), closedDates: closedDates[item.season],
        officialUrl: item.officialUrl, bookingSearchUrl: "https://www.google.com/travel/hotels?q=" + encodeURIComponent(query),
        googleHotelsQuery: query + " nightly rate", lastVerified: "2026-12-31",
      },
      model3d: {
        photoOnly: slug !== maheStay, builderId: slug, accentHex: materials[0].hex, defaultTimeOfDay: "noon",
        estateCamera: { position: [24, 13, 28], target: [0, 2.5, 0] },
        suiteCamera: { position: [7, 3, 8], target: [0, 1.7, -2.5] },
        hotspots: [], scaleNote: slug === maheStay ? "Illustrative rooms and views based on property photographs" : "Three illustrated views with simulated depth",
      },
    };
  });
}
