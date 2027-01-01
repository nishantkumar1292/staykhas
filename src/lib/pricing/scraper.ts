import "server-only";
import { STAYS } from "@/data/stays";
import type { RateQuote, StayProperty } from "@/types/stay";
import { USD_EXCHANGE_RATE, type RatesApiResponse } from "./contracts";
import { calculateRangeQuote } from "./engine";

const cache = new Map<string, { quote: RateQuote; expires: number }>();
const TTL = 30 * 60_000;
const REQUEST_MS = 3500;
const BATCH_MS = 4500;
const ABORT_MARGIN_MS = 20;
const keyFor = (stay: StayProperty, start: string, end: string) => [stay.slug, start, end].join(":");

function cached(key: string) {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) return entry.quote;
  cache.delete(key);
}

// Only accept complete amounts, including both Indian and international digit grouping.
const money = /(?:₹|\bINR|\bRs\.?|US\$|(?<!\w)\$|\bUSD)\s*((?:\d{1,2}(?:,\d{2})+,\d{3}|\d{1,3}(?:,\d{3})+|\d{2,7})(?:\.\d{1,2})?)(?!\w|[.,]\d|%)/gi;

function findRate(stay: StayProperty, text: string, search = false) {
  const { baseNightlyInr, peakNightlyInr } = stay.pricing;
  for (const match of text.matchAll(money)) {
    const before = text.slice(Math.max(0, match.index - 45), match.index);
    const after = text.slice(match.index + match[0].length, match.index + match[0].length + 45);
    if (/(?:tax(?:es)?|gst|fees?|deposit|total|surcharge)\s*[:=-]?\s*$/i.test(before)
      || /^\s*(?:tax(?:es)?|gst|fees?|deposit|total|surcharge)\b/i.test(after)) continue;
    if (search && !/^\s*(?:\/|per |a |each )\s*(?:room )?night\b/i.test(after)
      && !/(?:nightly|per night|room rate)\s*(?:rate|price|tariff)?\s*(?:from|of|is|:)?\s*$/i.test(before)) continue;
    const raw = Number(match[1].replaceAll(",", ""));
    const inr = /^(?:US|\$)/i.test(match[0]) ? raw * USD_EXCHANGE_RATE : raw;
    if (inr >= 0.55 * baseNightlyInr && inr <= 2.6 * peakNightlyInr) return inr;
  }
}

function officialRate(stay: StayProperty, html: string) {
  const scripts = /<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const [, body] of html.matchAll(scripts)) {
    try {
      const data = JSON.parse(body);
      for (const hotel of [data].flat().flatMap(item => item?.["@graph"] ?? item)) {
        if (![hotel?.["@type"]].flat().some(type => /^(?:https?:\/\/schema.org\/)?(?:Hotel|Resort)$/i.test(type))) continue;
        for (const offer of [hotel.offers].flat()) {
          if (offer?.price == null) continue;
          const currency = offer.priceCurrency ?? hotel.priceCurrency;
          const price = String(offer.price);
          const rate = findRate(stay, currency && /^\d/.test(price) ? currency + " " + price : price);
          if (rate) return rate;
        }
        const rate = findRate(stay, String(hotel.priceRange));
        if (rate) return rate;
      }
    } catch {
      // A malformed JSON-LD block shouldn't hide other blocks on the same page.
    }
  }
}

async function readHtml(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal, cache: "no-store", redirect: "error", headers: { Accept: "text/html" },
  });
  if (!response.ok || !response.body) throw new Error("No public tariff page");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let html = "";
  while (html.length < 1_500_000) {
    const { done, value } = await reader.read();
    if (done) return html + decoder.decode();
    html += decoder.decode(value, { stream: true });
  }
  void reader.cancel().catch(() => {});
  return html;
}

async function scrape(stay: StayProperty, search: boolean, signal: AbortSignal) {
  const query = encodeURIComponent(stay.pricing.googleHotelsQuery + " INR USD per night");
  const url = search ? "https://html.duckduckgo.com/html/?q=" + query : stay.pricing.officialUrl;
  const html = await readHtml(url, signal);
  const rate = search
    ? findRate(stay, html.replace(/<[^>]{1,1000}>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
      .replace(/&#8377;|&#x20b9;/gi, "₹").replace(/&#36;|&dollar;/gi, "$").replace(/\s+/g, " "), true)
    : officialRate(stay, html);
  if (!rate) throw new Error("No eligible nightly price");
  return { rate, sourceName: search ? "Web search · Seasonal estimate" : "Official site · Seasonal estimate" };
}

async function refresh(stay: StayProperty, fallback: RateQuote, key: string, budget: number) {
  if (fallback.demandLevel === "closed") return fallback;
  const controller = new AbortController();
  const { signal } = controller;
  const timer = setTimeout(() => controller.abort(), Math.min(REQUEST_MS, budget) - ABORT_MARGIN_MS);
  let quote = fallback;
  try {
    const result = await Promise.race([
      Promise.any([scrape(stay, false, signal), scrape(stay, true, signal)]),
      new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
    ]);
    // Public pages quote undated rates. Scale the base and preserve each night's relative adjustments.
    const scale = result.rate / stay.pricing.baseNightlyInr;
    quote = {
      ...calculateRangeQuote(stay, fallback.checkIn, fallback.checkOut, scale),
      source: "live-web",
      sourceName: result.sourceName,
    };
  } catch {
    // Keep the seasonal quote when neither source yields an eligible rate in time.
  } finally {
    clearTimeout(timer);
    controller.abort();
  }

  if (cache.size >= 512) cache.delete(cache.keys().next().value!);
  cache.set(key, { quote, expires: Date.now() + TTL });
  return quote;
}

export async function fetchLiveWebRate(
  stay: StayProperty, checkIn: string, checkOut: string,
): Promise<RateQuote> {
  const key = keyFor(stay, checkIn, checkOut);
  return cached(key) ?? refresh(stay, calculateRangeQuote(stay, checkIn, checkOut), key, REQUEST_MS);
}

export async function fetchBatchRates(
  slugs: string[], checkIn: string, checkOut: string, live = false,
): Promise<RatesApiResponse> {
  const start = performance.now();
  const quotes: Record<string, RateQuote> = {};
  let cachedCount = 0;
  let liveScrapedCount = 0;
  const pending: StayProperty[] = [];
  for (const stay of STAYS) {
    if (!slugs.includes(stay.slug)) continue;
    const hit = live && cached(keyFor(stay, checkIn, checkOut));
    quotes[stay.slug] = hit || calculateRangeQuote(stay, checkIn, checkOut);
    if (hit) cachedCount++;
    else if (live) pending.push(stay);
  }

  async function worker() {
    while (pending.length) {
      const remaining = start + BATCH_MS - performance.now();
      if (remaining < 100) return; // Leave queued stays on their curated quote near the deadline.
      const stay = pending.shift()!;
      const key = keyFor(stay, checkIn, checkOut);
      const quote = await refresh(stay, quotes[stay.slug], key, remaining);
      quotes[stay.slug] = quote;
      if (quote.source === "live-web") liveScrapedCount++;
    }
  }
  if (pending.length) {
    await Promise.allSettled(Array.from({ length: Math.min(4, pending.length) }, worker));
  }
  return { quotes, cachedCount, liveScrapedCount, durationMs: Math.round(performance.now() - start) };
}
