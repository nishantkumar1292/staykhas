import { STAYS } from "@/data/stays";
import { getDefaultDateRange } from "@/lib/pricing/engine";
import { fetchBatchRates } from "@/lib/pricing/scraper";

export const dynamic = "force-dynamic";

function validDay(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  let checkIn = params.get("checkIn");
  let checkOut = params.get("checkOut");
  if (checkIn === null && checkOut === null) {
    ({ checkIn, checkOut } = getDefaultDateRange());
  }
  if (!validDay(checkIn) || !validDay(checkOut) || checkOut <= checkIn) {
    return Response.json({ error: "Use YYYY-MM-DD dates with checkOut after checkIn." }, { status: 400 });
  }

  const selection = params.get("slugs") ?? params.get("slug") ?? "all";
  const slugs = selection === "all" ? STAYS.map(stay => stay.slug) : selection.split(",");
  const rates = await fetchBatchRates(slugs, checkIn, checkOut, params.get("live") === "1");
  if (!Object.keys(rates.quotes).length) {
    return Response.json({ error: "No matching stays." }, { status: 404 });
  }
  return Response.json(rates, {
    headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" },
  });
}
