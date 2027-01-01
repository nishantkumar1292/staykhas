"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { STAYS } from "@/data/stays";
import { COLLECTION } from "@/data/collection";
import { AtelierDateBar } from "./AtelierDateBar";
import { ColophonFooter } from "./ColophonFooter";
import { EditorialHero } from "./EditorialHero";
import { Masthead } from "./Masthead";
import { MoodFilterStrip, type SortOption } from "./MoodFilterStrip";
import { useRarestPreferences } from "./RarestPreferencesProvider";
import { StayGalleryCard } from "./StayGalleryCard";

const recent = new Set(COLLECTION);

const SanctuaryAtlas = dynamic(() => import("./SanctuaryAtlas").then(m => m.SanctuaryAtlas), {
  loading: () => <div role="status" className="h-[65vh] text-center">Opening India Atlas…</div>,
});

function Collection() {
  const { view, mood, state, tag, getEffectiveQuote, priceDisplayMode } = useRarestPreferences();
  const [sort, setSort] = useState<SortOption>("curated");
  const quotes = Object.fromEntries(STAYS.map(stay => [stay.slug, getEffectiveQuote(stay)]));
  const byMood = STAYS.filter(stay => mood === "all" || stay.mood === mood);
  const states = [...new Set(byMood.map(stay => stay.state))].sort();
  const matching = byMood.filter(stay => !state || stay.state === state);
  const tags = [...new Set(matching.flatMap(stay => stay.experienceTags))].sort();
  const stays = matching.filter(stay => !tag || stay.experienceTags.includes(tag));
  const price = priceDisplayMode === "nightly" ? "nightlyInr" : "totalInr";
  if (sort === "elevation") stays.sort((a, b) => b.elevationMeters - a.elevationMeters);
  else if (sort === "newest") stays.sort((a, b) => Number(recent.has(b)) - Number(recent.has(a)));
  else if (sort !== "curated") stays.sort((a, b) => {
    const x = quotes[a.slug], y = quotes[b.slug];
    return Number(x.demandLevel === "closed") - Number(y.demandLevel === "closed")
      || (x[price] - y[price]) * (sort === "tariff-asc" ? 1 : -1);
  });

  return (
    <div id="results" className="frame collection">
      <MoodFilterStrip states={states} count={stays.length} tags={tags} sort={sort} onSort={setSort} />
      {view === "atlas" ? <SanctuaryAtlas stays={stays} quotesBySlug={quotes} /> : (
        <div className="gallery">
          {stays.map(stay => <StayGalleryCard key={stay.slug} stay={stay} quote={quotes[stay.slug]} />)}
        </div>
      )}
    </div>
  );
}

export function RarestStaysApp() {
  return (
    <>
      <Masthead />
      <main id="main">
        <EditorialHero />
        <div id="collection">
          <AtelierDateBar />
          <Collection />
        </div>
      </main>
      <ColophonFooter />
    </>
  );
}
