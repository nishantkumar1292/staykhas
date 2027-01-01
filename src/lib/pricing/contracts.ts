import type { CurrencyCode, RateQuote, StayProperty } from "@/types/stay";

export const USD_EXCHANGE_RATE = 85; // 1 USD ≈ ₹85 INR

export interface DateRangeInput {
  checkIn: string;  // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
}

export interface RatesApiResponse {
  quotes: Record<string, RateQuote>;
  liveScrapedCount: number;
  cachedCount: number;
  durationMs: number;
}

export type QuoteCalculator = (
  stay: StayProperty,
  checkIn: string,
  checkOut: string,
  suiteMultiplier?: number,
) => RateQuote;

export type CurrencyFormatter = (
  amountInr: number,
  currency: CurrencyCode,
  options?: { compact?: boolean },
) => string;
