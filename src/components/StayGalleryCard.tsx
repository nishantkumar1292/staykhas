"use client";

import Link from "next/link";
import { ArrowUpRight, Bookmark, Box, Compass } from "lucide-react";
import type { RateQuote, StayProperty } from "@/types/stay";
import { formatTariff } from "@/lib/pricing/engine";
import { useRarestPreferences } from "./RarestPreferencesProvider";
import { StayPhoto } from "./StayPhoto";

const demand = { quiet: "Quiet season", balanced: "Mid season", high: "High season", festive: "Festive peak", closed: "Seasonal closure" };

export function SaveStay({ stay }: { stay: StayProperty }) {
  const { isInFolio, toggleFolio } = useRarestPreferences();
  const saved = isInFolio(stay.slug);
  const title = saved ? `Remove ${stay.name} from Folio` : `Save ${stay.name} to Folio`;
  return (
    <button className="save-stay" title={title} aria-label={title} aria-pressed={saved} onClick={() => toggleFolio(stay.slug)}>
      <Bookmark fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

export function StayPrice({ quote }: { quote: RateQuote }) {
  const { currency, priceDisplayMode } = useRarestPreferences();
  const total = priceDisplayMode === "total";
  return (
    <div className="stay-price">
      {quote.demandLevel !== "closed" && (
        <span title={quote.sourceName}>
          {quote.source === "live-web" && <i className="live-dot" />}
          {formatTariff(total ? quote.totalInr : quote.nightlyInr, currency)}
          <small>{total ? ` / ${quote.nights} night${quote.nights === 1 ? "" : "s"}` : " / night"}</small>
        </span>
      )}
      <span className="demand" data-level={quote.demandLevel} title={quote.closedNote ?? quote.seasonLabel}>
        {demand[quote.demandLevel]}
      </span>
    </div>
  );
}

export function StayGalleryCard({ stay, quote }: { stay: StayProperty; quote: RateQuote }) {
  const { open3DModal } = useRarestPreferences();
  const href = `/stay/${stay.slug}`;
  return (
    <article className="gallery-card">
      <div className="card-scene" style={{ backgroundColor: stay.materials[0].hex }}>
        <Link href={href} aria-label={`View ${stay.name}`} prefetch={false}>
          <StayPhoto photo={stay.photos[0]} />
          <StayPhoto photo={stay.photos[1]} className="alternate" />
        </Link>
        <SaveStay stay={stay} />
        <button className="pill tour" onClick={() => open3DModal(stay)}><Box /> {stay.model3d.photoOnly ? "3D views" : "Walk in 3D"}</button>
      </div>
      <div className="card-caption">
        <div>
          <p className="location">{stay.region}</p>
          <h3><Link href={href} prefetch={false}>{stay.name} <ArrowUpRight /></Link></h3>
        </div>
        <StayPrice quote={quote} />
      </div>
      <p className="arrival"><Compass />{stay.model3d.photoOnly ? stay.subtitle : stay.arrivalRitual}</p>
    </article>
  );
}
