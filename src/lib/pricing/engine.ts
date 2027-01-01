import type { CurrencyCode, RateQuote, StayProperty } from "@/types/stay";
import { USD_EXCHANGE_RATE, type DateRangeInput } from "./contracts";

const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const roundInr = (inr: number) => Math.round(inr / 500) * 500;
const toUsd = (inr: number) => Math.round(inr / USD_EXCHANGE_RATE / 10) * 10;

function parseDay(value: string) {
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) && isoDay(ms) === value ? ms : NaN;
}

export function parseNights(checkIn: string, checkOut: string): number {
  const nights = (parseDay(checkOut) - parseDay(checkIn)) / DAY;
  return nights > 0 ? Math.min(nights, 30) : 2;
}

function threeNights(start: number): DateRangeInput {
  return { checkIn: isoDay(start), checkOut: isoDay(start + 3 * DAY) };
}

export function getDefaultDateRange(baseDate = new Date()): DateRangeInput {
  return threeNights(baseDate.getTime() + 14 * DAY);
}

export function getDatePresets(baseDate = new Date()) {
  const year = baseDate.getUTCFullYear();
  function next(month: number, day: number) {
    const start = Date.UTC(year, month - 1, day);
    return threeNights(start > baseDate.getTime() ? start : Date.UTC(year + 1, month - 1, day));
  }

  return [
    { id: "upcoming", label: "Upcoming Escape", subtitle: "In two weeks", ...getDefaultDateRange(baseDate) },
    { id: "winter", label: "Winter Peak", subtitle: "16–19 January", ...next(1, 16) },
    { id: "monsoon", label: "Monsoon Mist", subtitle: "12–15 August", ...next(8, 12) },
    { id: "autumn", label: "Autumn Golden", subtitle: "12–15 November", ...next(11, 12) },
    { id: "festive", label: "Festive New Year", subtitle: "29 Dec – 1 Jan", ...next(12, 29) },
  ];
}

export function calculateRangeQuote(
  stay: StayProperty, checkIn: string, checkOut: string, suiteMultiplier = 1,
): RateQuote {
  const { seasons, baseNightlyInr, peakNightlyInr, festiveMultiplier, taxRate } = stay.pricing;
  const nights = parseNights(checkIn, checkOut);
  const start = Number.isFinite(parseDay(checkIn)) ? checkIn : getDefaultDateRange().checkIn;
  const startMs = Date.parse(start);
  const labels = new Set<string>();
  let closedNote: string | undefined;
  let weekendNights = 0;
  let festiveNights = 0;
  let totalInr = 0;
  let minNightlyInr = Infinity;
  let maxNightlyInr = 0;
  let demand = 0;

  const seasonFor = (month: number) => seasons.find(band => band.months.includes(month));
  for (let i = 0; i < nights; i++) {
    const date = new Date(startMs + i * DAY);
    const month = date.getUTCMonth() + 1;
    const day = month * 100 + date.getUTCDate();
    const weekend = date.getUTCDay() === 5 || date.getUTCDay() === 6;
    const festive = day >= 1220 || day <= 105 || (day >= 1025 && day <= 1105)
      || (day >= 124 && day <= 126);
    if (weekend) weekendNights++;
    if (festive) festiveNights++;

    let band = seasonFor(month) ?? seasons[0];
    if (stay.pricing.closedDates?.some(([start, end]) => day >= start && day <= end)) {
      closedNote = "Typically closed for these dates. Confirm the opening schedule with the property.";
    }
    labels.add(band.label);
    if (band.closed) {
      closedNote = band.closedNote || band.label;
      for (let offset = 1; offset < 12; offset++) {
        const next = seasonFor((month - 1 + offset) % 12 + 1);
        if (next && !next.closed) {
          band = next;
          break;
        }
      }
    }

    const adjustment = (weekend ? band.weekendMultiplier : 1) * (festive ? festiveMultiplier : 1);
    const factor = adjustment * suiteMultiplier;
    totalInr += roundInr(band.typicalInr * factor);
    minNightlyInr = Math.min(minNightlyInr, roundInr(band.minInr * factor));
    maxNightlyInr = Math.max(maxNightlyInr, roundInr(band.maxInr * factor));
    // Demand should stay the same when a guest selects a more expensive suite.
    demand += (band.typicalInr * adjustment - baseNightlyInr) / (peakNightlyInr - baseNightlyInr);
  }

  const nightlyInr = roundInr(totalInr / nights);
  const estimatedTaxInr = Math.round(totalInr * taxRate);
  return {
    slug: stay.slug,
    checkIn: start,
    checkOut: isoDay(startMs + nights * DAY),
    nights,
    nightlyInr,
    nightlyUsd: toUsd(nightlyInr),
    totalInr,
    totalUsd: toUsd(totalInr),
    estimatedTaxInr,
    estimatedTaxUsd: toUsd(estimatedTaxInr),
    minNightlyInr,
    maxNightlyInr,
    seasonLabel: [...labels].join(" / "),
    demandLevel: closedNote ? "closed" : festiveNights ? "festive"
      : demand / nights >= 0.75 ? "high" : demand / nights <= 0.25 ? "quiet" : "balanced",
    closedNote,
    source: "curated-seasonal",
    sourceName: "Seasonal estimate",
    fetchedAt: new Date().toISOString(),
    weekendNights,
    festiveNights,
  };
}

const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dollars = new Intl.NumberFormat("en-US");

export function formatTariff(
  amountInr: number, currency: CurrencyCode, options?: { compact?: boolean },
): string {
  if (currency === "USD") {
    const usd = toUsd(amountInr);
    return options?.compact && usd >= 1000
      ? `$${Number((usd / 1000).toFixed(1))}k` : `$${dollars.format(usd)}`;
  }
  if (options?.compact) {
    if (amountInr >= 100000) return `₹${Number((amountInr / 100000).toFixed(2))}L`;
    if (amountInr >= 1000) return `₹${Number((amountInr / 1000).toFixed(1))}k`;
  }
  return `₹${rupees.format(amountInr)}`;
}
